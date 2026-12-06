/* ============================================================================
   Supabase connection settings.

   Fill these in from your Supabase project:
     Dashboard > Project Settings > API Keys
       Project URL   -> SUPABASE_URL
       public key    -> SUPABASE_ANON_KEY

   Use the PUBLIC key (starts sb_publishable_ or eyJhbGciOi...). It is
   designed to be embedded in a browser - security comes from the row level
   security policies in db/schema.sql, not from hiding this key.

   Never put the private key (sb_secret_...) in this file. It bypasses row
   level security and would let anyone who loads the site read every
   student's data.

   EMAIL_DOMAIN is the domain used to build the synthetic sign-in address
   (username@EMAIL_DOMAIN). Supabase validates the address shape even when
   it sends no mail, so it must be a domain the validator accepts.

   While SUPABASE_URL and SUPABASE_ANON_KEY are blank the lesson runs in
   local-only mode: no sign-in gate, and no progress is saved.
   See SETUP.md for the full walkthrough.
   ============================================================================ */
window.APP_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  EMAIL_DOMAIN: 'students.igcse.test'
};
