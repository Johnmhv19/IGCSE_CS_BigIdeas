/* ============================================================================
   Supabase connection settings.

   TODO: fill these in from your Supabase project before deploying with
   accounts enabled:
     Dashboard > Project Settings > API
       Project URL     -> SUPABASE_URL
       anon public key -> SUPABASE_ANON_KEY

   The anon key is designed to be public - it is safe to commit. Security comes
   from the row level security policies in db/schema.sql, not from hiding
   this key.

   While these are blank the lesson runs in local-only mode: no sign-in gate,
   and no progress is saved. See SETUP.md for the full walkthrough.
   ============================================================================ */
window.APP_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: ''
};
