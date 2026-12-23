-- 무료 프로젝트는 7일 동안 데이터베이스 활동이 적으면 멈춘다(2026-12-23 실제로 멈춤: 인증 서버 상태만 묻는 요청으로는 막지 못함).
-- GitHub Actions가 매일 heartbeat()를 불러 한 줄짜리 표에 시각을 적는다. 사용자 데이터와는 무관하다.
create table public.heartbeat (
  id boolean primary key default true check (id), -- 늘 한 줄
  beat_at timestamptz not null default now()
);
alter table public.heartbeat enable row level security; -- 정책 없음: 표를 직접 읽거나 쓸 수 없다
revoke all on public.heartbeat from anon, authenticated;

-- 공개 키로 누구나 부를 수 있으므로 한 시간에 한 번만 실제로 쓴다. 돌려주는 것은 마지막 시각뿐.
create or replace function public.heartbeat() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare last_beat timestamptz;
begin
  insert into public.heartbeat as h (id, beat_at) values (true, now())
  on conflict (id) do update set beat_at = excluded.beat_at where h.beat_at < now() - interval '1 hour';
  select h.beat_at into last_beat from public.heartbeat h;
  return last_beat;
end $$;
revoke all on function public.heartbeat() from public, authenticated;
grant execute on function public.heartbeat() to anon;
