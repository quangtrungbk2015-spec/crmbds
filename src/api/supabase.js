import { createClient } from '@supabase/supabase-js';
import { validateSupabaseConfig } from '@/lib/supabase-config';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabaseConfigError=validateSupabaseConfig(url,key);
export const supabaseConfigured = !supabaseConfigError;
export const supabase = supabaseConfigured ? createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;
export function requireSupabase() {
  if (!supabase) throw new Error(supabaseConfigError+' Thêm vào .env.local rồi khởi động lại app.');
  return supabase;
}
