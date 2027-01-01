"use server";

import { createAuthenticatedSupabaseClient } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isSupabaseConfigured } from "@/lib/server/guardrails";

export async function deleteMyAccount({ data }: { data?: { token?: string } } = {}) {
  if (!data?.token) throw new Error("Unauthorized");

  const { userId } = await createAuthenticatedSupabaseClient(data.token);

  if (!isSupabaseConfigured()) {
    // Demo mode: no real auth user to delete. The client will sign out locally.
    return { ok: true as const, demo: true as const };
  }

  // Remove user-owned rows that do not cascade from auth.users.
  const tables = [
    "notifications",
    "checkpoints",
    "user_interests",
    "guide_verifications",
    "user_roles",
    "profiles",
  ] as const;

  for (const table of tables) {
    const { error } = await (supabaseAdmin as any).from(table).delete().eq("user_id", userId);
    if (error) throw new Error(`Failed to remove ${table}: ${error.message}`);
  }

  // Bookings reference auth.users with ON DELETE CASCADE in the schema, but remove
  // explicitly as well so this stays correct if the constraint differs.
  await (supabaseAdmin as any).from("bookings").delete().eq("user_id", userId);

  const { error } = await (supabaseAdmin as any).auth.admin.deleteUser(userId);
  if (error) throw new Error(error.message);

  return { ok: true as const, demo: false as const };
}
