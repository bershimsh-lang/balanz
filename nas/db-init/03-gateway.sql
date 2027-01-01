-- שירות הכניסה רושם משתמשת בפעם הראשונה. רק התפקיד gateway_svc יכול לקרוא לפונקציה.
create function public.gw_ensure_user(p_email text) returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare v uuid;
begin
  select id into v from auth.users where email = lower(p_email);
  if v is null then
    insert into auth.users (id, email) values (gen_random_uuid(), lower(p_email)) returning id into v;
  end if;
  return v;
end $$;
revoke all on function public.gw_ensure_user(text) from public, anon, authenticated;
grant execute on function public.gw_ensure_user(text) to gateway_svc;
