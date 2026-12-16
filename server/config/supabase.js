import { createClient } from '@supabase/supabase-js';
import { getEnvConfig } from './env.js';

let cachedClient = null;

export function getSupabaseClient() {
  if (cachedClient) {
    return cachedClient;
  }

  const { supabaseUrl, supabaseServiceRoleKey } = getEnvConfig();
  cachedClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}
