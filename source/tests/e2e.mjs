// בדיקת קצה-לקצה: האפליקציה הבנויה מול Postgres + PostgREST אמיתיים (דרך mock-supabase).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';

const BASE = 'http://127.0.0.1:8787';
const APP = process.env.APP_URL || BASE;   // מאיפה נטענת האפליקציה
const API = process.env.API_URL || BASE;   // השרת (mock של Supabase, או שרת ה-NAS)
import { readFileSync } from 'node:fs';
const CODES = process.env.CODES_FILE;      // עם שרת ה-NAS: הקוד נלקח ממייל הבדיקה
async function codeFor(email, since) {
  if (!CODES) return '123456';
  for (let i = 0; i < 40; i++) {
    try { const c = JSON.parse(readFileSync(CODES, 'utf8'))[email]; if (c && c.at >= since) return c.code; } catch { /* עוד לא */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('no code for ' + email);
}
const SHOTS = process.env.SHOTS || '/tmp/shots';
mkdirSync(SHOTS, { recursive: true });
let n = 0; let failed = 0;
const ok = (cond, name) => { n++; if (cond) console.log(`PASS ${n} ${name}`); else { failed++; console.log(`FAIL ${n} ${name}`); } };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL', timezoneId: 'Asia/Jerusalem', deviceScaleFactor: 2 });
await ctx.addInitScript((API_URL) => {
  window.TL_CONFIG = { url: API_URL, key: 'test-anon-key' };
  window.__wa = []; window.__files = []; window.__opened = [];
  window.__testWA = (u) => window.__wa.push(decodeURIComponent(u.split('text=')[1]));
  window.__testOpen = (u) => window.__opened.push(u);
  window.__testFile = async (name, blob) => { const b = new Uint8Array(await blob.arrayBuffer()); window.__files.push({ name, size: b.length, head: String.fromCharCode(...b.slice(0, 4)) }); };
}, API);
const page = await ctx.newPage();
await page.clock.setFixedTime(new Date('2026-12-31T10:00:00+02:00')); // התרחיש בנוי על יום חמישי 31.12.2026
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); }); // שגיאות רשת מכוונות בבדיקות השרת
const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const click = (sel) => page.locator(sel).first().click();
const tap = async (text) => { const inSheet = await page.locator('#sheet .sheet').count(); return (inSheet ? page.locator('#sheet') : page).getByRole('button', { name: text, exact: false }).first().click(); };
const wait = (ms = 350) => page.waitForTimeout(ms);
const toast = () => page.locator('#toast').textContent();
const app = (fn) => page.evaluate(fn);
const rest = (path, method = 'GET', body) => page.evaluate(async ([path, method, body]) => {
  const s = JSON.parse(localStorage.getItem('tl2.session'));
  const r = await fetch(`${window.TL_CONFIG.url}/rest/v1/${path}`, { method, headers: { Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => null) };
}, [path, method, body]);

// ---- התחברות ----
await page.goto(APP);
await wait();
ok(await page.getByText('שליחת קוד כניסה').isVisible(), 'מסך כניסה');
const t0 = Date.now();
await page.fill('#email', 'Marina@Example.com');
await tap('שליחת קוד כניסה'); await wait();
const code1 = await codeFor('marina@example.com', t0);
await page.fill('#otp', '000000'); await tap('כניסה'); await wait();
ok((await toast()).includes('שגוי'), 'קוד שגוי נדחה');
await page.fill('#otp', code1); await tap('כניסה'); await wait(900);
ok(await page.getByText('ברוכה הבאה').isVisible(), 'מסך היכרות אחרי כניסה ראשונה');
await shot('01-onboarding');

// ---- פרופיל ----
await page.fill('#pf_name', 'מרינה כהן');
await page.fill('#pf_bid', '012345678');
await page.fill('#pf_phone', '050-1234567');
await page.fill('#pf_bank', 'לאומי 10, סניף 800, חשבון 12345');
await tap('לא יודעת');
ok(await page.inputValue('#pf_name') === 'מרינה כהן', 'בחירה בעסק זעיר לא מוחקת את מה שהוקלד');
await tap('המשך'); await wait(800);
ok(await page.getByText('ספקים ומחירון').isVisible(), 'אחרי היכרות – מסך ספקים');

// ---- ספקים, סוגים, מחירים ----
async function addProvider(name, type, price) {
  await tap('הוספת ספק'); await wait();
  await page.fill('#np_name', name); await page.fill('#np_type', type); await page.fill('#np_price', price);
  await page.fill('#np_from', '2026-01-01');
  await tap('הוספה'); await wait(700);
}
await addProvider('ספייס אפרידר', 'סטודיו', '140');
await addProvider('ספייס ברנע', 'סטודיו', '140');
ok(await page.getByText('ספייס ברנע').isVisible(), 'ספקים נוספו');
await page.getByText('ספייס אפרידר').first().click(); await wait();
await tap('הוספת סוג'); await wait();
await page.fill('#nt_name', 'מכשירים'); await page.fill('#nt_price', '120'); await page.fill('#nt_from', '2026-01-01');
await tap('הוספה'); await wait(700);
// שינוי מחיר סטודיו מ-15.12
await page.locator('.card', { hasText: 'סטודיו' }).getByRole('button', { name: 'שינוי מחיר' }).click(); await wait();
await page.fill('#pr_amount', '150'); await page.fill('#pr_from', '2026-12-15');
await tap('שמירה'); await wait(700);
ok(await page.getByText('יחול מ-').count() === 0 && await page.getByText('150 ₪').isVisible(), 'מחיר חדש נשמר');
await page.fill('#pv_phone', '052-7654321'); await page.fill('#pv_email', 'office@afridar.co.il');
await page.getByRole('button', { name: 'שמירה', exact: true }).first().click(); await wait(600);
await shot('02-provider');
await click('[data-a="back"]'); await wait();
await click('[data-a="back"]'); await wait();

// ---- לוח קבוע: חמישי 09:00 סטודיו אפרידר ----
await app(() => window.__app.go('schedule')); await wait();
await tap('הוספת שיעור קבוע'); await wait();
await click('#sl_days [data-v="4"]');
await page.fill('#sl_time', '09:00');
const studioId = await app(() => window.__app.D.types.find((t) => t.name === 'סטודיו' && window.__app.D.providers.find((p) => p.id === t.provider_id).name === 'ספייס אפרידר').id);
await page.selectOption('#sl_type', studioId);
await tap('הוספה'); await wait(700);
ok(await page.getByText('יום חמישי').isVisible(), 'שיעור קבוע נוסף');
await shot('03-schedule');

// ---- נתוני דצמבר (חלק דרך השרת, כדי לחסוך זמן) ----
const ids = await app(() => { const D = window.__app.D; const p = (n) => D.providers.find((x) => x.name === n); const t = (pn, tn) => D.types.find((x) => x.provider_id === p(pn).id && x.name === tn); return { afr: p('ספייס אפרידר').id, bar: p('ספייס ברנע').id, afrS: t('ספייס אפרידר', 'סטודיו').id, afrM: t('ספייס אפרידר', 'מכשירים').id, barS: t('ספייס ברנע', 'סטודיו').id }; });
const seed = [
  ['2026-12-03', '09:00', ids.afr, ids.afrS], ['2026-12-10', '09:00', ids.afr, ids.afrS], ['2026-12-17', '09:00', ids.afr, ids.afrS],
  ['2026-12-10', '08:00', ids.afr, ids.afrM], ['2026-12-02', '19:30', ids.bar, ids.barS], ['2026-12-09', '19:30', ids.bar, ids.barS],
].map(([workout_date, start_time, provider_id, workout_type_id]) => ({ workout_date, start_time, provider_id, workout_type_id, performed_by: 'self', substitute_name: null }));
seed.push({ workout_date: '2026-12-16', start_time: '19:30', provider_id: ids.bar, workout_type_id: ids.barS, performed_by: 'substitute', substitute_name: 'דריה' });
const sr = await rest('workouts', 'POST', seed);
ok(sr.status === 201, `זריעת אימונים ${sr.status === 201 ? '' : JSON.stringify(sr.data)}`);
await app(() => window.__app.tab('home')); await page.reload(); await wait(900);

// ---- הוספת אימון: הקשה מהלוח + בדיקת "התכוונת ל..." ----
await click('[data-a="plusMenu"]'); await wait();
await page.getByText('אימון חדש').click(); await wait();
ok(await page.getByText('מהלוח הקבוע · יום חמישי').isVisible(), 'הלוח הקבוע מוצג להיום');
await shot('04-add');
// בוחרים 09:00 אבל סוג מכשירים
await click('[data-a="wTime"][data-v="09:00"]'); await wait(200);
await page.locator('[data-a="wType"]', { hasText: 'מכשירים' }).click(); await wait(200);
await page.getByRole('button', { name: 'שמירה', exact: true }).click(); await wait();
ok(await page.getByText('התכוונת ל').isVisible(), 'בדיקת אי-התאמה ללוח');
await shot('05-mismatch');
await page.getByRole('button', { name: /כן, לתקן/ }).click(); await wait(900);
const w31 = await rest('workouts?workout_date=eq.2026-12-31');
ok(w31.data.length === 1 && w31.data[0].workout_type_id === ids.afrS, 'נשמר כסטודיו לפי הלוח');
// חפיפה
await click('[data-a="plusMenu"]'); await wait(); await page.getByText('אימון חדש').click(); await wait();
await page.fill('input[data-w="start_time"]', '09:30'); await page.locator('input[data-w="start_time"]').dispatchEvent('change'); await wait();
ok(await page.getByText('כבר רשום אימון').isVisible(), 'חפיפה מזוהה לפני שמירה');
await click('[data-a="back"]'); await wait();

// ---- סגירת דצמבר ----
await app(() => window.__app.go('close', { month: '2026-12-01' })); await wait();
ok(await page.getByText('שיעור אחד מהלוח לא נרשמו').isVisible(), 'שיעור חסר מהלוח (24.12) מזוהה');
ok(await page.getByRole('button', { name: 'סגירת החודש והפקת דרישות' }).isDisabled(), 'אי אפשר לסגור לפני טיפול בחסר');
await shot('06-close-missing');
await page.getByRole('button', { name: 'התקיים' }).click(); await wait(900);
ok(await page.getByText('כל השיעורים מהלוח נרשמו').isVisible(), 'השיעור החסר נוסף');
// אפרידר: סטודיו 3,10 ×140, 17,24,31 ×150, מכשירים 10 ×120 = 280+450+120 = 850; ברנע: 2×140 = 280
ok(await page.getByText('1,130 ₪').isVisible(), 'סה״כ לגבייה 1,130 ₪');
await shot('07-close-preview');
await page.getByRole('button', { name: 'סגירת החודש והפקת דרישות' }).click(); await wait();
await page.getByRole('button', { name: 'אישור' }).click(); await wait(1200);
ok(await page.getByText('דרישות תשלום · דצמבר 2026').isVisible(), 'אחרי סגירה – מסך דרישות');
const reqs = (await rest('request_status?order=number')).data;
ok(reqs.length === 2 && reqs.map((r) => r.amount).sort().join() === '28000,85000', 'דרישות בשרת: 850 + 280');
await shot('08-requests');

// וואטסאפ
await page.locator('.card', { hasText: 'ספייס אפרידר' }).getByRole('button', { name: 'וואטסאפ' }).click(); await wait();
ok(await page.locator('#waText').inputValue().then((t) => t.includes('850 ₪') && t.includes('סטודיו: 3 שיעורים × 150 ₪')), 'טקסט הדרישה כולל שורות לפי מחיר');
await shot('09-wa-preview');
await tap('פתיחה בוואטסאפ'); await wait(900);
const wa = await app(() => window.__wa.at(-1));
ok(wa.includes('דרישת תשלום') && wa.includes('לאומי'), 'נפתח וואטסאפ עם פרטי בנק');
ok((await rest(`request_status?id=eq.${reqs.find((r) => r.amount === 85000).id}`)).data[0].status === 'sent', 'הדרישה סומנה כנשלחה');
// פירוט שיעורים של ברנע (עם מחליפה)
await page.locator('.card', { hasText: 'ספייס ברנע' }).getByRole('button', { name: 'פירוט שיעורים' }).click(); await wait();
ok(await page.locator('#waText').inputValue().then((t) => t.includes('דריה') && t.includes('שיעורי מחליפות: *1*')), 'פירוט כולל מחליפה לידיעה');
await click('.sheetback'); await page.mouse.click(10, 10); await wait();
// PDF
await page.locator('.card', { hasText: 'ספייס ברנע' }).getByRole('button', { name: 'PDF' }).click(); await wait(2500);
const pdf = await app(() => window.__files.at(-1));
ok(pdf && pdf.head === '%PDF' && pdf.size > 20000, `PDF נוצר (${pdf?.size} בתים)`);

// ---- נעילת חודש ----
await app(() => window.__app.tab('list')); await wait();
await click('[data-a="listMonth"][data-v="-1"]'); await click('[data-a="listMonth"][data-v="1"]'); await wait();
await page.locator('[data-a="editWorkout"]').first().click(); await wait();
ok(await page.getByText('החודש הזה כבר נסגר').isVisible(), 'חודש סגור – אזהרה בעריכה');
ok(await page.getByRole('button', { name: 'שמירת שינויים' }).isDisabled(), 'חודש סגור – שמירה חסומה');
const lockTry = await rest('workouts', 'POST', { workout_date: '2026-12-29', start_time: '12:00', provider_id: ids.bar, workout_type_id: ids.barS });
ok(lockTry.status >= 400 && JSON.stringify(lockTry.data).includes('MONTH_LOCKED'), 'השרת חוסם הוספה לחודש סגור');

// ---- תשלום עם ניכוי במקור ----
const afrReq = reqs.find((r) => r.amount === 85000);
await app(() => window.__app.tab('pay')); await wait();
await shot('10-pay');
await page.locator('[data-a="go"]', { hasText: 'ספייס אפרידר' }).click(); await wait();
await tap('רישום תשלום'); await wait();
await page.fill('#pay_amount', '807.50'); await page.locator('#pay_amount').dispatchEvent('input'); await wait();
ok(await page.getByText('בדיוק 5%').isVisible(), 'זיהוי ניכוי במקור 5%');
await shot('11-pay-sheet');
await click('[data-a="whFill"]');
ok(await page.inputValue('#pay_wh') === '42.5', 'הניכוי מולא אוטומטית');
await click('[data-a="payMethod"][data-v="bit"]');
await tap('שמירה'); await wait(1200);
const st = (await rest(`request_status?id=eq.${afrReq.id}`)).data[0];
ok(st.status === 'paid' && st.paid === 80750 && st.withheld === 4250, 'התשלום והניכוי נשמרו – סטטוס שולם');
// תשלום יתר בשרת
const over = await rest('payments', 'POST', { request_id: afrReq.id, received_date: '2026-12-31', amount: 100, method: 'cash' });
ok(over.status >= 400 && JSON.stringify(over.data).includes('OVERPAID'), 'השרת חוסם תשלום יתר');

// ---- קבלה ----
await tap('הפקת קבלה'); await wait();
const draft = await page.locator('.copybox').textContent();
ok(draft.includes('ביט') && draft.includes('ניכוי מס במקור: 42.50 ₪') && draft.includes('850 ₪'), 'טיוטת קבלה ל-SUMIT');
await shot('12-receipt');
await tap('העתקה'); await wait();
await page.fill('#rc_no', '1043');
await page.setInputFiles('#rc_file', { name: 'receipt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test receipt') });
await tap('שמירת הקבלה'); await wait(1500);
ok(await page.getByText('הקבלה נשמרה').isVisible(), 'הקבלה נשמרה');
await shot('13-receipt-saved');
await tap('שיתוף קובץ הקבלה'); await wait(800);
ok(await app(() => window.__files.at(-1).name) === 'קבלה 1043.pdf', 'שיתוף קובץ הקבלה');
await page.mouse.click(10, 10); await wait();
ok((await rest(`request_status?id=eq.${afrReq.id}`)).data[0].status === 'receipt', 'סטטוס קבלה ✓');
const dup = await rest('receipts', 'POST', { request_id: reqs.find((r) => r.amount === 28000).id, sumit_number: '1043', issued_date: '2026-12-31', amount: 28000 });
ok(dup.status === 409, 'מספר קבלה כפול נחסם');
await page.locator('[data-a="openFile"]').first().click(); await wait(500);
const opened = await app(() => window.__opened.at(-1));
const fileRes = await page.evaluate(async (u) => (await fetch(u)).text(), opened);
ok(fileRes.startsWith('%PDF'), 'קובץ הקבלה נפתח מהאחסון');

