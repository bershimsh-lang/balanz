-- =====================================================================
-- יומן אימונים 2.0 · סכמת מסד הנתונים (Supabase / PostgreSQL)
-- להרצה פעם אחת ב-Supabase: SQL Editor ← New query ← להדביק ← Run
-- כל הסכומים נשמרים באגורות (מספר שלם) כדי למנוע טעויות עיגול.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ---------- עזר: עדכון updated_at ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- פרופיל (פרטי העסק והגדרות) ----------
create table if not exists public.profiles (
  user_id          uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  full_name        text not null default '',
  business_id      text not null default '',          -- מספר עוסק פטור
  bank_details     text not null default '',          -- פרטי חשבון להעברה
  phone            text not null default '',
  reminder_enabled boolean not null default true,
  reminder_time    time not null default '17:00',
  reminder_days    smallint[] not null default '{0,1,2,3,4}',
  micro_business   boolean,                            -- רשומה כבעלת עסק זעיר? null = לא ידוע
  payment_terms_days smallint not null default 15 check (payment_terms_days between 0 and 120),
  onboarded        boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create or replace trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- ספקים ----------
create table if not exists public.providers (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name           text not null check (length(btrim(name)) > 0),
  contact_name   text not null default '',
  contact_phone  text not null default '',
  email          text not null default '',
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);

-- ---------- סוגי אימונים (כל סוג שייך לספק אחד) ----------
create table if not exists public.workout_types (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider_id  uuid not null,
  name         text not null check (length(btrim(name)) > 0),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  foreign key (provider_id, user_id) references public.providers(id, user_id) on delete restrict,
  unique (provider_id, name),
  unique (id, provider_id),
  unique (id, user_id)
);

-- ---------- מחירון: מחיר לשיעור לפי סוג, עם תאריך תחילה ----------
create table if not exists public.prices (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workout_type_id  uuid not null,
  amount           integer not null check (amount > 0),   -- באגורות
  valid_from       date not null,
  created_at       timestamptz not null default now(),
  foreign key (workout_type_id, user_id) references public.workout_types(id, user_id) on delete cascade,
  unique (workout_type_id, valid_from)
);

-- ---------- הלוח השבועי הקבוע ----------
create table if not exists public.schedule_slots (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  weekday          smallint not null check (weekday between 0 and 6),   -- 0 = ראשון
  start_time       time not null check (start_time <= '23:00'),
  workout_type_id  uuid not null,
  created_at       timestamptz not null default now(),
  foreign key (workout_type_id, user_id) references public.workout_types(id, user_id) on delete cascade,
  unique (user_id, weekday, start_time)
);

-- ---------- שיעורים מהלוח שסומנו "בוטל" (כדי שלא יופיעו כחסרים) ----------
create table if not exists public.slot_skips (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  skip_date   date not null,
  start_time  time not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, skip_date, start_time)
);

-- ---------- אימונים ----------
create or replace function public.minutes_of(t time) returns integer
language sql immutable as $$ select (extract(hour from t) * 60 + extract(minute from t))::integer $$;

create table if not exists public.workouts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workout_date     date not null,
  start_time       time not null check (start_time <= '23:00'),
  end_time         time generated always as (start_time + interval '1 hour') stored,
  provider_id      uuid not null,
  workout_type_id  uuid not null,
  performed_by     text not null default 'self' check (performed_by in ('self', 'substitute')),
  substitute_name  text,
  note             text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  foreign key (provider_id, user_id) references public.providers(id, user_id) on delete restrict,
  -- סוג האימון חייב להיות של אותו ספק
  foreign key (workout_type_id, provider_id) references public.workout_types(id, provider_id) on delete restrict,
  check ((performed_by = 'self' and substitute_name is null)
      or (performed_by = 'substitute' and length(btrim(coalesce(substitute_name, ''))) > 0)),
  -- אין שני אימונים חופפים באותו יום (כל אימון הוא שעה)
  exclude using gist (
    user_id with =,
    workout_date with =,
    int4range(public.minutes_of(start_time), public.minutes_of(start_time) + 60) with &&
  )
);
create index if not exists workouts_user_date on public.workouts (user_id, workout_date);
create or replace trigger workouts_touch before update on public.workouts
  for each row execute function public.touch_updated_at();

