// בדיקות יחידה ללוגיקה. הרצה: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

const providers = [{ id: 'afr', name: 'ספייס אפרידר' }, { id: 'bar', name: 'ספייס ברנע' }];
const types = [
  { id: 'm', provider_id: 'afr', name: 'מכשירים' },
  { id: 's', provider_id: 'afr', name: 'סטודיו' },
  { id: 'bs', provider_id: 'bar', name: 'סטודיו' },
];
const prices = [
  { workout_type_id: 'm', amount: 12000, valid_from: '2026-01-01' },
  { workout_type_id: 's', amount: 14000, valid_from: '2026-01-01' },
  { workout_type_id: 's', amount: 15000, valid_from: '2026-12-15' },
  { workout_type_id: 'bs', amount: 14000, valid_from: '2026-01-01' },
];
let n = 0;
const W = (d, t, prov, type, sub) => ({ id: `w${n++}`, workout_date: d, start_time: `${t}:00`, provider_id: prov, workout_type_id: type, performed_by: sub ? 'substitute' : 'self', substitute_name: sub || null });
const workouts = [
  W('2026-12-03', '08:00', 'afr', 'm'), W('2026-12-03', '09:00', 'afr', 's'), W('2026-12-17', '09:00', 'afr', 's'),
  W('2026-12-24', '09:00', 'afr', 's'), W('2026-12-02', '19:30', 'bar', 'bs'), W('2026-12-10', '18:00', 'afr', 's', 'טלי'),
  W('2026-11-26', '09:00', 'afr', 's'),
];
const schedule = [
  { weekday: 4, start_time: '08:00:00', workout_type_id: 'm' },
  { weekday: 4, start_time: '09:00:00', workout_type_id: 's' },
  { weekday: 3, start_time: '19:30:00', workout_type_id: 'bs' },
];

test('כסף: הצגה ופענוח', () => {
  assert.equal(L.fmt(183000), '1,830 ₪');
  assert.equal(L.fmt(183050), '1,830.50 ₪');
  assert.equal(L.fmt(0), '0 ₪');
  assert.equal(L.parseShekels('1,830.5'), 183050);
  assert.equal(L.parseShekels('₪ 249'), 24900);
  assert.equal(L.parseShekels(''), null);
  assert.equal(L.parseShekels('1.2.3'), null);
  assert.equal(L.parseShekels('0'), null);
});

test('תאריכים', () => {
  assert.equal(L.dayName('2026-12-31'), 'חמישי');
  assert.equal(L.monthOf('2026-12-17'), '2026-12-01');
  assert.equal(L.shiftMonth('2026-12-01', 1), '2027-01-01');
  assert.equal(L.shiftMonth('2026-01-01', -1), '2025-12-01');
  assert.equal(L.shortDate('2026-08-05'), '5.8');
  assert.equal(L.endTime('09:45'), '10:45');
  assert.equal(L.daysBetween('2026-12-10', '2026-12-31'), 21);
});

test('מחירון לפי תאריך', () => {
  assert.equal(L.priceAt(prices, 's', '2026-12-14'), 14000);
  assert.equal(L.priceAt(prices, 's', '2026-12-15'), 15000);
  assert.equal(L.priceAt(prices, 's', '2025-12-31'), null);
});

test('חיוב חודשי: זהה ללוגיקת השרת (מחיר משתנה באמצע החודש, מחליפה ללא חיוב)', () => {
  const b = L.billingPreview({ providers, types, prices, workouts }, '2026-12-01');
  const afr = b.find((x) => x.provider.id === 'afr');
  assert.equal(afr.amount, 56000);
  assert.deepEqual(afr.lines, [
    { type: 'מכשירים', count: 1, price: 12000, sum: 12000 },
    { type: 'סטודיו', count: 1, price: 14000, sum: 14000 },
    { type: 'סטודיו', count: 2, price: 15000, sum: 30000 },
  ]);
  assert.equal(afr.substitutes.length, 1);
  assert.equal(afr.substitutes[0].name, 'טלי');
  assert.equal(b.find((x) => x.provider.id === 'bar').amount, 14000);
  assert.equal(b.length, 2);
});

test('התנגשויות', () => {
  assert.ok(L.findConflict(workouts, { workout_date: '2026-12-03', start_time: '08:30' }));
  assert.equal(L.findConflict(workouts, { workout_date: '2026-12-03', start_time: '10:00' }), null);
  const w = workouts[0];
  assert.equal(L.findConflict(workouts, { id: w.id, workout_date: w.workout_date, start_time: '07:30' }), null);
});

test('בדיקה מול הלוח: ספק אחר באותה שעה / ספק שלא בלוח של היום', () => {
  const mis = L.scheduleCheck(schedule, types, { workout_date: '2026-12-31', start_time: '09:00', workout_type_id: 'bs' });
  assert.equal(mis.kind, 'mismatch');
  assert.equal(mis.slot.workout_type_id, 's');
  const nid = L.scheduleCheck(schedule, types, { workout_date: '2026-12-31', start_time: '18:00', workout_type_id: 'bs' });
  assert.equal(nid.kind, 'notInDay');
  assert.deepEqual(nid.providerIds, ['afr']);
  assert.equal(L.scheduleCheck(schedule, types, { workout_date: '2026-12-31', start_time: '09:00', workout_type_id: 's' }), null);
  assert.equal(L.scheduleCheck(schedule, types, { workout_date: '2026-12-31', start_time: '18:00', workout_type_id: 'm' }), null);
  assert.equal(L.scheduleCheck(schedule, types, { workout_date: '2026-12-26', start_time: '10:00', workout_type_id: 'bs' }), null); // שבת – אין לוח
});

