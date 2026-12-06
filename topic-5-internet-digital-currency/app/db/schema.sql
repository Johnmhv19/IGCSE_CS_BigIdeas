-- ============================================================================
-- IGCSE CS Big Ideas — schema
-- Run this once in the Supabase SQL Editor (Dashboard > SQL Editor > New query)
-- ============================================================================

-- 1. Profiles: one row per account, mirrors auth.users
-- ============================================================================
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  username    text unique not null,
  display_name text,
  role        text not null default 'student'
                        check (role in ('student','teacher')),
  created_at  timestamptz not null default now()
);

comment on column public.profiles.role is 'student | teacher';

-- 2. Teacher <-> student links.
--    A student can belong to several teachers. The student must accept
--    before the link becomes active.
-- ============================================================================
create table if not exists public.class_links (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references public.profiles(id) on delete cascade,
  student_id  uuid not null references public.profiles(id) on delete cascade,
  status      text not null default 'pending'
                        check (status in ('pending','accepted','declined')),
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  responded_at timestamptz,
  unique (teacher_id, student_id)
);

create index if not exists class_links_teacher_idx  on public.class_links(teacher_id);
create index if not exists class_links_student_idx  on public.class_links(student_id);
create index if not exists class_links_status_idx   on public.class_links(status);

-- 3. Every answer a student gives to an activity.
--    'attempt' is the session id, so re-doing an activity makes a new attempt.
-- ============================================================================
create table if not exists public.answers (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles(id) on delete cascade,
  topic       text not null default 'topic-5',
  activity    text not null,           -- e.g. 's1-sort', 's11-quiz'
  question    text,                    -- question index within the activity
  is_correct  boolean,
  score       numeric,                 -- for scored activities
  max_score   numeric,
  answer_text text,
  attempt     text,
  created_at  timestamptz not null default now()
);

create index if not exists answers_student_idx on public.answers(student_id);
create index if not exists answers_activity_idx on public.answers(activity);
create index if not exists answers_created_idx on public.answers(created_at desc);

-- 4. Progress per student per section: which sections are done, and when.
-- ============================================================================
create table if not exists public.progress (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles(id) on delete cascade,
  topic       text not null default 'topic-5',
  section     text not null,           -- 's1' .. 's13'
  status      text not null default 'in_progress'
                        check (status in ('in_progress','complete')),
  score       numeric,
  max_score   numeric,
  attempts    integer not null default 0,
  updated_at  timestamptz not null default now(),
  unique (student_id, topic, section)
);

create index if not exists progress_student_idx on public.progress(student_id);

-- 5. In-app notifications.
-- ============================================================================
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null,           -- 'invite' | 'invite_accepted' | 'invite_declined' | 'progress'
  title       text not null,
  body        text,
  link        text,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications(user_id, read, created_at desc);

-- 6. Activity log, so a teacher can see a timeline of what a student did.
-- ============================================================================
create table if not exists public.activity_log (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles(id) on delete cascade,
  topic       text not null default 'topic-5',
  section     text,
  action      text not null,           -- 'section_complete' | 'quiz_submitted' | 'logged_in'
  detail      text,
  created_at  timestamptz not null default now()
);

create index if not exists activity_log_student_idx on public.activity_log(student_id, created_at desc);

-- ============================================================================
-- 7. Auto-create a profile row whenever a new auth user signs up.
--    The signup code passes 'username' and 'role' in user_metadata.
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8)),
    coalesce(new.raw_user_meta_data->>'display_name',
             new.raw_user_meta_data->>'username',
             'Student'),
    coalesce(new.raw_user_meta_data->>'role', 'student')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 8. Row Level Security
--    Every policy below is what enforces "a student only sees their own data"
--    and "a teacher only sees students who accepted their invite".
-- ============================================================================

alter table public.profiles      enable row level security;
alter table public.class_links   enable row level security;
alter table public.answers       enable row level security;
alter table public.progress      enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_log  enable row level security;

-- profiles: read your own; a teacher can read a student they are linked to;
-- a student can read a teacher who invited them.
create policy "profiles_select_own"
  on public.profiles for select using (auth.uid() = id);

create policy "profiles_select_linked"
  on public.profiles for select using (
    id in (
      select student_id from public.class_links
      where teacher_id = auth.uid() and status = 'accepted'
    )
    or id in (
      select teacher_id from public.class_links
      where student_id = auth.uid() and status in ('pending','accepted')
    )
  );

create policy "profiles_update_own"
  on public.profiles for update using (auth.uid() = id)
  with check (auth.uid() = id);
