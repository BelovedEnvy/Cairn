# Cairn

Cairn is a patient-owned health wallet with public medicine and procedure price comparisons. It runs on Next.js and TypeScript, uses Supabase Auth, Postgres, and Storage for the wallet, and is hosted on Vercel. The bundled price catalog runs without credentials. [Live demo on Vercel](https://cairn-six-neon.vercel.app/)

## Clinical review prototype

- `/wallet/clinical` consolidates the signed-in owner's wallet records by record date. Each entry opens the wallet record with its source and any saved extracted text. The flagging prototype runs on the fictional records at `/clinical-demo`.
- The sample uses rule-based NLP with explicit assertion cues, inspired by [ConText](https://pmc.ncbi.nlm.nih.gov/articles/PMC2757457/). It compares matching subjects across separate records dated the same day. It looks for confirmed versus ruled-out diagnoses, use versus hold/stop/avoid treatment plans, and changed dose, route, or frequency for the same named medication. Medication comparison distinguishes these fields as in [HL7 FHIR MedicationRequest](https://hl7.org/fhir/R5/medicationrequest.html) and normalizes equivalent mass units. The parser covers a limited set of English note patterns.
- The checklist quotes the source passages for clinician discussion. Date matching cannot establish overlapping treatment periods, and a difference alone cannot establish clinical significance. Validate extraction and flagging against authorized, clinician-annotated hospital records before enabling flagging for patient records.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [Cairn locally](http://localhost:3000). To connect Supabase, create a local `.env.local` with the variable names documented below.

## Set up Supabase

1. Create a dedicated Supabase project for Cairn. Use a separate project for preview or development environments that need a database.
2. In the dashboard's **Connect** dialog, copy the project URL and the publishable key. A legacy **anon** key also works. Put them in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`. Restart the dev server after changing these. [Supabase SSR setup](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
3. In **Authentication → URL Configuration**, set **Site URL** to the stable production `https://<project>.vercel.app` URL. Use `http://localhost:3000` for a local project. Enable the Email provider and **Allow new users to sign up**. Keep anonymous sign-ins disabled. Set Supabase’s minimum password length to at least 15 to cover direct Auth requests. Keep **Confirm email** enabled for the hosted wallet so owners can share with verified recipients. For public confirmation email, configure custom SMTP or a Send Email hook and keep Supabase’s standard `{{ .ConfirmationURL }}` link in the confirmation email. Supabase verifies the address and returns the user to the Site URL. [Supabase password sign-in](https://supabase.com/docs/guides/auth/passwords) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
4. From the project root, initialize the Supabase CLI once, authenticate, and apply the migrations. Replace `YOUR_PROJECT_REF` with your project reference. [Supabase migrations](https://supabase.com/docs/guides/deployment/database-migrations)

   ```sh
   npx supabase init
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push --remote
   ```

5. In **Database → Extensions**, verify `vector` is enabled. The migration installs pgvector in `extensions` on a fresh project. Embedding dimensions and indexes can be chosen when a model and retrieval requirements exist. [pgvector](https://supabase.com/docs/guides/database/extensions/pgvector)
6. In **Table Editor**, verify RLS is enabled on `wallet_records`, `wallet_consents`, and `wallet_lab_results`. The pricing catalog tables are public and read-only. Their rows contain published prices with source URLs and dates. [Postgres RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
7. In **Storage**, verify `cairn-records` is private, has a 6 MB cap, and accepts PDF, JPEG, PNG, and WebP. The upload policy requires a reservation on an owner-scoped path. Cairn downloads originals through the uncached S3 endpoint using the signed-in account’s JWT. The policy permits only `GetObject` for owners and active consent recipients. [Storage access control](https://supabase.com/docs/guides/storage/security/access-control) · [S3 session-token authentication](https://supabase.com/docs/guides/storage/s3/authentication#session-token)

## Wallet and consent

- Create an account at `/sign-up`. Supabase enforces its Auth rate limits, including for direct requests to Auth. With the public key, Supabase can apply its request limit to Cairn’s server address. Cairn sends accepted and duplicate requests to `/sign-in` with the same instructions. Sign in after confirming your email, or immediately if confirmation is disabled in development. [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)

- Add a PDF or a photo of a paper report, optionally captured with a phone camera. Record type, source, date when known, and page count are saved in Postgres. The original uploads to a private pending path. Cairn's server checks its file signature, size and SHA-256 fingerprint before it can be opened or shared. An interrupted upload can be resumed with the same original. Delete a rejected pending record before starting over.
- PDF.js counts pages and reads embedded text. Scanned pages and photos can use English Tesseract.js OCR. Worker code, fonts, and the model are copied from npm packages at dev and build time and served from the Cairn origin. Recognition runs in the browser. Extracted text is optional, editable before saving, and capped at 80,000 characters. PDFs are limited to 40 pages and must be unlocked. [PDF.js examples](https://mozilla.github.io/pdf.js/examples/) · [Tesseract.js API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md)
- **Lab reports.** Scan a PDF or image, or enter values by hand. Check extracted rows against the original before saving. Structured values and their report reference ranges stay owner-only, including when a consent grant covers the original and its transcript. The briefing compares saved values with the report’s own limits and points to general urgent-care guidance. A clinician interprets the results. No model processes the report.
- The owner chooses one record, supplies a verified Cairn account email and purpose, selects 1 hour, 24 hours, or 7 days, and explicitly confirms. The grant binds to the recipient's account UUID and covers the original, metadata, and any saved extracted text. There is one active grant per record and recipient. Reconsenting after expiry or revocation replaces that pair's previous grant with a new ID.
- Recipients find active shares under **Shared with me**. RLS rechecks access for each record read and authenticated download. Expiry and revocation stop future Cairn access. A recipient may keep a copy already downloaded. Cairn does not send a share email or create bearer download links.
- Delete a record from its page, or re-enter your password under **Account** to delete the wallet and account. Cairn marks records as deleting and cuts off shared access before asking Supabase Storage to remove originals. If cleanup is interrupted, retry from the same page. Database rows and lab values are removed after the file is gone. Account cleanup also checks for old files under the account's folder. Deletion covers the active service. Restored database backups, media copied elsewhere, and prior recipient downloads require separate policies. [Supabase database backups](https://supabase.com/docs/guides/platform/backups)

### ABDM and ABHA alignment

The Cairn account UUID is a local patient identifier. The email address is used for sign-in and to resolve a consent recipient. The app does not issue, verify, or store an ABHA number or ABHA address. Patient-submitted files retain user-entered provenance and are not represented as hospital-issued ABDM records.

The wallet follows the PHR pattern of patient-controlled copies. Cairn records consent scope, recipient, purpose, grant time, expiration, and revocation. This is a local consent model for Cairn accounts. Production exchange with ABDM would use authorized ABHA linking and the official HIE-CM exchange with participating HIPs and HIUs, including applicable consent artefacts and ABDM FHIR profiles. [NHA HIP/HIU guidance](https://abdm.gov.in/strapicms/uploads/HIP_HIU_Guidelines_f85df336ec.pdf) · [NHA ABHA and PHR overview](https://abdm.gov.in/strapicms/uploads/ABHA_Brochure_Piano_final_b972459053.pdf)

## Price comparison

The sample links each observation to its original pharmacy listing or public schedule. The application prefers the Supabase catalog and falls back to the same bundled sample when the catalog is unavailable. The sample is dated and has no live quotes, stock checks, or embeddings. Cairn processes catalog lookups on the server using read-only data and submits search terms in the request body. Quote amounts stay in the browser.

The Jan Aushadhi brochure reports historical scheme prices and unnamed branded price references for the same pack size. These figures stay outside the retail estimate and quote screening. The added outpatient and lab benchmarks use the published CGHS Tier I schedule. [PMBI medicine brochure](https://www.pmbi.co.in/Data/eBrochure/PMBI%20MEDICINES%20BROCHURE_18102024.pdf) · [CGHS schedule](https://dgehs.delhi.gov.in/sites/default/files/DGHS/universal/cghs_rate.pdf)

- **Medicine prices.** Compare the exact product and pack across sellers. The estimated normal band is the 20th through 80th percentile of the latest unconditional pack observation per seller, with a three-seller minimum. The interface shows the median, observed range, and snapshot dates. Order-minimum offers, PMBI scheme prices, and NPPA ceilings are excluded from the estimate. NPPA ceilings are separate per-unit regulatory references with tax context.
- **Medicine search and references.** Browse by category or search by brand and ingredient with typo matching. Curated reference panels show sources for use, side effects, symptoms to report, cautions and interactions. The public panel leaves out prescription classifications pending a product-level audit of Indian labels.
- **Generic comparisons.** Match the published ingredient, strength, dosage form, route, release type, and pack size. Savings are exact differences in paise between the dated listed prices. PMBI documents batch testing. Matching label fields and scheme quality controls do not establish bioequivalence for a particular product pair. [PMBI quality FAQ](https://www.janaushadhi.gov.in/faq) · [CDSCO bioequivalence guidance](https://www.cdsco.gov.in/opencms/opencms/en/bioequi_bioavail/)
- **Procedures.** Match the CGHS package code, city tier, and package scope. The range spans published facility classes within the selected tier. It is a reimbursement benchmark for covered care. It does not represent private self-pay market prices. [CGHS 2025 schedule](https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf)
- **Quote flags.** Figures above the upper estimate or benchmark are flagged for review. The tool cannot determine whether a charge is unlawful or recommend treatment, a medicine, or a substitution.

The seeded dated prices are in `lib/pricing/catalog.json` and the pricing migrations. Keep those versions in sync. The library also bundles a procedure guide and supplemental dated CGHS tariffs. Record the source, date, and scope for every new price observation.

### Refresh pharmacy listings

The catalog loader reads each table in pages and checks the total row count. If a page fails or the count changes during a read, Cairn uses the bundled dated catalog for the entire lookup.

Open each seller's actual listing. Check the brand, ingredient, strength, release type and pack size against the catalog. Record the public price you can see, the date you opened the listing, the delivery city if known, and checkout exclusions or offer conditions. If a seller only shows a coupon price, use `conditional`. Keep scheme prices and statutory ceilings in their existing categories. A search preview cannot stand in for a listing.

Collect reviewed rows in a JSON file outside the repository. Each row uses `pack` (catalog product ID), `seller`, `url`, `checked` (India calendar date as YYYY-MM-DD), `pricePaise` (integer), `kind` (`retail` or `conditional`), `location`, and `conditions`. Run `node scripts/refresh-price-snapshots.mjs <file> <14-digit-migration-version>`. Review the generated migration and bundled file together and run `npm test` for database parity. Use a new version later than the existing migrations. Running the same batch again adds no duplicates.

Retail listings older than 14 days move to a historical section. Estimate and quote checks exclude them. Review priority packs weekly and publish the reviewed changes together to Supabase and Vercel. The refresh is manual and has no scheduled crawler.

The short medicine picker starts with six exact packs selected for the December 8, 2026 comparison review. Dolo 650, Crocin Advance, and Combiflam cover pain and fever searches. Telma 40 and Glycomet-GP 1 cover repeat purchases for blood pressure and diabetes. PAN 40 covers a common stomach medicine. The short list is curated and has no traffic ranking. A displayed pack price can apply to a specific location or to the seller page before a delivery area is selected. Checkout, stock by PIN, and conditional offers are separate from the listed price range.

## Triage assist

Open `/triage` to review a preloaded fictional adult case. Choose a different sample to see its suggestion and decision points, or use the manual option to enter synthetic findings and vitals. The server validates manual numeric inputs against the demo bounds before applying the same rules. Only structured fields and a flag indicating whether the complaint was provided are submitted. Complaint text and review reasons stay in the browser. Explicitly select a final ESI level. Changing the suggestion or selecting a level after reassessment requires a reason. Changing the case or editing the intake clears the prior review. Final simulated acuity exists only in the page. The exercise does not change a record, set a queue priority, or give treatment advice.

- The prototype implements adult decision points A–D from the Emergency Nurses Association's ESI v5 handbook. Clinicians enter the lifesaving and high-risk findings and estimate distinct resource types. Point D checks adult heart rate, respiratory rate and oxygen saturation thresholds for every resource-based level. A flagged value puts the suggestion on hold for reassessment. Blood pressure and temperature are collected for context and have no separate numeric scoring rules in this prototype. Chief-complaint text stays available for human review. [ENA handbook, chapters 2–6 and appendix B](https://d1w2w5dpazlk1u.cloudfront.net/ENA/pdf/729e51c2-2e61-4a39-ba83-441d729c71d1.pdf)
- The KATE retrospective study evaluated machine learning and clinical NLP for ESI prediction. The prospective HopScore evaluation studied how nurses used a separate outcomes-based e-triage recommendation. Cairn uses transparent rules for this synthetic exercise. Clinical use requires validation with an emergency department partner, including assessment of undertriage, overtriage and clinician overrides. [KATE study](https://www.jenonline.org/article/S0099176720303767/pdf) · [HopScore evaluation](https://digital.ahrq.gov/sites/default/files/docs/citation/r21hs023641-levin-final-report-2018.pdf)

## Recover a paused demo backend

If wallet sign-in or record access fails after a quiet period, check the Supabase project status. Free projects can pause after seven days of low database activity. Open the project dashboard after a warning, or select **Resume project** if it has already paused. [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)

After resuming, sign in with a synthetic test account and open an existing synthetic wallet record. The public pricing page can use its bundled catalog while Supabase is unavailable, so use the wallet to verify recovery.

## Vercel

Use the **Next.js** preset, repository root, and Node.js 24. The default install and build commands generate the local PDF and OCR assets. Use the Vercel-generated `vercel.app` URL. [Next.js on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs)

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Root Supabase project URL, such as `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable key or legacy `anon` key for the same project |
| `SUPABASE_STORAGE_REGION` | Hosted Supabase project region for uncached downloads. The local CLI uses `local` automatically. |
| `SUPABASE_STORAGE_ANON_KEY` | Same-project legacy `anon` key for S3 session authentication. You can omit it when `NEXT_PUBLIC_SUPABASE_ANON_KEY` already contains that legacy key. |
| `CAIRN_SUPABASE_SECRET_KEY` | Server-only key for stored upload verification and wallet deletion. Use a Supabase secret key or local service-role key. Never put it in a browser variable. |
| `CAIRN_OPERATOR_NAME`, `CAIRN_CONTACT_EMAIL` | Operator name and monitored public contact to display on the policy pages. Set before a public rollout. |

For local development, use `.env.local`. On Vercel, configure each wallet environment separately. Validate upload and deletion on an isolated Supabase project and matching preview. The lifecycle migration removes the old upload finalization function, so coordinate the production database migration and app release. The public pricing and fictional clinical demos run without credentials. Ordinary wallet reads use public project keys with the signed-in user's session. [Vercel environment variables](https://vercel.com/docs/environment-variables) · [Supabase SSR setup](https://supabase.com/docs/guides/auth/server-side/creating-a-client)

The hosted Cairn project uses CLI deployments. Link the existing Vercel project with `npx vercel link`, verify a preview with `npx vercel deploy`, then run `npx vercel --prod` for production. Pushing to GitHub publishes the source separately. [Deploying from the Vercel CLI](https://vercel.com/docs/projects/deploy-from-cli)

### Service and asset inventory

- Vercel hosts the app. Supabase handles sign-in, data, files and transactional account emails through the configured mail provider. Account confirmation is a service email. Cairn sends no marketing subscriptions.
- The Supabase libraries and aws4fetch handle private wallet access. PDF.js, Tesseract.js and the English recognition data are served from Cairn and run on the user's device. The app uses no third-party browser embeds or analytics SDKs.
- Geist and JetBrains Mono ship with SIL Open Font License 1.1 in their installed packages. Lucide supplies interface icons. The app uses no stock photo assets.
- The app has no scheduled jobs or self-calling server functions. Wallet account cleanup works in bounded batches. Confirm managed usage alerts with the operator before opening an environment to real users. [Vercel usage alerts](https://vercel.com/docs/notifications) · [Vercel spend controls](https://vercel.com/docs/spend-management)

## Design and registry

`styles/tokens.css` defines Cairn's palette, surface levels, radius geometry, and font roles. `styles/globals.css` applies them and exposes semantic Tailwind utilities. `AGENTS.md` is the rulebook.

Bklit UI is a shadcn source registry. `components.json` configures `@bklit` at `https://ui.bklit.com/r/{name}.json`. The shared page title and pricing controls use the installed `@bklit/utils` class-merging helper. [Bklit installation](https://github.com/bklit/bklit-ui/blob/main/skills/bklit-ui/rules/installation.md)

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

The database tests run the migrations in PGlite with pgvector and minimal Auth and Storage stand-ins. They cover reservation, owner scope, consent restrictions, revocation and expiry, and pricing catalog parity. Pricing tests cover exact pack ranking, percentile bands, generic matching, quote parsing, and procedure tiers.

For hosted verification with two synthetic accounts, record the Git revision and Vercel deployment URL. Confirm fresh sign-up email and login, upload and original download, saving a lab report, recipient denial before consent, access after consent and denial after revoke and expiry. Verify signed URL creation fails with a recipient session. Delete a synthetic record and account, and check the active database rows and files are gone. Use each user's token with the public browser key when checking access, since the Supabase administrator view bypasses RLS.

### Production release, 2026-12-19

- [Production Cairn](https://cairn-six-neon.vercel.app/) serves application commit `075c584` on Vercel deployment `dpl_AJQ3PcPoAdL8232crk9cPQNDEXyi`. Production Supabase has all 12 migrations through `20261208020000`. The wallet bucket is private and RLS remains enabled on the application tables and storage objects.
- The isolated [staging preview](https://cairn-nguiekfyy-yourstruelyenvy-3735s-projects.vercel.app) passed two genuine email confirmations and sign-ins, hosted upload verification, lab-value persistence and display, original download, consent denial and grant, owner-only structured lab values, revocation, expiry, record and account deletion, and anonymous access denial. Login throttling triggered after 33 failed requests using a deleted synthetic address. Final staging inspection found no remaining synthetic accounts, records, lab values, consents or files.
- Production smoke checks confirmed public pages, the configured operator contact, anonymous wallet redirect, and no production maintenance key in scanned public client assets. The signed-in tests ran against staging.
- The wallet lifecycle migration removes the legacy `finalize_wallet_record` function. The previous application release cannot finalize uploads against the new schema. Coordinate any rollback with the database migration and keep the production and preview maintenance credentials separate.

## Graphify

The PyPI package is `graphifyy` and its executable is `graphify`. Install it separately with `uv tool install graphifyy`. Use `uv tool install 'graphifyy[sql]'` to include the migration parser. Run a structural refresh from the project root with `graphify extract . --code-only` and generate the report and HTML with `graphify cluster-only . --no-label`. Generated artifacts are in `graphify-out/`. [Graphify upstream](https://github.com/Graphify-Labs/graphify)
