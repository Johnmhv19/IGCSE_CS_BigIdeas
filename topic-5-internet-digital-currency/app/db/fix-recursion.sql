-- ============================================================================
-- Hotfix: fix the infinite recursion in the profiles policies.
--
-- Run this in Supabase SQL Editor > New query, then Run.
-- It replaces one broken policy and adds a helper function.
-- Safe to run more than once.
-- ============================================================================

-- 1. Remove the policy that reads public.profiles inside a policy on
--    public.profiles. Evaluating that sub-query re-applies the policy,
--    which Postgres rejects as 42P17 'infinite recursion detected in
--    policy for relation "profiles"'. Every signed-in user reading their
--    own profile fails with that error, so the app cannot sign anyone in.
drop policy if exists "profiles_select_by_username_for_teacher" on public.profiles;

-- 2. A security definer function runs with the owner's rights, so the
--    row-level-security policies do not apply inside it. That breaks the
--    recursion cleanly.
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;

-- 3. Re-add the policy, this time using the function instead of a
--    sub-query on public.profiles.
--    Only a teacher may look up student accounts, and only to invite them.
create policy "profiles_select_by_username_for_teacher"
  on public.profiles for select using (
    public.current_user_role() = 'teacher'
    and role = 'student'
  );

-- Done. No other policy needs changing.
-- ============================================================================
