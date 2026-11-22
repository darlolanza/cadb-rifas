import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { demoMode } from "./format";

/** Server only. Never import into Client Components. */
export function adminDb(): SupabaseClient {
  if (demoMode()) throw new Error("Falta configurar Supabase");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
export async function authDb() {
  if (demoMode()) throw new Error("Falta configurar Supabase");
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => {
        try { items.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); }
        catch { /* Server Component cannot update cookies; proxy handles refresh. */ }
      }
    }
  });
}
export async function currentAdmin() {
  if (demoMode()) return null;
  const auth = await authDb();
  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user) return null;
  const { data } = await adminDb().from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  return data ? user : null;
}
