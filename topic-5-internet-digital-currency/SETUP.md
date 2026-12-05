# Accounts, progress tracking and teacher dashboards

This adds real student accounts, saved answers, teacher dashboards and
in-app notifications to the Topic 5 lesson.

Everything is backed by Supabase (the free tier is enough). This document
walks through the one-time setup.

---

## 1. Create a Supabase project (5 minutes)

1. Go to supabase.com and sign up (free).
2. New project -> pick a name, a strong database password, a region near you.
3. Wait for the project to finish provisioning (about 1 minute).

## 2. Run the database schema (2 minutes)

1. In your project, open SQL Editor -> New query.
2. Open app/db/schema.sql from this repo, copy all of it, paste it in.
3. Click Run. It should report success.

This creates the tables, the row-level-security policies, the notifications
table and the teacher_roster view.

## 3. Add your keys (1 minute)

1. Open Project Settings -> API (or Data API on newer layouts).
2. Copy the Project URL and the anon public key.
3. Open app/js/config.js in this repo and paste them in:

    window.APP_CONFIG = {
      SUPABASE_URL: 'https://xxxxxxxxxxxx.supabase.co',
      SUPABASE_ANON_KEY: 'eyJhbGciOi...'
    };

Commit that change. The anon key is designed to be public - the database is
protected by the RLS policies in the schema, not by hiding the key.

## 4. Turn off email confirmation (important)

By default Supabase emails a confirmation link, and this app has no real
inbox for the synthetic addresses it uses.

1. Go to Authentication -> Sign In / Providers -> Email.
2. Turn off both "Confirm email" and "Require email confirmation".
3. Save.

## 5. Create your teacher account

1. Open the deployed site and choose Create account.
2. Set the role to Teacher.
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
row-level-security policies in app/db/schema.sql - they hold even if
someone calls the API directly.
