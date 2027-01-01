-- בדיקות מסד הנתונים. כל בדיקה שנכשלת עוצרת עם שגיאה.
\set ON_ERROR_STOP 1
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', false);

insert into profiles (full_name, business_id) values ('מרינה', '123456789');
insert into providers (id, name) values ('a0000000-0000-0000-0000-000000000001', 'ספייס אפרידר'), ('a0000000-0000-0000-0000-000000000002', 'ספייס ברנע');
insert into workout_types (id, provider_id, name) values
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'מכשירים'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'סטודיו'),
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 'סטודיו');
insert into prices (workout_type_id, amount, valid_from) values
  ('b0000000-0000-0000-0000-000000000001', 12000, '2026-01-01'),
  ('b0000000-0000-0000-0000-000000000002', 14000, '2026-01-01'),
  ('b0000000-0000-0000-0000-000000000002', 15000, '2026-12-15'),   -- העלאת מחיר באמצע החודש
  ('b0000000-0000-0000-0000-000000000003', 14000, '2026-01-01');

insert into workouts (workout_date, start_time, provider_id, workout_type_id) values
  ('2026-12-03', '08:00', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001'),
  ('2026-12-03', '09:00', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('2026-12-17', '09:00', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('2026-12-24', '09:00', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('2026-12-02', '19:30', 'a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003');
insert into workouts (workout_date, start_time, provider_id, workout_type_id, performed_by, substitute_name) values
  ('2026-12-10', '18:00', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'substitute', 'טלי');

-- 1. חפיפה נחסמת (08:30 חופף ל-08:00)
do $$ begin
  insert into workouts (workout_date, start_time, provider_id, workout_type_id) values ('2026-12-03', '08:30', 'a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003');
  raise exception 'TEST FAILED: overlap allowed';
exception when exclusion_violation then raise notice 'PASS overlap blocked'; end $$;

-- 2. סוג אימון של ספק אחר נחסם
do $$ begin
  insert into workouts (workout_date, start_time, provider_id, workout_type_id) values ('2026-12-05', '10:00', 'a0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001');
  raise exception 'TEST FAILED: foreign type allowed';
exception when foreign_key_violation then raise notice 'PASS foreign type blocked'; end $$;

-- 3. מחליפה בלי שם נחסמת
do $$ begin
  insert into workouts (workout_date, start_time, provider_id, workout_type_id, performed_by) values ('2026-12-06', '10:00', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'substitute');
  raise exception 'TEST FAILED: substitute without name';
exception when check_violation then raise notice 'PASS substitute needs name'; end $$;

-- 4. אי אפשר ליצור דרישת תשלום ישירות
do $$ begin
  insert into payment_requests (provider_id, month, number, amount, due_date) values ('a0000000-0000-0000-0000-000000000001', '2026-12-01', 'X', 1, '2027-01-01');
  raise exception 'TEST FAILED: direct request insert';
exception when insufficient_privilege then raise notice 'PASS no direct request insert'; end $$;

-- 5. סגירת חודש: סכומים נכונים, מחיר לפי תאריך, מחליפה ללא חיוב
select * into temp closed from close_month('2026-12-10');
do $$ declare a record; b record; begin
  select * into a from closed where provider_id = 'a0000000-0000-0000-0000-000000000001';
  select * into b from closed where provider_id = 'a0000000-0000-0000-0000-000000000002';
  -- אפרידר: מכשירים 1×120 + סטודיו 1×140 (3.12) + סטודיו 2×150 (17,24) = 120+140+300 = 560 ₪
  if a.amount <> 56000 then raise exception 'TEST FAILED: afr amount %', a.amount; end if;
  if jsonb_array_length(a.lines) <> 3 then raise exception 'TEST FAILED: afr lines %', a.lines; end if;
  if jsonb_array_length(a.substitutes) <> 1 or a.substitutes->0->>'name' <> 'טלי' then raise exception 'TEST FAILED: subs %', a.substitutes; end if;
  if b.amount <> 14000 then raise exception 'TEST FAILED: bar amount %', b.amount; end if;
  if a.number not like '202612-_' then raise exception 'TEST FAILED: number %', a.number; end if;
  raise notice 'PASS close_month amounts % / %', a.amount, b.amount;
end $$;

-- 6. חודש סגור: אי אפשר להוסיף, לשנות או למחוק אימון
do $$ begin
  insert into workouts (workout_date, start_time, provider_id, workout_type_id) values ('2026-12-28', '10:00', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001');
  raise exception 'TEST FAILED: insert into locked month';
exception when raise_exception then
  if sqlerrm <> 'MONTH_LOCKED' then raise; end if; raise notice 'PASS locked insert'; end $$;
do $$ begin
  delete from workouts where workout_date = '2026-12-03' and start_time = '08:00';
  raise exception 'TEST FAILED: delete in locked month';
exception when raise_exception then
  if sqlerrm <> 'MONTH_LOCKED' then raise; end if; raise notice 'PASS locked delete'; end $$;
do $$ begin
  update workouts set workout_date = '2027-01-05' where workout_date = '2026-12-03' and start_time = '08:00';
  raise exception 'TEST FAILED: move out of locked month';
exception when raise_exception then
  if sqlerrm <> 'MONTH_LOCKED' then raise; end if; raise notice 'PASS locked move'; end $$;

-- 7. סגירה כפולה נחסמת
do $$ begin perform close_month('2026-12-01'); raise exception 'TEST FAILED: double close';
exception when raise_exception then if sqlerrm <> 'ALREADY_CLOSED' then raise; end if; raise notice 'PASS double close blocked'; end $$;

-- 8. תשלום חלקי + ניכוי במקור, ותשלום עודף נחסם
insert into payments (request_id, received_date, amount, withholding)
  select id, '2026-12-28', 53200, 2800 from payment_requests where provider_id = 'a0000000-0000-0000-0000-000000000001';
do $$ declare s text; begin
  select status into s from request_status where provider_id = 'a0000000-0000-0000-0000-000000000001';
  if s <> 'paid' then raise exception 'TEST FAILED: status %', s; end if; raise notice 'PASS paid status with withholding';
end $$;
do $$ begin
  insert into payments (request_id, received_date, amount) select id, '2026-12-29', 100 from payment_requests where provider_id = 'a0000000-0000-0000-0000-000000000001';
  raise exception 'TEST FAILED: overpay';
exception when raise_exception then if sqlerrm <> 'OVERPAID' then raise; end if; raise notice 'PASS overpay blocked'; end $$;

-- 9. קבלה מ-SUMIT, ומספר קבלה כפול נחסם
insert into receipts (request_id, sumit_number, issued_date, amount)
  select id, '1043', '2026-12-28', 56000 from payment_requests where provider_id = 'a0000000-0000-0000-0000-000000000001';
do $$ begin
  insert into receipts (request_id, sumit_number, issued_date, amount)
    select id, '1043', '2026-12-29', 14000 from payment_requests where provider_id = 'a0000000-0000-0000-0000-000000000002';
  raise exception 'TEST FAILED: duplicate receipt number';
exception when unique_violation then raise notice 'PASS duplicate receipt number blocked'; end $$;

-- 10. פתיחה מחדש נחסמת כשיש תשלומים
do $$ begin perform reopen_month('2026-12-01'); raise exception 'TEST FAILED: reopen with payments';
exception when raise_exception then if sqlerrm <> 'HAS_PAYMENTS' then raise; end if; raise notice 'PASS reopen blocked'; end $$;

-- 11. סימון שליחה מותר, שינוי סכום אסור
update payment_requests set sent_at = now(), sent_via = 'whatsapp' where provider_id = 'a0000000-0000-0000-0000-000000000002';
do $$ begin
  update payment_requests set amount = 1 where provider_id = 'a0000000-0000-0000-0000-000000000002';
  raise exception 'TEST FAILED: amount changed';
exception when insufficient_privilege then raise notice 'PASS amount locked'; end $$;

-- 12. משתמשת אחרת לא רואה כלום ולא יכולה לגעת
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', false);
do $$ declare n int; begin
  select (select count(*) from workouts) + (select count(*) from providers) + (select count(*) from payment_requests) + (select count(*) from request_status) into n;
  if n <> 0 then raise exception 'TEST FAILED: other user sees % rows', n; end if; raise notice 'PASS isolation';
end $$;
do $$ begin
  insert into workouts (user_id, workout_date, start_time, provider_id, workout_type_id) values ('11111111-1111-1111-1111-111111111111', '2027-01-04', '10:00', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001');
  raise exception 'TEST FAILED: wrote into other user';
exception when insufficient_privilege then raise notice 'PASS cannot write other user'; end $$;

-- 13. ללא התחברות: אין גישה
reset role; set role anon;
do $$ begin perform count(*) from workouts; raise exception 'TEST FAILED: anon read';
exception when insufficient_privilege then raise notice 'PASS anon blocked'; end $$;