// ---- הוצאה עם צילום ----
await app(() => window.__app.tab('home')); await wait();
await click('[data-a="plusMenu"]'); await wait(); await page.getByText('צילום הוצאה').click(); await wait();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
await page.setInputFiles('#exp_file', { name: 'inv.png', mimeType: 'image/png', buffer: png }); await page.waitForSelector('label.card img'); await wait(300);
await page.fill('#exp_amount', '249.90'); await page.fill('#exp_supplier', 'דקטלון');
await page.locator('[data-a="expCat"]', { hasText: 'ציוד ואביזרים' }).click(); await wait();
ok(await page.inputValue('#exp_amount') === '249.90', 'בחירת קטגוריה שומרת את מה שהוקלד');
await shot('14-expense');
await tap('שמירה'); await wait(1500);
const ex = (await rest('expenses')).data;
ok(ex.length === 1 && ex[0].amount === 24990 && ex[0].file_path?.startsWith(`${ex[0].user_id}/`), 'הוצאה נשמרה עם צילום בתיקייה של המשתמשת');

// ---- דוחות ----
await app(() => window.__app.tab('pnl')); await wait();
ok(await page.getByText('600.10 ₪').isVisible(), 'רווח 850 − 249.90 = 600.10');
await shot('15-pnl');
await tap('הדוח השנתי'); await wait();
ok(await page.getByText('נוכה 42.50 ₪').isVisible(), 'ניכוי במקור לפי ספק');
await shot('16-annual');
await page.getByRole('button', { name: 'בקשה' }).first().click(); await wait();
ok(await page.locator('#waText').inputValue().then((t) => t.includes('857')), 'בקשת טופס 857');
await page.mouse.click(10, 10); await wait();
await tap('קובץ Excel'); await wait(800);
const x = await app(() => window.__files.at(-1));
ok(x.name.endsWith('.xlsx') && x.head.startsWith('PK'), 'קובץ Excel לרואה החשבון');

