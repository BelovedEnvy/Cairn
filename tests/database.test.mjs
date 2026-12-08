import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

async function openDatabase() {
  const db = new PGlite({ extensions: { vector } });
  try {
    // Minimal Supabase primitives. The policies execute in Postgres under real roles.
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create schema storage;
      create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, deleted_at timestamptz, is_sso_user boolean not null default false);
      create function auth.uid() returns uuid language sql stable as
        'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      create table storage.buckets (id text primary key, name text not null, public boolean, allowed_mime_types text[], file_size_limit bigint);
      create table storage.objects (bucket_id text, name text, metadata jsonb, unique (bucket_id, name));
      alter table storage.objects enable row level security;
      create function storage.foldername(text) returns text[] language sql immutable as
        'select (string_to_array($1, ''/''))[1:cardinality(string_to_array($1, ''/'')) - 1]';
      create function storage.allow_only_operation(text) returns boolean language sql stable as
        'select coalesce(current_setting(''storage.operation'', true) = $1, false)';
      create function storage.allow_any_operation(text[]) returns boolean language sql stable as
        'select exists (select 1 from unnest($1) as operation where storage.allow_only_operation(operation))';
      grant usage on schema storage, auth to anon, authenticated;
      grant select, insert, update, delete on storage.objects to anon, authenticated;
    `);
    const migration = new URL("../supabase/migrations/20261127000000_foundation.sql", import.meta.url);
    await db.exec(await readFile(migration, "utf8"));
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

test("the foundation restricts wallet records and files to the owner", async () => {
  const db = await openDatabase();
  try {
    const alice = "00000000-0000-4000-8000-000000000001";
    const bob = "00000000-0000-4000-8000-000000000002";
    const object = `${alice}/synthetic.pdf`;
    await db.query("insert into auth.users (id) values ($1), ($2)", [alice, bob]);
    const bucket = await db.query("select public from storage.buckets where id = 'cairn-records'");
    assert.deepEqual(bucket.rows, [{ public: false }]);
    const vectors = await db.query("select '[1,2]'::extensions.vector operator(extensions.<->) '[1,2]'::extensions.vector as distance");
    assert.deepEqual(vectors.rows, [{ distance: 0 }]);

    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [alice]);
    await db.query("insert into public.wallet_records (title) values ($1)", ["Synthetic record"]);
    await db.query("insert into storage.objects values ('cairn-records', $1)", [object]);
    assert.equal((await db.query("select * from public.wallet_records")).rows.length, 1);
    assert.equal((await db.query("select * from storage.objects")).rows.length, 1);
    await assert.rejects(db.query("update public.wallet_records set owner_id = $1", [bob]), { code: "42501" });
    await assert.rejects(db.query("update storage.objects set name = $1", [`${bob}/synthetic.pdf`]), { code: "42501" });

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [bob]);
    assert.deepEqual((await db.query("select * from public.wallet_records")).rows, []);
    assert.deepEqual((await db.query("select * from storage.objects")).rows, []);
    assert.equal((await db.query("delete from public.wallet_records returning id")).rows.length, 0);
    assert.equal((await db.query("delete from storage.objects returning name")).rows.length, 0);
    await assert.rejects(db.query("insert into public.wallet_records (owner_id, title) values ($1, 'synthetic')", [alice]), { code: "42501" });
    await assert.rejects(db.query("insert into storage.objects values ('cairn-records', $1)", [object]), { code: "42501" });

    await db.exec("set role anon");
    await assert.rejects(db.query("select * from public.wallet_records"), { code: "42501" });
    assert.deepEqual((await db.query("select * from storage.objects")).rows, []);
  } finally {
    await db.close();
  }
});

test("wallet uploads grant read-only access to the confirmed recipient until expiry or revocation", async () => {
  const db = await openDatabase();
  try {
    const migration = new URL("../supabase/migrations/20261127010000_record_wallet.sql", import.meta.url);
    await db.exec(await readFile(migration, "utf8"));
    const labMigration = new URL("../supabase/migrations/20261129020000_wallet_lab_results.sql", import.meta.url);
    await db.exec(await readFile(labMigration, "utf8"));
    const downloadMigration = new URL("../supabase/migrations/20261127030000_wallet_download_info.sql", import.meta.url);
    await db.exec(await readFile(downloadMigration, "utf8"));
    const uncachedDownloadMigration = new URL("../supabase/migrations/20261127040000_wallet_uncached_downloads.sql", import.meta.url);
    await db.exec(await readFile(uncachedDownloadMigration, "utf8"));
    const owner = "00000000-0000-4000-8000-000000000001";
    const recipient = "00000000-0000-4000-8000-000000000002";
    const other = "00000000-0000-4000-8000-000000000003";
    const record = "10000000-0000-4000-8000-000000000001";
    const sibling = "10000000-0000-4000-8000-000000000002";
    await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, 'owner@example.test', now()), ($2, 'recipient@example.test', now()), ($3, 'other@example.test', null)", [owner, recipient, other]);
    async function asUser(id) {
      await db.exec("set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    }
    const grant = (confirmed = true, email = "recipient@example.test", hours = 24) =>
      db.query("select public.grant_wallet_consent($1, $2, 'Care review', $3, $4) as id", [record, email, hours, confirmed]);
    async function see(table) {
      return (await db.query(`select count(*)::int as total from ${table}`)).rows[0].total;
    }
    const setStorageOperation = operation => db.query("select set_config('storage.operation', $1, false)", [operation]);
    const upload = path => db.query("insert into storage.objects values ('cairn-records', $1, '{\"mimetype\":\"application/pdf\"}')", [path]);
    const prepare = id => db.query(
      "insert into public.wallet_records (id, title, kind, record_date, source, page_count, file_type, file_sha256, extracted_text) values ($1, 'Synthetic item', 'report', '2026-11-01', 'Synthetic source', 1, 'application/pdf', repeat('a', 64), 'Reviewed text')", [id],
    );
    const finalize = id => db.query("select public.finalize_wallet_record($1) as ready", [id]);
    const findings = [{ name: "Hemoglobin", value: 13.4, unit: "g/dL", range: "12–16", source: "scan" }];
    const saveLab = (id, values = findings) => db.query(
      "select public.save_wallet_lab_results($1, 'Synthetic lab report', $2::jsonb) as id", [id, JSON.stringify(values)],
    );

    await asUser(owner);
    await assert.rejects(db.query("insert into public.wallet_records (owner_id, title) values ($1, 'Synthetic item')", [recipient]), { code: "42501" });
    await prepare(record);
    await assert.rejects(saveLab(record), { code: "42501" });
    await assert.rejects(upload(`${recipient}/${record}`), { code: "42501" });
    await assert.rejects(upload(`${owner}/unknown`), { code: "42501" });
    assert.deepEqual((await finalize(record)).rows, [{ ready: false }]);
    await assert.rejects(grant(), { code: "22023" });
    await upload(`${owner}/${record}`);
    assert.deepEqual((await finalize(record)).rows, [{ ready: true }]);
    assert.deepEqual((await saveLab(record)).rows, [{ id: record }]);
    assert.deepEqual((await saveLab(record)).rows, [{ id: record }]);
    assert.deepEqual((await db.query("select findings from public.wallet_lab_results where record_id = $1", [record])).rows, [{ findings }]);
    for (const invalid of [{ value: 1000000001 }, { value: "13" }, { range: "20–10" }, { name: "<b>" }]) {
      await assert.rejects(saveLab(record, [{ ...findings[0], ...invalid }]), { code: "22023" });
    }
    await assert.rejects(saveLab(null), { code: "22023" });
    const manual = [{ ...findings[0], range: "<=16", source: "manual" }];
    const manualId = (await saveLab(null, manual)).rows[0].id;
    assert.deepEqual((await db.query("select kind, file_type from public.wallet_records where id = $1", [manualId])).rows,
      [{ kind: "report", file_type: null }]);
    await assert.rejects(db.query("update public.wallet_lab_results set findings = '[]'"), { code: "42501" });
    assert.deepEqual((await finalize(record)).rows, [{ ready: true }]);
    await prepare(sibling);
    await upload(`${owner}/${sibling}`);
    await finalize(sibling);
    await setStorageOperation("storage.s3.object.get");
    assert.equal(await see("storage.objects"), 2);
    await setStorageOperation("storage.object.sign");
    assert.equal(await see("storage.objects"), 0);
    assert.equal((await db.query("delete from storage.objects returning name")).rows.length, 0);
    await assert.rejects(grant(false), { code: "22023" });
    await assert.rejects(grant(true, "other@example.test"), { code: "22023" });
    await assert.rejects(grant(true, "owner@example.test"), { code: "22023" });
    await assert.rejects(grant(true, "recipient@example.test", 1000), { code: "22023" });
    const consent = (await grant()).rows[0].id;
    await assert.rejects(grant(), { code: "22023" });
    await assert.rejects(db.query("update public.wallet_consents set expires_at = now()"), { code: "42501" });

    await asUser(other);
    assert.equal(await see("public.wallet_lab_results"), 0);
    await assert.rejects(saveLab(record), { code: "42501" });
    assert.equal(await see("public.wallet_records"), 0);
    assert.equal(await see("public.wallet_consents"), 0);
    await setStorageOperation("storage.s3.object.get");
    assert.equal(await see("storage.objects"), 0);
    await asUser(recipient);
    assert.equal(await see("public.wallet_lab_results"), 0);
    await assert.rejects(saveLab(record), { code: "42501" });
    assert.equal(await see("public.wallet_records"), 1);
    assert.deepEqual((await db.query(
      "select id from public.wallet_records where owner_id = auth.uid() order by record_date desc nulls last",
    )).rows, []);
    assert.equal(await see("public.wallet_consents"), 1);
    assert.deepEqual((await finalize(record)).rows, [{ ready: false }]);
    assert.deepEqual((await db.query("select public.revoke_wallet_consent($1) as revoked", [consent])).rows, [{ revoked: false }]);
    await assert.rejects(grant(), { code: "22023" });
    assert.deepEqual((await db.query("select name from storage.objects")).rows, [{ name: `${owner}/${record}` }]);
    for (const operation of ["object.get_authenticated_info", "storage.object.get_authenticated", "storage.object.sign", "storage.s3.object.list"]) {
      await setStorageOperation(operation);
      assert.equal(await see("storage.objects"), 0);
    }

    await asUser(owner);
    await db.query("select public.revoke_wallet_consent($1)", [consent]);
    await asUser(recipient);
    await setStorageOperation("storage.s3.object.get");
    assert.equal(await see("public.wallet_records"), 0);
    assert.equal(await see("storage.objects"), 0);

    await asUser(owner);
    const renewed = (await grant()).rows[0].id;
    assert.notEqual(renewed, consent);
    assert.deepEqual((await db.query("select public.revoke_wallet_consent($1) as revoked", [consent])).rows, [{ revoked: false }]);
    await db.exec("reset role; update public.wallet_consents set granted_at = now() - interval '2 hours', expires_at = now() - interval '1 hour'");
    await asUser(recipient);
    assert.equal(await see("public.wallet_records"), 0);
    assert.equal(await see("public.wallet_consents"), 0);
    assert.equal(await see("storage.objects"), 0);
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from public.wallet_records"), { code: "42501" });
    await assert.rejects(db.query("select * from public.wallet_lab_results"), { code: "42501" });
    await assert.rejects(saveLab(record), { code: "42501" });
    assert.equal(await see("storage.objects"), 0);

    await db.exec("reset role");
    const legacy = "10000000-0000-4000-8000-000000000004";
    await db.query("insert into public.wallet_records (id, owner_id, title) values ($1, $2, $3)",
      [legacy, owner, "<script>legacy title</script>"]);
    await db.exec(await readFile(new URL("../supabase/migrations/20261208000000_wallet_lifecycle.sql", import.meta.url), "utf8"));
    assert.deepEqual((await db.query(`
      select relname from pg_class where relnamespace = 'public'::regnamespace
        and relkind = 'r' and not relrowsecurity
    `)).rows, []);
    await asUser(owner);
    await assert.rejects(finalize(record), { code: "42883" });
    await assert.rejects(db.query("select public.verify_wallet_original($1, $2, repeat('a',64))", [owner, record]), { code: "42501" });
    await assert.rejects(db.query("insert into public.wallet_records (title) values ($1)", ["<script>synthetic</script>"]), { code: "23514" });
    const pending = "10000000-0000-4000-8000-000000000003";
    await prepare(pending);
    await upload(`${owner}/${pending}`);
    assert.equal(await see("storage.objects"), 2);
    await grant();

    await db.exec("reset role; set role service_role");
    assert.deepEqual((await db.query("select public.begin_wallet_record_deletion($1, $2) as started", [owner, legacy])).rows, [{ started: true }]);
    assert.deepEqual((await db.query("select public.finish_wallet_record_deletion($1, $2) as removed", [owner, legacy])).rows, [{ removed: true }]);
    assert.deepEqual((await db.query("select public.verify_wallet_original($1, $2, repeat('b',64)) as ready", [owner, pending])).rows, [{ ready: false }]);
    assert.deepEqual((await db.query("select public.verify_wallet_original($1, $2, repeat('a',64)) as ready", [owner, pending])).rows, [{ ready: true }]);
    const remove = () => db.query("select public.finish_wallet_record_deletion($1, $2) as removed", [owner, record]);
    assert.deepEqual((await db.query("select public.begin_wallet_record_deletion($1, $2) as started", [other, record])).rows, [{ started: false }]);
    await db.query("select public.begin_wallet_record_deletion($1, $2)", [owner, record]);
    assert.deepEqual((await remove()).rows, [{ removed: false }]);
    await asUser(recipient);
    assert.equal(await see("public.wallet_records"), 0);
    assert.equal(await see("public.wallet_lab_results"), 0);
    assert.equal(await see("public.wallet_consents"), 0);
    assert.equal(await see("storage.objects"), 0);
    await db.exec("reset role");
    // Simulates the Storage API deleting the object. Application code never deletes from storage.objects.
    await db.query("delete from storage.objects where name = $1", [`${owner}/${record}`]);
    await db.exec("set role service_role");
    assert.deepEqual((await remove()).rows, [{ removed: true }]);
    await db.query("select public.begin_wallet_account_deletion($1)", [owner]);
    assert.deepEqual((await db.query("select public.wallet_account_file_paths($1) as name", [owner])).rows,
      [pending, sibling].sort().map(id => ({ name: `${owner}/${id}` })));
    await asUser(owner);
    await assert.rejects(prepare(record), { code: "42501" });
    await assert.rejects(upload(`${owner}/${pending}`), { code: "42501" });
    assert.equal(await see("public.wallet_lab_results"), 0);
    assert.equal(await see("public.wallet_consents"), 0);
    await db.exec("reset role");
    await db.query("delete from storage.objects where split_part(name, '/', 1) = $1", [owner]);
    await db.query("delete from auth.users where id = $1", [owner]);
    assert.equal(await see("public.wallet_records"), 0);
    assert.equal(await see("storage.objects"), 0);
    assert.equal(await see("public.wallet_account_deletions"), 0);
  } finally {
    await db.close();
  }
});

test("the public pricing migration matches the dated sample and gives clients read-only access", async () => {
  const db = await openDatabase();
  try {
    const migration = new URL("../supabase/migrations/20261127020000_price_catalog.sql", import.meta.url);
    const data = new URL("../lib/pricing/catalog.json", import.meta.url);
    await db.exec(await readFile(migration, "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/20261129000000_expand_price_catalog.sql", import.meta.url), "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/20261129010000_pharmacy_price_snapshots.sql", import.meta.url), "utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/20261129030000_expand_pharmacy_snapshots.sql", import.meta.url), "utf8"));
    const migrations = new URL("../supabase/migrations/", import.meta.url);
    for (const file of (await readdir(migrations)).filter(name => name.endsWith("_refresh_pharmacy_prices.sql")).sort()) {
      await db.exec(await readFile(new URL(file, migrations), "utf8"));
    }
    const catalog = JSON.parse(await readFile(data, "utf8"));
    assert.equal((await db.query(`
      select count(*)::int as total from pg_class
      where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity
    `)).rows[0].total, 0);
    await db.exec("set role anon");
    for (const table of ["drugs", "drug_prices", "procedures", "procedure_prices"]) {
      const { rows } = await db.query(`select to_jsonb(${table}) as item from public.${table} order by id`);
      assert.deepEqual(rows.map(row => row.item), catalog[table].sort((a, b) => a.id.localeCompare(b.id, "en")));
    }
    await assert.rejects(db.query("update public.drug_prices set price_paise = 1"), { code: "42501" });
    await db.exec("set role authenticated");
    await assert.rejects(db.query("delete from public.procedure_prices"), { code: "42501" });
  } finally {
    await db.close();
  }
});