-- ---------- סגירת חודש ----------
create table if not exists public.month_closes (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month      date not null check (extract(day from month) = 1),
  closed_at  timestamptz not null default now(),
  primary key (user_id, month)
);

-- אי אפשר להוסיף, לשנות או למחוק אימון בחודש סגור
create or replace function public.workouts_month_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m date;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    m := date_trunc('month', old.workout_date)::date;
    if exists (select 1 from month_closes c where c.user_id = old.user_id and c.month = m) then
      raise exception 'MONTH_LOCKED' using hint = to_char(m, 'YYYY-MM');
    end if;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    m := date_trunc('month', new.workout_date)::date;
    if exists (select 1 from month_closes c where c.user_id = new.user_id and c.month = m) then
      raise exception 'MONTH_LOCKED' using hint = to_char(m, 'YYYY-MM');
    end if;
  end if;
  return coalesce(new, old);
end $$;
create or replace trigger workouts_month_guard before insert or update or delete on public.workouts
  for each row execute function public.workouts_month_guard();

-- ---------- דרישות תשלום (נוצרות רק בסגירת חודש) ----------
create table if not exists public.payment_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider_id  uuid not null,
  month        date not null check (extract(day from month) = 1),
  number       text not null,                 -- למשל 202612-3 (חודש ומספר רץ)
  amount       integer not null check (amount >= 0),
  lines        jsonb not null default '[]',   -- תמונת מצב: [{type, count, price, sum}]
  substitutes  jsonb not null default '[]',   -- [{date, time, type, name}] – לידיעה בלבד
  issued_date  date not null default current_date,
  due_date     date not null,
  sent_at      timestamptz,
  sent_via     text check (sent_via in ('whatsapp', 'email', 'other')),
  created_at   timestamptz not null default now(),
  foreign key (provider_id, user_id) references public.providers(id, user_id) on delete restrict,
  unique (user_id, provider_id, month),
  unique (user_id, number),
  unique (id, user_id)
);

-- ---------- תשלומים שהתקבלו ----------
create table if not exists public.payments (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  request_id     uuid not null,
  received_date  date not null,
  amount         integer not null check (amount > 0),       -- מה שנכנס בפועל
  withholding    integer not null default 0 check (withholding >= 0),  -- מס שנוכה במקור
  method         text not null default 'transfer' check (method in ('transfer', 'bit', 'cash', 'check', 'card', 'other')),
  note           text not null default '',
  created_at     timestamptz not null default now(),
  foreign key (request_id, user_id) references public.payment_requests(id, user_id) on delete restrict
);

-- לא ניתן לרשום יותר מהסכום שנדרש
create or replace function public.payments_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  req_amount integer;
  total integer;
begin
  select amount into req_amount from payment_requests where id = new.request_id;
  select coalesce(sum(amount + withholding), 0) into total
    from payments where request_id = new.request_id and id <> new.id;
  if total + new.amount + new.withholding > req_amount then
    raise exception 'OVERPAID' using hint = (req_amount - total)::text;
  end if;
  return new;
end $$;
create or replace trigger payments_guard before insert or update on public.payments
  for each row execute function public.payments_guard();

-- ---------- קבלות (מופקות ב-SUMIT, נרשמות כאן) ----------
create table if not exists public.receipts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  request_id    uuid not null,
  sumit_number  text not null check (length(btrim(sumit_number)) > 0),
  issued_date   date not null,
  amount        integer not null check (amount > 0),   -- סכום הקבלה (כולל ניכוי במקור)
  file_path     text,                                   -- PDF/צילום ב-Storage
  created_at    timestamptz not null default now(),
  foreign key (request_id, user_id) references public.payment_requests(id, user_id) on delete restrict,
  unique (user_id, sumit_number),
  unique (request_id)
);