// ---- פתיחה מחדש חסומה כשיש תשלומים ----
await app(() => window.__app.go('close', { month: '2026-12-01' })); await wait();
ok(await page.getByText('אי אפשר לפתוח את החודש מחדש').isVisible(), 'פתיחה מחדש חסומה אחרי תשלום');

// ---- עבודה בלי אינטרנט ----
await app(() => window.__app.tab('home')); await wait();
await ctx.setOffline(true); await wait();
await click('[data-a="plusMenu"]'); await wait(); await page.getByText('אימון חדש').click(); await wait();
await page.fill('input[data-w="workout_date"]', '2027-01-03'); await page.locator('input[data-w="workout_date"]').dispatchEvent('change'); await wait();
await page.locator('[data-a="wProv"]', { hasText: 'ספייס ברנע' }).click(); await wait();
await click('[data-a="wTime"][data-v="19:00"]'); await wait();
await page.getByRole('button', { name: 'שמירה', exact: true }).click(); await wait();
if (await page.getByText('רגע, לבדוק').isVisible()) { await tap('כן, לשמור'); await wait(); }
ok((await toast()).includes('יישלח כשיהיה אינטרנט'), 'נשמר במכשיר בלי רשת');
ok(await page.getByText('אימון אחד ממתין').isVisible(), 'באנר ממתינים בבית');
await shot('17-offline');
await ctx.setOffline(false); await wait(2000);
const jan = await rest('workouts?workout_date=eq.2027-01-03');
ok(jan.data.length === 1, 'האימון נשלח לשרת כשהרשת חזרה');
ok(!(await page.getByText('ממתין לשליחה').isVisible()), 'הבאנר נעלם');