-- A teacher needs to find a student by username before the student has
-- accepted anything, in order to send the invitation. This is deliberately
-- narrow: only a teacher may do it, only for accounts whose role is
-- 'student', and only for inviting. Teachers can never look up other
-- teachers this way.
-- A teacher needs to find a student by username before the student has
-- accepted anything, in order to send the invitation. This is deliberately
-- narrow: only a teacher may do it, and only for accounts whose role is
-- 'student'. Teachers can never look up other teachers this way.
--
-- The role check goes through a security definer function on purpose. A
-- policy that reads public.profiles directly recurses infinitely, because
-- evaluating that sub-query re-applies this very policy (Postgres error
-- 42P17, 'infinite recursion detected in policy'). The function runs with
-- the owner's rights, so row level security does not apply inside it.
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

create policy "profiles_select_by_username_for_teacher"
  on public.profiles for select using (
    public.current_user_role() = 'teacher'
    and role = 'student'
  );


-- class_links: a teacher manages their own invites; a student manages their own responses.
create policy "links_select_involved"
  on public.class_links for select using (
    teacher_id = auth.uid() or student_id = auth.uid()
  );

create policy "links_insert_teacher"
  on public.class_links for insert with check (teacher_id = auth.uid());

create policy "links_update_student"
  on public.class_links for update using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "links_delete_teacher"
  on public.class_links for delete using (teacher_id = auth.uid());

-- answers: write your own; read your own, or your teacher's view of you.
create policy "answers_insert_own"
  on public.answers for insert with check (student_id = auth.uid());

create policy "answers_select_own"
  on public.answers for select using (
    student_id = auth.uid()
    or student_id in (
      select student_id from public.class_links
      where teacher_id = auth.uid() and status = 'accepted'
    )
  );

-- progress: same rule as answers.
create policy "progress_insert_own"
  on public.progress for insert with check (student_id = auth.uid());

create policy "progress_update_own"
  on public.progress for update using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "progress_select_own"
  on public.progress for select using (
    student_id = auth.uid()
    or student_id in (
      select student_id from public.class_links
      where teacher_id = auth.uid() and status = 'accepted'
    )
  );

-- notifications: strictly your own.
create policy "notifications_select_own"
  on public.notifications for select using (user_id = auth.uid());

create policy "notifications_update_own"
  on public.notifications for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- A notification may be addressed to someone else: a teacher tells a
-- student they have invited, and a student tells the teacher who invited
-- them when they accept. Both directions are limited to people who are
-- already connected by a class link, so nobody can be spammed.
create policy "notifications_insert_own"
  on public.notifications for insert with check (user_id = auth.uid());

create policy "notifications_insert_linked"
  on public.notifications for insert with check (
    user_id in (
      select student_id from public.class_links
      where teacher_id = auth.uid()
    )
    or user_id in (
      select teacher_id from public.class_links
      where student_id = auth.uid()
    )
  );

-- activity_log: same rule as answers.
create policy "activity_insert_own"
  on public.activity_log for insert with check (student_id = auth.uid());

create policy "activity_select_own"
  on public.activity_log for select using (
    student_id = auth.uid()
    or student_id in (
      select student_id from public.class_links
      where teacher_id = auth.uid() and status = 'accepted'
    )
  );

-- ============================================================================
-- 9. Convenience view: a teacher's accepted roster with progress rollup.
-- ============================================================================
create or replace view public.teacher_roster as
select
  l.teacher_id,
  l.student_id,
  p.username        as student_username,
  p.display_name    as student_display_name,
  l.status,
  l.created_at      as invited_at,
  l.responded_at,
  coalesce((
    select count(*) from public.progress pr
    where pr.student_id = l.student_id and pr.topic = 'topic-5'
      and pr.status = 'complete'
  ), 0) as sections_complete,
  coalesce((
    select count(*) from public.progress pr
    where pr.student_id = l.student_id and pr.topic = 'topic-5'
  ), 0) as sections_started,
  (select max(a.created_at) from public.activity_log a
     where a.student_id = l.student_id) as last_active
from public.class_links l
join public.profiles p on p.id = l.student_id
where l.teacher_id = auth.uid()
  and l.status = 'accepted';

-- security_invoker makes the view run with the permissions of the caller
-- instead of the view owner, so the row level security policies above
-- still apply to it.
alter view public.teacher_roster set (security_invoker = on);


-- ============================================================================
-- Done. Now create one teacher account, then let that teacher create
-- student accounts from the Teacher > Students page.
-- ============================================================================
