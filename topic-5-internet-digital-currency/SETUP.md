# Accounts, progress tracking and teacher dashboards

This adds real student accounts, saved answers, teacher dashboards and
in-app notifications to the Topic 5 lesson.

Everything is backed by Supabase (the free tier is enough). This document
walks through the one-time setup.

**Your project:** [IGCSEDB](https://supabase.com/dashboard) - URL `https://xwgouwbcxtuypjddmkde.supabase.co`

---

## 1. Run the database schema (2 minutes)

This is the only step that has to be done before anything works.

**Copy the SQL text, not the file path.** The SQL Editor only accepts SQL
statements - pasting a filename like `app/db/schema.sql` gives:

    ERROR: 42601: syntax error at or near "app"

To get the SQL into the editor:

1. Open the raw file in your browser:
   `https://johnmhv19.github.io/IGCSE_CS_BigIdeas/topic-5-internet-digital-currency/app/db/schema.sql`
2. Select all the text (Ctrl+A / Cmd+A) and copy it.
3. In your project dashboard open **SQL Editor** > **New query**.
4. Paste the copied SQL, then click **Run**.

It should report success. It creates 6 tables, 19 row-level-security
policies, the profile trigger and the `teacher_roster` view. It is safe to
run more than once - everything uses `if not exists`.

> **Already ran the schema before 6 December 2026?** Then also run
> `app/db/fix-recursion.sql` (same place, SQL Editor). An earlier version of
> the schema had a policy that queried `public.profiles` from inside a policy
> on `public.profiles`, which Postgres rejects with:
>
>     42P17: infinite recursion detected in policy for relation "profiles"
>
> That error breaks **every** signed-in user, so nobody can sign in at all.
> The fix drops that one policy and replaces it with an equivalent that goes
> through a `security definer` helper function. It is safe to run more than
> once.

## 2. Add your keys (1 minute)

1. In the dashboard go to **Project Settings** > **API** (or **Data API**
   on the newer layout).
2. Copy the **anon public** key. The Project URL is already known:
   `https://xwgouwbcxtuypjddmkde.supabase.co`
3. Open `app/js/config.js` in this repo and paste them in:

       window.APP_CONFIG = {
         SUPABASE_URL: 'https://xwgouwbcxtuypjddmkde.supabase.co',
         SUPABASE_ANON_KEY: 'eyJhbGciOi...'
       };

Commit that change. The anon key is designed to be public - the database is
protected by the RLS policies in the schema, not by hiding the key.

## 3. Turn off email confirmation (important)

By default Supabase emails a confirmation link, and this app has no real
inbox for the synthetic addresses it uses.

1. Go to **Authentication** > **Sign In / Providers** > **Email**.
2. Turn off both **Confirm email** and **Require email confirmation**.
3. Save.

## 4. Create your teacher account

1. Open the deployed site and choose **Create account**.
2. Set the role to **Teacher**.
3. Sign in.

You are now a teacher. You can create student accounts by inviting the
username you want them to use.

---

## How the account model works

- A username and a password are all a student needs. No real email address
  is involved, so it works for under-16s and needs no inbox.
- Students sign themselves up first, then give their teacher the username.
- A teacher types that username into Teacher dashboard -> Add a student.
- The student gets a notification (bell icon) and must accept the invite
  before the teacher can see any of their work.
- Until they accept, the teacher sees nothing. This is enforced in the
  database with row-level security, not just in the interface.

## What a teacher can see

For each student who has accepted:

- Sections completed out of the total
- Concept check score out of 12
- Every individual answer, with correct/incorrect and what they chose
- A timeline of activity (section completions, quiz submissions)

## What a student can see

- Their own progress, section by section
- Every answer they have given
- Pending class invitations, with Accept / Decline
- Their notifications

## Privacy

Each student only ever sees their own rows. Each teacher only sees students
who have explicitly accepted their invite. These rules live in the
row-level-security policies in `app/db/schema.sql` - they hold even if
someone calls the API directly.

## If you want to start a different Supabase project

Run `app/db/schema.sql` there as well, then point `app/js/config.js` at
the new URL and key. Nothing else needs changing.