-- ---------- הוצאות ----------
create table if not exists public.expenses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  expense_date  date not null,
  supplier      text not null check (length(btrim(supplier)) > 0),
  category      text not null,
  doc_type      text not null check (doc_type in ('tax_invoice', 'receipt', 'tax_invoice_receipt', 'other')),
  amount        integer not null check (amount > 0),   -- באגורות, כולל מע"מ
  file_path     text,
  note          text not null default '',
  created_at    timestamptz not null default now()
);
create index if not exists expenses_user_date on public.expenses (user_id, expense_date);

-- ---------- אישורי ניכוי במקור (טופס 857) ----------
create table if not exists public.withholding_certs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider_id  uuid not null,
  year         integer not null check (year between 2020 and 2100),
  file_path    text,
  received_at  date not null default current_date,
  foreign key (provider_id, user_id) references public.providers(id, user_id) on delete cascade,
  unique (user_id, provider_id, year)
);

-- =====================================================================
-- מחיר לשיעור בתאריך מסוים (המחיר האחרון שתחילתו עד אותו יום)
-- =====================================================================
create or replace function public.price_at(p_type uuid, p_date date) returns integer
language sql stable as $$
  select amount from public.prices
  where workout_type_id = p_type and valid_from <= p_date
  order by valid_from desc limit 1
$$;

-- =====================================================================
-- סגירת חודש: פעולה אחת שלמה בצד השרת
--   1. בודקת שלכל אימון יש מחיר
--   2. נועלת את החודש
--   3. יוצרת דרישת תשלום לכל ספק (מחליפות מצורפות לידיעה, ללא חיוב)
-- =====================================================================
create or replace function public.close_month(p_month date) returns setof public.payment_requests
language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  m date := date_trunc('month', p_month)::date;
  missing_price integer;
  seq integer;
  terms smallint;
  rec record;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if exists (select 1 from month_closes where user_id = uid and month = m) then
    raise exception 'ALREADY_CLOSED';
  end if;

  select count(*) into missing_price
    from workouts w
   where w.user_id = uid and w.performed_by = 'self'
     and w.workout_date >= m and w.workout_date < (m + interval '1 month')
     and price_at(w.workout_type_id, w.workout_date) is null;
  if missing_price > 0 then
    raise exception 'MISSING_PRICE' using hint = missing_price::text;
  end if;

  insert into month_closes (user_id, month) values (uid, m);
  select coalesce(payment_terms_days, 15) into terms from profiles where user_id = uid;
  terms := coalesce(terms, 15);

  seq := 0;
  for rec in
    select p.id as provider_id, p.name,
      coalesce((
        select jsonb_agg(jsonb_build_object('type', x.type_name, 'count', x.cnt, 'price', x.price, 'sum', x.cnt * x.price)
                         order by x.first_date, x.type_name)
        from (
          select t.name as type_name, price_at(w.workout_type_id, w.workout_date) as price,
                 count(*) as cnt, min(w.workout_date) as first_date
          from workouts w join workout_types t on t.id = w.workout_type_id
          where w.user_id = uid and w.provider_id = p.id and w.performed_by = 'self'
            and w.workout_date >= m and w.workout_date < (m + interval '1 month')
          group by t.name, price_at(w.workout_type_id, w.workout_date)
        ) x), '[]'::jsonb) as lines,
      coalesce((
        select jsonb_agg(jsonb_build_object('date', w.workout_date, 'time', to_char(w.start_time, 'HH24:MI'),
                                            'type', t.name, 'name', w.substitute_name)
                         order by w.workout_date, w.start_time)
        from workouts w join workout_types t on t.id = w.workout_type_id
        where w.user_id = uid and w.provider_id = p.id and w.performed_by = 'substitute'
          and w.workout_date >= m and w.workout_date < (m + interval '1 month')), '[]'::jsonb) as subs
    from providers p
    where p.user_id = uid
      and exists (select 1 from workouts w where w.user_id = uid and w.provider_id = p.id
                  and w.workout_date >= m and w.workout_date < (m + interval '1 month'))
    order by p.name
  loop
    seq := seq + 1;
    return query
      insert into payment_requests (user_id, provider_id, month, number, amount, lines, substitutes, issued_date, due_date)
      values (uid, rec.provider_id, m,
              to_char(m, 'YYYYMM') || '-' || seq::text,
              (select coalesce(sum((l->>'sum')::integer), 0) from jsonb_array_elements(rec.lines) l),
              rec.lines, rec.subs, current_date, current_date + terms)
      returning *;
  end loop;
