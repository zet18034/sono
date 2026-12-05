-- 분류 사용량을 한 번에 올리고 새 값을 돌려준다(동시에 여러 번 불러도 정확히 셈). 서버(service role)만 부를 수 있다.
create or replace function public.bump_classify_usage(p_user uuid, p_day date) returns int
language sql security definer set search_path = '' as $$
  insert into public.classify_usage (user_id, day, count) values (p_user, p_day, 1)
  on conflict (user_id, day) do update set count = public.classify_usage.count + 1
  returning count;
$$;
revoke all on function public.bump_classify_usage(uuid, date) from public, anon, authenticated;
grant execute on function public.bump_classify_usage(uuid, date) to service_role;
