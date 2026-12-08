"use server";

import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { getSupabaseConfig } from "@/lib/supabase/env";
import { walletMaintenanceClient } from "@/lib/supabase/maintenance";
import { isRecordId, walletBucket } from "./records";
import { requireWalletSession } from "./session";

export async function deleteWalletRecord(id: string, form: FormData) {
  const { supabase, userId } = await requireWalletSession();
  const target = `/wallet/${id}`;
  if (!isRecordId(id)) redirect("/wallet");
  if (form.get("confirm") !== "yes") redirect(`${target}?status=delete-confirm`);
  const maintenance = walletMaintenanceClient();
  if (!maintenance) redirect(`${target}?status=delete-unavailable`);
  const { data: record, error } = await supabase.from("wallet_records").select("object_path")
    .eq("id", id).eq("owner_id", userId).maybeSingle();
  if (error) redirect(`${target}?status=delete-unavailable`);
  if (!record) redirect("/wallet");

  const args = { p_owner: userId, p_record: id };
  const { data: started } = await maintenance.rpc("begin_wallet_record_deletion", args);
  if (!started) redirect(`${target}?status=delete-unavailable`);
  if (record.object_path) {
    const { error: storageError } = await maintenance.storage.from(walletBucket).remove([record.object_path]);
    if (storageError) redirect(`${target}?status=delete-incomplete`);
  }
  const { data: finished } = await maintenance.rpc("finish_wallet_record_deletion", args);
  if (!finished) redirect(`${target}?status=delete-incomplete`);
  redirect("/wallet?status=record-deleted");
}

export async function deleteWalletAccount(form: FormData) {
  const { supabase, userId } = await requireWalletSession();
  const password = form.get("password");
  if (form.get("confirm") !== "yes" || typeof password !== "string" || !password || password.length > 1024) {
    redirect("/wallet/account?status=confirm");
  }
  const maintenance = walletMaintenanceClient();
  if (!maintenance) redirect("/wallet/account?status=unavailable");

  const { data: { user } } = await supabase.auth.getUser();
  if (user?.id !== userId || !user.email) redirect("/wallet/account?status=confirm");
  const { url, key } = getSupabaseConfig();
  const verifier = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await verifier.auth.signInWithPassword({ email: user.email, password });
  if (data.user?.id !== userId || !data.session) redirect("/wallet/account?status=confirm");
  const { error: revokeError } = await verifier.auth.signOut({ scope: "local" });
  if (revokeError) redirect("/wallet/account?status=unavailable");

  const args = { p_owner: userId };
  const { data: started } = await maintenance.rpc("begin_wallet_account_deletion", args);
  if (!started) redirect("/wallet/account?status=unavailable");

  const storage = maintenance.storage.from(walletBucket);
  for (let batch = 0; batch < 10; batch++) {
    const { data: paths, error } = await maintenance.rpc("wallet_account_file_paths", args);
    if (error || !paths) redirect("/wallet/account?status=incomplete");
    if (paths.length === 0) {
      const { error: deleteError } = await maintenance.auth.admin.deleteUser(userId);
      if (deleteError) redirect("/wallet/account?status=incomplete");
      await supabase.auth.signOut({ scope: "local" });
      redirect("/?status=account-deleted");
    }
    const { error: removeError } = await storage.remove(paths);
    if (removeError) redirect("/wallet/account?status=incomplete");
  }
  redirect("/wallet/account?status=incomplete");
}
