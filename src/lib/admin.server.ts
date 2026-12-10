import { createClient } from "@supabase/supabase-js";

/** Returns a service-role client only if the access token belongs to an allow-listed admin. */
export async function requireAdmin(token: string) {
  const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw new Error("The database isn't connected on the server.");
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await admin.auth.getUser(token);
  const email = data.user?.email?.toLowerCase();
  if (!email || !data.user?.email_confirmed_at) throw new Error("Not allowed.");
  const { data: rows } = await admin.from("admin_emails").select("email");
  if (!rows?.some((r) => String(r.email).toLowerCase() === email)) throw new Error("Not allowed.");
  return admin;
}
