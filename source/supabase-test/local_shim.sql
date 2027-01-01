-- תחליף מקומי למה ש-Supabase מספק (לבדיקות בלבד, לא מריצים ב-Supabase)
do $$ begin if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; create role authenticated nologin; create role authenticator login noinherit; end if; end $$;
grant anon, authenticated to authenticator;
create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(coalesce(current_setting('request.jwt.claim.sub', true),
                         (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'marina@example.com'), ('22222222-2222-2222-2222-222222222222', 'other@example.com');
