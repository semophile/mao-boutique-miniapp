// Supabase Edge permits reading environment variables but forbids setEnv.
// A plain per-isolate object holds DB-loaded shop config without mutating it.
export const env = typeof Deno !== 'undefined'
  ? { SUPABASE_URL: Deno.env.get('SUPABASE_URL'), SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') }
  : process.env;
