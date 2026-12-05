-- Sono 1판 스키마 (계획 Task 2, 설계 §7·§8)
-- 원칙: 모든 데이터 표는 본인만(RLS). id는 클라이언트가 만든다. 지우기는 deleted_at.
-- updated_at = 고친 기기의 시각(어느 쪽이 이기는지), server_updated_at = 서버가 받은 시각(받아 오기 기준).

-- 허용 목록(가입 제한). API로는 아무도 못 읽음(RLS + 정책 없음). 값은 대시보드 SQL로 넣는다(공개 저장소에 이메일을 올리지 않음).
create table public.allowed_emails (
  email text primary key
);
alter table public.allowed_emails enable row level security;

create or replace function public.enforce_allowlist() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or not exists (select 1 from public.allowed_emails a where lower(a.email) = lower(new.email)) then
    raise exception '초대된 계정만 쓸 수 있어요' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger enforce_allowlist before insert on auth.users for each row execute function public.enforce_allowlist();

-- 공통: 마지막 수정 승리 + 서버 시각
create or replace function public.sono_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old; -- 더 오래된 수정은 무시
  end if;
  new.server_updated_at := now();
  if tg_op = 'UPDATE' then new.created_at := old.created_at; new.user_id := old.user_id; end if;
  return new;
end $$;

-- 표 만들기 도우미: 공통 열은 아래에 직접 적는다(가독성)
create table public.memos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text text not null check (length(text) between 1 and 5000),
  status text not null default 'unclassified' check (status in ('unclassified','proposed','done','failed')),
  device text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  memo_id uuid not null,
  kind text not null check (kind in ('event','task','project','thought')),
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending','approved','dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#4772fa',
  target_date date,
  sort int not null default 0,
  memo_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  do_date date,
  due_date date,
  due_time text,
  start_time text,
  end_time text,
  priority smallint not null default 0 check (priority between 0 and 3),
  tags text[] not null default '{}',
  project_id uuid,
  step_order int,
  completed_at timestamptz,
  memo_id uuid,
  needs_confirmation boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  date date not null,
  start_time text,
  end_time text,
  all_day boolean not null default false,
  project_id uuid,
  memo_id uuid,
  needs_confirmation boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

create table public.thoughts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text text not null,
  tags text[] not null default '{}',
  project_id uuid,
  memo_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

-- 분류 사용량(Edge Function이 service role로만 씀)
create table public.classify_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  count int not null default 0,
  primary key (user_id, day)
);
alter table public.classify_usage enable row level security;

-- 데이터 표 7개: RLS, 정책(조회·추가·수정, 지우기 정책 없음), 트리거, 인덱스
do $$
declare t text;
begin
  foreach t in array array['memos','proposals','projects','tasks','events','thoughts','journal_entries'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%s_select_own" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t, t);
    execute format('create policy "%s_insert_own" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t, t);
    execute format('create policy "%s_update_own" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t, t);
    execute format('create trigger %I_touch before insert or update on public.%I for each row execute function public.sono_touch()', t, t);
    execute format('create index %I_sync on public.%I (user_id, server_updated_at)', t, t);
  end loop;
end $$;

-- anon은 데이터 표에 아무 권한도 없게
revoke all on public.memos, public.proposals, public.projects, public.tasks, public.events, public.thoughts, public.journal_entries, public.allowed_emails, public.classify_usage from anon;
revoke all on public.allowed_emails, public.classify_usage from authenticated;
