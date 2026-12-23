-- 설계 §7-1·2: 본인만 읽기·쓰기, 허용 목록 계정만 가입
begin;
select plan(35);

insert into public.allowed_emails(email) values ('a@test.local'), ('b@test.local');
insert into auth.users (id, email, instance_id, aud, role)
values ('11111111-1111-4111-8111-111111111111', 'a@test.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
       ('22222222-2222-4222-8222-222222222222', 'B@TEST.LOCAL', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

select throws_ok(
  $$ insert into auth.users (id, email, instance_id, aud, role) values ('33333333-3333-4333-8333-333333333333', 'x@evil.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated') $$,
  'P0001', '초대된 계정만 쓸 수 있어요', '허용 목록에 없는 계정은 가입이 막힌다');

-- 7개 데이터 표 + 내부 표 2개 모두 RLS 켜짐
select ok((select relrowsecurity from pg_class where oid = ('public.' || t)::regclass), t || ' RLS 켜짐')
from unnest(array['memos','proposals','projects','tasks','events','thoughts','journal_entries','allowed_emails','classify_usage']) t;

-- 표 권한이 명시돼 있다(원격처럼 자동 권한이 없어도 동작하도록)
select ok(has_table_privilege('authenticated', 'public.memos', 'INSERT, SELECT, UPDATE'), 'authenticated는 memos 조회·추가·수정 권한');
select ok(not has_table_privilege('authenticated', 'public.memos', 'DELETE'), 'authenticated는 memos 지우기 권한 없음');

-- A로 각 표에 한 줄씩
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
insert into public.memos(id, text) values ('aaaaaaaa-0000-4000-8000-000000000001', 'A의 메모');
insert into public.proposals(id, memo_id, kind, payload) values ('aaaaaaaa-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'task', '{}');
insert into public.projects(id, name) values ('aaaaaaaa-0000-4000-8000-000000000003', 'A 프로젝트');
insert into public.tasks(id, title) values ('aaaaaaaa-0000-4000-8000-000000000004', 'A 할 일');
insert into public.events(id, title, date) values ('aaaaaaaa-0000-4000-8000-000000000005', 'A 일정', '2026-12-05');
insert into public.thoughts(id, text) values ('aaaaaaaa-0000-4000-8000-000000000006', 'A 생각');
insert into public.journal_entries(id, date, text) values ('aaaaaaaa-0000-4000-8000-000000000007', '2026-12-05', 'A 일기');
select is((select count(*)::int from public.memos), 1, 'A는 자기 메모를 본다');
select is((select user_id from public.memos limit 1), '11111111-1111-4111-8111-111111111111'::uuid, 'user_id는 로그인한 사람으로 채워진다');

-- B로 바꾸면 하나도 안 보인다
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is((select count(*)::int from public.memos), 0, 'B는 A의 메모를 못 본다');
select is((select count(*)::int from public.proposals), 0, 'B는 A의 제안을 못 본다');
select is((select count(*)::int from public.projects), 0, 'B는 A의 프로젝트를 못 본다');
select is((select count(*)::int from public.tasks), 0, 'B는 A의 할 일을 못 본다');
select is((select count(*)::int from public.events), 0, 'B는 A의 일정을 못 본다');
select is((select count(*)::int from public.thoughts), 0, 'B는 A의 생각을 못 본다');
select is((select count(*)::int from public.journal_entries), 0, 'B는 A의 일기를 못 본다');
select is_empty($$ update public.memos set text = '해킹' where id = 'aaaaaaaa-0000-4000-8000-000000000001' returning id $$, 'B는 A의 메모를 못 고친다');
select throws_ok($$ insert into public.memos(id, text, user_id) values ('bbbbbbbb-0000-4000-8000-000000000001', '가장', '11111111-1111-4111-8111-111111111111') $$, '42501', null, 'B는 A 이름으로 줄을 넣지 못한다');
select throws_ok($$ select count(*) from public.allowed_emails $$, '42501', null, '로그인한 사람도 허용 목록은 못 본다');
select throws_ok($$ select count(*) from public.classify_usage $$, '42501', null, '로그인한 사람도 사용량 표는 못 본다');

-- 로그아웃(anon)
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select count(*) from public.memos $$, '42501', null, '로그아웃 상태는 메모를 못 본다');
select throws_ok($$ select count(*) from public.journal_entries $$, '42501', null, '로그아웃 상태는 일기를 못 본다');

-- 마지막 수정 승리: 더 오래된 updated_at으로 덮어쓰지 못하고, server_updated_at은 서버가 정한다
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
update public.tasks set title = '새 제목', updated_at = '2030-01-01T00:00:00Z' where id = 'aaaaaaaa-0000-4000-8000-000000000004';
update public.tasks set title = '옛 제목', updated_at = '2020-01-01T00:00:00Z' where id = 'aaaaaaaa-0000-4000-8000-000000000004';
select is((select title from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000004'), '새 제목', '더 오래된 수정은 무시된다');
select ok((select server_updated_at > now() - interval '1 minute' from public.tasks where id = 'aaaaaaaa-0000-4000-8000-000000000004'), 'server_updated_at은 서버 시각');

-- 깨우기: 비로그인은 함수로 시각만 적고, 표에는 직접 손대지 못하며, 한 시간에 한 번만 실제로 쓴다
reset role;
select ok((select relrowsecurity from pg_class where oid = 'public.heartbeat'::regclass), 'heartbeat RLS 켜짐');
set local role anon;
select ok(public.heartbeat() is not null, '비로그인도 heartbeat()를 부를 수 있다');
select throws_ok($$ select count(*) from public.heartbeat $$, '42501', null, '비로그인은 heartbeat 표를 직접 못 본다');
reset role;
update public.heartbeat set beat_at = now() - interval '10 minutes';
set local role anon;
select is(public.heartbeat(), now() - interval '10 minutes', '한 시간이 안 됐으면 다시 쓰지 않는다');
reset role;
update public.heartbeat set beat_at = now() - interval '2 hours';
set local role anon;
select is(public.heartbeat(), now(), '한 시간이 지났으면 새 시각을 적는다');
reset role;
select is((select count(*)::int from public.heartbeat), 1, 'heartbeat는 늘 한 줄');

select * from finish();
rollback;