// ---- בית ----
await page.reload(); await wait(1200);
ok(await page.getByText('שלום מרינה').isVisible(), 'מסך בית אחרי רענון (התחברות נשמרה)');
ok(await page.getByText('ספייס ברנע לא שילם').count() === 0, 'אין תזכורת לדרישה שעוד לא עבר מועדה');
await shot('18-home');

// ---- רענון התחברות שפג תוקפה (13 בקשות במקביל) ----
await app(() => { const s = JSON.parse(localStorage.getItem('tl2.session')); s.expires_at = 0; localStorage.setItem('tl2.session', JSON.stringify(s)); });
await page.reload(); await wait(1500);
ok(await page.getByText('שלום מרינה').isVisible(), 'רענון התחברות אוטומטי בלי ניתוק');

// ---- בידוד בין משתמשות ----
const t1 = Date.now();
await fetch(`${API}/auth/v1/otp`, { method: 'POST', body: JSON.stringify({ email: 'other@example.com' }) });
const code2 = await codeFor('other@example.com', t1);
const marinaId = await app(() => JSON.parse(localStorage.getItem('tl2.session')).user.id);
const other = await page.evaluate(async ([API, code, marinaId]) => {
  const s = await (await fetch(`${API}/auth/v1/verify`, { method: 'POST', body: JSON.stringify({ email: 'other@example.com', token: code }) })).json();
  const r = await fetch(`${API}/rest/v1/workouts`, { headers: { Authorization: `Bearer ${s.access_token}` } });
  const f = await fetch(`${API}/storage/v1/object/documents/${marinaId}/x.jpg`, { method: 'POST', headers: { Authorization: `Bearer ${s.access_token}` }, body: 'x' });
  return { rows: (await r.json()).length, upload: f.status };
}, [API, code2, marinaId]);
ok(other.rows === 0 && other.upload === 403, 'משתמשת אחרת לא רואה נתונים ולא כותבת לתיקייה');

// ---- יציאה ----
await app(() => window.__app.go('settings')); await wait();
await page.getByText('גיבוי כל הנתונים').click(); await wait(1000);
const bk = await app(() => window.__files.at(-1));
ok(bk.name.endsWith('.json') && bk.size > 2000, 'קובץ גיבוי מלא');
await tap('יציאה מהחשבון'); await wait(); await tap('אישור'); await wait(800);
ok(await page.getByText('שליחת קוד כניסה').isVisible(), 'יציאה מחזירה למסך כניסה');

ok(errors.length === 0, `אין שגיאות JS ${errors.length ? JSON.stringify(errors.slice(0, 3)) : ''}`);
console.log(`\n${n - failed}/${n} passed`);
await browser.close();
process.exit(failed ? 1 : 0);