end $$;

-- פתיחה מחדש של חודש: רק אם עוד לא נרשמו תשלומים או קבלות על הדרישות שלו
create or replace function public.reopen_month(p_month date) returns void
language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  m date := date_trunc('month', p_month)::date;
begin
  if exists (select 1 from payments pa join payment_requests r on r.id = pa.request_id
             where r.user_id = uid and r.month = m)
     or exists (select 1 from receipts rc join payment_requests r on r.id = rc.request_id
                where r.user_id = uid and r.month = m) then
    raise exception 'HAS_PAYMENTS';
  end if;
  delete from payment_requests where user_id = uid and month = m;
  delete from month_closes where user_id = uid and month = m;
end $$;

-- =====================================================================
-- מצב כל דרישת תשלום (תצוגה, כפופה לאבטחה של המשתמשת)
-- =====================================================================
create or replace view public.request_status with (security_invoker = true) as
select r.*,
  coalesce(pa.paid, 0)        as paid,
  coalesce(pa.withheld, 0)    as withheld,
  pa.last_date                as last_payment_date,
  rc.sumit_number             as receipt_number,
  rc.issued_date              as receipt_date,
  case
    when rc.id is not null then 'receipt'
    when coalesce(pa.paid, 0) + coalesce(pa.withheld, 0) >= r.amount and r.amount > 0 then 'paid'
    when coalesce(pa.paid, 0) > 0 then 'partial'
    when r.sent_at is not null then 'sent'
    else 'draft'
  end as status
from public.payment_requests r
left join lateral (
  select sum(amount) as paid, sum(withholding) as withheld, max(received_date) as last_date
  from public.payments p where p.request_id = r.id
) pa on true
left join public.receipts rc on rc.request_id = r.id;

-- =====================================================================
-- אבטחה: כל משתמשת רואה ומשנה רק את הנתונים שלה
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['profiles','providers','workout_types','prices','schedule_slots','workouts',
                           'month_closes','payment_requests','payments','receipts','expenses','withholding_certs','slot_skips']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- סגירה ופתיחה של חודש רק דרך הפונקציות (לא ישירות)
revoke insert, update, delete on public.month_closes from authenticated;
revoke insert, update, delete on public.payment_requests from authenticated;
grant update (sent_at, sent_via) on public.payment_requests to authenticated;
grant select on public.request_status to authenticated;
grant execute on function public.close_month(date) to authenticated;
grant execute on function public.reopen_month(date) to authenticated;
grant execute on function public.price_at(uuid, date) to authenticated;

-- הפונקציות הבאות רצות בהרשאות הכותב, ולכן הן כתובות רק כדי לבדוק נעילה/סכומים – לא לחשוף נתונים
alter function public.close_month(date) security definer;
alter function public.reopen_month(date) security definer;

-- =====================================================================
-- אחסון קבצים (צילומי הוצאות, קבלות, אישורי ניכוי): תיקייה פרטית לכל משתמשת
-- =====================================================================
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
      on conflict (id) do nothing;
    execute 'drop policy if exists docs_select on storage.objects';
    execute 'drop policy if exists docs_insert on storage.objects';
    execute 'drop policy if exists docs_update on storage.objects';
    execute 'drop policy if exists docs_delete on storage.objects';
    execute $p$create policy docs_select on storage.objects for select to authenticated
      using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy docs_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy docs_update on storage.objects for update to authenticated
      using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy docs_delete on storage.objects for delete to authenticated
      using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  end if;
end $$;
