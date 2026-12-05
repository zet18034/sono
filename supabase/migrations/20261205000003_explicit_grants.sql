-- 표 사용 권한을 명시한다. 원격 프로젝트는 새 표에 자동 권한을 주지 않아 RLS 앞에서 막혔다(2026-12-05 "permission denied for table memos").
-- 로컬과 원격이 같게: 먼저 모두 걷어 내고 필요한 것만 준다. 지우기(DELETE)는 주지 않는다(지우기는 deleted_at).
revoke all on public.memos, public.proposals, public.projects, public.tasks, public.events, public.thoughts, public.journal_entries
  from anon, authenticated;
grant select, insert, update on public.memos, public.proposals, public.projects, public.tasks, public.events, public.thoughts, public.journal_entries
  to authenticated;
