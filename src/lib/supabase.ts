import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;
/** Supabase client, or null when the env vars are not set (local-only mode). */
export function supabase(): SupabaseClient | null {
  if (!url || !key || url.includes('YOUR-PROJECT')) return null;
  if (!client) client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return client;
}
export const cloudEnabled = () => supabase() !== null;