test('שיעורים חסרים מהלוח', () => {
  const miss = L.missingSlots(schedule, workouts, [{ skip_date: '2026-12-09', start_time: '19:30:00' }], '2026-12-01', '2026-12-31');
  const keys = miss.map((m) => `${m.date} ${m.start_time}`);
  assert.ok(keys.includes('2026-12-10 08:00'));
  assert.ok(keys.includes('2026-12-31 09:00'));
  assert.ok(!keys.includes('2026-12-03 08:00'));   // נרשם
  assert.ok(!keys.includes('2026-12-09 19:30'));   // סומן כבוטל
  assert.ok(keys.includes('2026-12-10 09:00')); // ב-10.12 רק 18:00 של מחליפה נרשם
  const upToMid = L.missingSlots(schedule, workouts, [], '2026-12-01', '2026-12-05');
  assert.ok(upToMid.every((m) => m.date <= '2026-12-05'));
});

test('ניכוי במקור: זיהוי לפי אחוז', () => {
  assert.deepEqual(L.withholdingGuess(154000, 146300), { rate: 5, gap: 7700 });
  assert.equal(L.withholdingGuess(154000, 154000), null);
  assert.equal(L.withholdingGuess(154000, 140000).rate, null);
});

test('הודעת דרישת תשלום', () => {
  const req = { month: '2026-12-01', number: '202612-1', amount: 56000, due_date: '2027-01-15',
    lines: [{ type: 'מכשירים', count: 1, price: 12000, sum: 12000 }, { type: 'סטודיו', count: 3, price: 14000, sum: 42000 }],
    substitutes: [{ date: '2026-12-10', time: '18:00', type: 'סטודיו', name: 'טלי' }] };
  const t = L.requestText(req, providers[0], { full_name: 'מרינה כהן', bank_details: 'לאומי 800 12345' });
  assert.ok(t.startsWith('*דרישת תשלום – דצמבר 2026*'));
  assert.ok(t.includes('מכשירים: שיעור אחד × 120 ₪ = 120 ₪'));
  assert.ok(t.includes('*סה"כ לתשלום: 560 ₪*'));
  assert.ok(t.includes('◦ 10.12 טלי – סטודיו'));
  assert.ok(t.includes('להעברה: לאומי 800 12345'));
  assert.ok(t.includes('קבלה חתומה תישלח אוטומטית'));
});

test('פירוט שיעורים בפורמט שאושר', () => {
  const t = L.lessonsDetailText({ providers, types, workouts }, '2026-12-01', [{ providerId: 'afr', typeIds: ['m', 's'] }]);
  assert.ok(t.startsWith('*פירוט שיעורים – דצמבר 26*'));
  assert.ok(t.includes('🏢 *ספייס אפרידר*'));
  assert.ok(t.includes('• 3.12 שיעור אחד'));
  assert.ok(t.includes('*סה"כ סטודיו: 3 שיעורים*'));
  assert.ok(t.includes('◦ 10.12 טלי – שיעור אחד'));
  assert.ok(t.includes('• שיעורים שלי: *4*'));
});

test('רווח והפסד ודוח שנתי', () => {
  const data = {
    receipts: [{ issued_date: '2026-03-10', amount: 500000 }, { issued_date: '2026-12-28', amount: 154000 }, { issued_date: '2025-12-30', amount: 99900 }],
    expenses: [{ expense_date: '2026-02-01', amount: 24900, category: 'ציוד ואביזרים' }, { expense_date: '2026-05-01', amount: 30000, category: 'נסיעות ודלק' }],
    payments: [{ request_id: 'r1', received_date: '2026-12-28', amount: 146300, withholding: 7700 }],
    requests: [{ id: 'r1', provider_id: 'bar', status: 'receipt' }, { id: 'r2', provider_id: 'afr', status: 'paid' }],
    certs: [],
  };
  const pl = L.profitAndLoss(data, 2026);
  assert.equal(pl.income, 654000);
  assert.equal(pl.expenses, 54900);
  assert.equal(pl.profit, 599100);
  assert.equal(pl.months[11].income, 154000);
  assert.equal(pl.categories[0].name, 'נסיעות ודלק');
  const a = L.annualSummary(data, 2026);
  assert.equal(a.microDeduction, 196200);
  assert.equal(a.microTaxable, 457800);
  assert.equal(a.microBetterBy, 196200 - 54900);
  assert.equal(a.withholdingTotal, 7700);
  assert.equal(a.withholding[0].certReceived, false);
  assert.equal(a.ceiling.amount, 12283300);
  assert.equal(a.paidWithoutReceipt, 1);
  assert.equal(L.ceilingFor(2027).known, false);
});

test('תזכורת', () => {
  assert.equal(L.reminderTitle('מרינה כהן'), 'היי מרינה, הכנסת את כל האימונים של היום?');
  assert.equal(L.todayLoggedText(workouts, '2026-12-03'), 'נרשמו היום 2 אימונים (08:00, 09:00)');
});

test('הודעות שגיאה מהשרת בעברית', () => {
  assert.ok(L.errorText({ message: 'MONTH_LOCKED' }).includes('נסגר'));
  assert.ok(L.errorText({ code: '23P01' }).includes('חופף'));
  assert.ok(L.errorText({ message: 'OVERPAID' }).includes('גבוה'));
});
