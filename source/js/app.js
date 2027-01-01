// BALANZ – כל המסכים.
import * as api from './api.js';
import * as L from './logic.js';
import { isConfigured, saveConfig } from './config.js';
import { requestPdf, accountantXlsx } from './docs.js';

const { fmt, dmy, shortDate, monthLabel, hhmm, endTime, dayName, DAYS, DAYS_SHORT } = L;
const LOGO = 'data:image/png;base64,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';
const $app = document.getElementById('app');
const $sheet = document.getElementById('sheet');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => L.iso(new Date());
const thisMonth = () => L.monthOf(today());
const sh = (a) => (a / 100).toString(); // אגורות → טקסט לשדה קלט

// ---------- נתונים ----------
let D = api.cached() || null;
const prov = (id) => D.providers.find((p) => p.id === id);
const typ = (id) => D.types.find((t) => t.id === id);
const typesOf = (pid, all) => D.types.filter((t) => t.provider_id === pid && (all || t.is_active));
const activeProviders = () => D.providers.filter((p) => p.is_active);
const isClosed = (m) => D.closes.some((c) => c.month === m);
const slotLabel = (typeId) => { const t = typ(typeId); return t ? `${prov(t.provider_id)?.name ?? ''} · ${t.name}` : ''; };
const allWorkouts = () => {
  const queued = api.outbox();
  let ws = D.workouts.slice();
  for (const q of queued) {
    if (q.op === 'insert') ws.push({ ...q.row, _pending: true });
    if (q.op === 'update') ws = ws.map((w) => (w.id === q.row.id ? { ...w, ...q.row, _pending: true } : w));
    if (q.op === 'delete') ws = ws.filter((w) => w.id !== q.row.id);
  }
  return ws;
};
const dataWithQueue = () => ({ ...D, workouts: allWorkouts() });

async function reload(keys) {
  try { D = await api.loadAll(keys); } catch (e) { if (e.status === 401) { render(); return; } toast(L.errorText(e)); }
  render();
}
/** כתיבה לשרת + רענון הטבלאות שהשתנו. מחזיר true בהצלחה. */
async function run(fn, keys, okMsg) {
  try {
    await fn();
    if (keys) D = await api.loadAll(keys);
    if (okMsg) toast(okMsg, true);
    render();
    return true;
  } catch (e) {
    console.error(e);
    toast(L.errorText(e));
    return false;
  }
}

// ---------- ניווט ----------
let stack = ['home'];
let P = {};
const params = [{}];
const ui = { listMonth: thisMonth(), filter: 'all', payFilter: 'open', year: new Date().getFullYear(), login: { email: '', step: 'email' } };
function go(v, p) { stack.push(v); params.push(p || {}); P = p || {}; render(); scrollTo(0, 0); }
function back() { if (stack.length > 1) { stack.pop(); params.pop(); P = params.at(-1); render(); scrollTo(0, 0); return true; } return false; }
function tab(v) { stack = [v]; params.length = 0; params.push({}); P = {}; render(); scrollTo(0, 0); }
window.appBack = () => { if ($sheet.innerHTML) { closeSheet(); return true; } return back(); };

function toast(msg, ok) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = `toast show${ok ? ' ok' : ''}`;
  clearTimeout(t._h); t._h = setTimeout(() => { t.className = 'toast'; }, 2800);
}
const openSheet = (html) => { $sheet.innerHTML = `<div class="sheetback" data-a="closeSheet"><div class="sheet">${html}</div></div>`; };
const closeSheet = () => { $sheet.innerHTML = ''; };

// ---------- גשר לאנדרואיד ----------
const A = window.Android;
function openWA(text, phone) {
  const num = phone ? String(phone).replace(/\D/g, '').replace(/^0/, '972') : '';
  const url = `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
  if (window.__testWA) { window.__testWA(url); return; }
  if (A?.openUrl) A.openUrl(url); else window.location.href = url;
}
function openExternal(url) {
  if (window.__testOpen) { window.__testOpen(url); return; }
  if (A?.openUrl) A.openUrl(url); else window.open(url, '_blank');
}
async function blobToB64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
/** שיתוף קובץ (PDF/Excel): באפליקציה – חלון השיתוף של אנדרואיד; בדפדפן – שיתוף או הורדה */
async function shareFile(bytes, name, mime) {
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: mime });
  if (window.__testFile) { window.__testFile(name, blob); return; }
  if (A?.shareFile) { A.shareFile(name, await blobToB64(blob), mime); return; }
  const file = new File([blob], name, { type: mime });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch { /* בוטל */ } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function copyText(text) {
  try { if (A?.copy) A.copy(text); else await navigator.clipboard.writeText(text); toast('הועתק ✓', true); } catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('הועתק ✓', true);
  }
}
function scheduleReminder() {
  const p = D?.profile; if (!A?.scheduleDaily || !p) return;
  if (!p.reminder_enabled) { A.cancelDaily?.(); return; }
  const [h, m] = hhmm(p.reminder_time).split(':').map(Number);
  A.scheduleDaily(h, m, (p.reminder_days || []).join(','), L.reminderTitle(p.full_name), 'הקשי לרישום מהיר מהלוח הקבוע');
}
/** הקטנת צילום לפני העלאה (קבלות/חשבוניות) */
function shrinkImage(file, max = 1600) {
  return new Promise((res) => {
    if (!file.type.startsWith('image/')) { res(file); return; }
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => res(b || file), 'image/jpeg', 0.82);
    };
    img.onerror = () => res(file);
    img.src = URL.createObjectURL(file);
  });
}
const extOf = (blob, file) => (blob.type === 'application/pdf' ? 'pdf' : blob.type === 'image/jpeg' ? 'jpg' : (file?.name?.split('.').pop() || 'bin'));

// ---------- תצוגה מקדימה לוואטסאפ ----------
let waAfter = null; let waPhone = '';
function previewWA(title, text, after, phone) {
  waAfter = after || null; waPhone = phone || '';
  openSheet(`<h2>${esc(title)}</h2><div class="s13 mut" style="margin-bottom:10px">זו ההודעה שתיפתח בוואטסאפ. אפשר לערוך אותה${phone ? '' : ', ובוואטסאפ תבחרי למי לשלוח'}.</div>
    <textarea id="waText" style="min-height:220px;line-height:1.5">${esc(text)}</textarea>
    <div class="row" style="margin-top:12px"><button class="pbtn" data-a="waGo" style="background:#1FA855;box-shadow:none">פתיחה בוואטסאפ</button><button class="gbtn" data-a="waCopy" style="background:var(--bg)">העתקה</button></div>`);
}
function infoSheet(title, html) {
  openSheet(`<h2>${esc(title)}</h2><div class="s13" style="line-height:1.6">${html}</div><button class="pbtn" data-a="closeSheet" style="width:100%;margin-top:14px;box-shadow:none">הבנתי</button>`);
}
function confirmSheet(title, text, action, value, danger) {
  openSheet(`<h2>${esc(title)}</h2><div class="s13" style="line-height:1.6;margin-bottom:14px">${text}</div>
    <div class="row"><button class="pbtn" data-a="${action}" data-v="${esc(value ?? '')}" style="box-shadow:none${danger ? ';background:var(--bad)' : ''}">אישור</button><button class="gbtn" data-a="closeSheet" style="background:var(--bg)">ביטול</button></div>`);
}

// ---------- אייקונים ----------
const svg = (w, body, sw = 1.8) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const I = {
  back: svg(20, '<path d="m9 6 6 6-6 6"/>', 2),
  home: svg(22, '<path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/>'),
  cal: svg(22, '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  plus: svg(24, '<path d="M12 5v14M5 12h14"/>', 2.2),
  wallet: svg(22, '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 15h2"/>'),
  chart: svg(22, '<path d="M5 20V12M12 20V5M19 20v-9"/>'),
  gear: svg(20, '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
  camera: svg(26, '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  info: svg(16, '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', 2),
  dumbbell: svg(26, '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'),
  left: svg(18, '<path d="m15 6-6 6 6 6"/>', 2),
  right: svg(18, '<path d="m9 6 6 6-6 6"/>', 2),
};
const header = (title, sub, extra = '') => `<div class="head"><button class="ib" data-a="back" aria-label="חזרה">${I.back}</button><div class="sp"><h1>${esc(title)}</h1>${sub ? `<div class="s13 mut">${sub}</div>` : ''}</div>${extra}</div>`;
function nav(cur) {
  const b = (v, ic, l) => `<button data-a="tab" data-v="${v}" class="${cur === v ? 'on' : ''}">${ic}${l}</button>`;
  return `<nav class="nav" aria-label="ניווט ראשי">${b('home', I.home, 'בית')}${b('list', I.cal, 'אימונים')}<button class="plus" data-a="plusMenu" aria-label="הוספה">${I.plus}</button>${b('pay', I.wallet, 'כספים')}${b('pnl', I.chart, 'דוחות')}</nav>`;
}
const monthNav = (m, act) => `<div class="row" style="justify-content:center;gap:14px"><button class="ib" data-a="${act}" data-v="-1" aria-label="חודש קודם">${I.right}</button><b style="min-width:120px;text-align:center">${monthLabel(m)}</b><button class="ib" data-a="${act}" data-v="1" aria-label="חודש הבא">${I.left}</button></div>`;
const yearPick = () => { const y = new Date().getFullYear(); return `<div class="year">${[y - 1, y].map((v) => `<button class="${ui.year === v ? 'on' : ''}" data-a="year" data-v="${v}">${v}</button>`).join('')}</div>`; };
const stripe = (st) => `border-inline-start:5px solid ${L.STATUS[st]?.color || '#ddd'}`;
const empty = (t) => `<div class="empty">${t}</div>`;
const field = (label, input) => `<div class="field"><label>${label}</label>${input}</div>`;

// ================= מסכים =================
const V = {};

V.setup = () => `<div class="center"><div style="width:100%"><div class="card"><h1>חיבור לשרת</h1><p class="s13 mut" style="line-height:1.7">פעם אחת בלבד: כתובת השרת.</p>
  ${field('כתובת השרת', '<input type="text" id="cfg_url" dir="ltr" placeholder="http://100.x.x.x:8000">')}
  ${field('מפתח', '<input type="text" id="cfg_key" dir="ltr" value="balanz">')}
  <button class="pbtn" data-a="saveConfig" style="width:100%">חיבור</button></div></div></div>`;

V.login = () => {
  const l = ui.login;
  return `<div class="center"><div style="width:100%">
    <div style="text-align:center;margin-bottom:18px"><img src="${LOGO}" alt="BALANZ" width="84" height="84" style="border-radius:22px;box-shadow:var(--sh)"><h1 style="margin-top:12px;letter-spacing:1px">BALANZ</h1><div class="s13 mut">רישום, חיוב, קבלות ודוחות במקום אחד</div></div>
    <div class="card">${l.step === 'email' ? `
      ${field('כתובת המייל שלך', `<input type="email" id="email" dir="ltr" autocomplete="email" value="${esc(l.email)}" placeholder="name@gmail.com">`)}
      <button class="pbtn" style="width:100%" data-a="sendCode">שליחת קוד כניסה</button>
      <div class="sm mut" style="margin-top:10px;text-align:center">נשלח אלייך למייל קוד בן 6 ספרות. אין צורך בסיסמה.</div>` : `
      <div class="s13" style="margin-bottom:10px">שלחנו קוד אל <b dir="ltr">${esc(l.email)}</b></div>
      ${field('הקוד מהמייל', '<input type="text" id="otp" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8">')}
      <button class="pbtn" style="width:100%" data-a="verifyCode">כניסה</button>
      <div class="row" style="justify-content:space-between;margin-top:8px"><button class="linkbtn" data-a="loginBack">שינוי מייל</button><button class="linkbtn" data-a="sendCode">שליחה מחדש</button></div>`}
    </div></div></div>`;
};

V.profile = () => {
  const p = D.profile || {};
  const first = !p.onboarded;
  return `${first ? '<div class="head"><div class="sp"><h1>ברוכה הבאה!</h1><div class="s13 mut">כמה פרטים שיופיעו בדרישות התשלום</div></div></div>' : header('הפרטים שלי')}
  <div class="card">
    ${field('שם מלא', `<input type="text" id="pf_name" value="${esc(p.full_name)}">`)}
    ${field('מספר עוסק פטור (ת״ז)', `<input type="tel" id="pf_bid" dir="ltr" value="${esc(p.business_id)}">`)}
    ${field('טלפון', `<input type="tel" id="pf_phone" dir="ltr" value="${esc(p.phone)}">`)}
    ${field('פרטי חשבון להעברה', `<input type="text" id="pf_bank" value="${esc(p.bank_details)}" placeholder="בנק, סניף, מספר חשבון">`)}
    ${field('ימים לתשלום מתאריך הדרישה', `<input type="tel" id="pf_terms" dir="ltr" value="${p.payment_terms_days ?? 15}">`)}
    <p class="lbl">רשומה במס הכנסה כ״עסק זעיר״?</p>
    <div class="chips">${[[true, 'כן'], [false, 'לא'], [null, 'לא יודעת']].map(([v, l]) => `<button class="chip ${(ui.pfMicro === undefined ? p.micro_business ?? null : ui.pfMicro) === v ? 'on' : ''}" data-a="pfMicro" data-v="${v}">${l}</button>`).join('')}</div>
    <button class="linkbtn" data-a="microInfo">${I.info} מה זה?</button>
  </div>
  <button class="pbtn" data-a="saveProfile" style="width:100%">${first ? 'המשך' : 'שמירה'}</button>`;
};

V.home = () => {
  const m = thisMonth();
  const data = dataWithQueue();
  const prev = L.shiftMonth(m, -1);
  const bp = L.billingPreview(data, m);
  const total = bp.reduce((s, x) => s + x.amount, 0);
  const self = bp.reduce((s, x) => s + x.count, 0);
  const subs = data.workouts.filter((w) => L.inMonth(w.workout_date, m) && w.performed_by === 'substitute').length;
  const tasks = [];
  const task = (ic, bg, col, title, sub, act, v, cta) => `<button class="task" data-a="${act}" data-v="${esc(v ?? '')}"><span class="tic" style="background:${bg};color:${col}">${ic}</span><span class="sp"><b>${title}</b><span class="sm mut">${sub}</span></span><span class="s13" style="color:var(--acc)">${cta}</span></button>`;
  if (!D.providers.length) tasks.push(task('+', 'var(--accs)', 'var(--acc)', 'הוסיפי את הספק הראשון', 'ספקים, סוגי אימונים ומחירים', 'go', 'providers', 'להוספה'));
  else if (!D.schedule.length) tasks.push(task('🗓', 'var(--accs)', 'var(--acc)', 'בני לוח שבועי קבוע', 'כדי לרשום אימון בהקשה אחת', 'go', 'schedule', 'לבנייה'));
  const prevHas = data.workouts.some((w) => L.inMonth(w.workout_date, prev));
  if (prevHas && !isClosed(prev)) tasks.push(task('!', 'var(--subs)', 'var(--sub)', `${monthLabel(prev)} עוד לא נסגר`, 'סגירה והפקת דרישות תשלום', 'go', `close|${prev}`, 'לסגירה'));
  for (const r of D.requests) {
    const p = prov(r.provider_id); if (!p) continue;
    if (r.status === 'draft' && isClosed(r.month)) tasks.push(task('✉', 'var(--accs)', 'var(--acc)', `דרישה ל${esc(p.name)} לא נשלחה`, `${monthLabel(r.month)} · ${fmt(r.amount)}`, 'go', `req|${r.month}`, 'לשליחה'));
    else if (r.status === 'sent' && r.due_date < today()) tasks.push(task('!', 'var(--subs)', 'var(--sub)', `${esc(p.name)} לא שילם על ${L.MONTHS[Number(r.month.slice(5, 7)) - 1]}`, `${fmt(r.amount)} · עבר מועד התשלום ב-${L.daysBetween(r.due_date, today())} ימים`, 'go', `reqd|${r.id}`, 'תזכורת'));
    else if (r.status === 'partial') tasks.push(task('₪', 'var(--accs)', 'var(--acc)', `${esc(p.name)} שילם ${fmt(r.amount - r.paid - r.withheld)} פחות`, 'לבדוק: ייתכן ניכוי מס במקור', 'go', `reqd|${r.id}`, 'לבדיקה'));
    else if (r.status === 'paid') tasks.push(task('✓', 'var(--oks)', 'var(--ok)', `${esc(p.name)} שילם ${fmt(r.paid)}`, 'הקבלה עוד לא הופקה', 'go', `receipt|${r.id}`, 'להפקה'));
  }
  const miss = L.missingSlots(D.schedule, data.workouts, D.skips, m, L.addDays(today(), -1));
  if (miss.length) tasks.push(task('?', 'var(--subs)', 'var(--sub)', `${miss.length === 1 ? 'שיעור אחד' : `${miss.length} שיעורים`} מהלוח לא נרשמו החודש`, 'לבדוק אם התקיימו', 'go', `close|${m}`, 'לבדיקה'));
  const y = new Date().getFullYear();
  const sum = L.annualSummary(D, y);
  const pct = Math.round(sum.ceilingUsed * 100);
  const q = api.outbox().length;
  const d = new Date();
  return `
  <div class="head"><div class="sp"><div class="s13 mut">יום ${dayName(today())}, ${d.getDate()} ב${L.MONTHS[d.getMonth()]}</div><h1 style="font-size:24px">שלום ${esc((D.profile?.full_name || '').split(' ')[0])}</h1></div>
    <button class="ib" data-a="go" data-v="settings" aria-label="הגדרות">${I.gear}</button></div>
  ${q ? `<div class="banner warn">${q === 1 ? 'אימון אחד ממתין' : `${q} אימונים ממתינים`} לשליחה – יישלחו אוטומטית כשיהיה אינטרנט.</div>` : ''}
  <div class="hero">
    <div class="row s13" style="opacity:.9"><span class="sp">${monthLabel(m)}</span><span>${isClosed(m) ? 'החודש נסגר' : 'עד עכשיו'}</span></div>
    <div class="big">${fmt(total)}</div>
    <div style="font-size:14px;opacity:.9">${bp.length ? `לגבייה מ-${bp.length === 1 ? 'ספק אחד' : `${bp.length} ספקים`} · ${self} שיעורים שלך` : 'עוד אין אימונים החודש'}</div>
    <button class="wbtn" data-a="go" data-v="add">רישום אימון</button>
  </div>
  <div class="card"><h2>מה מחכה לך</h2>${tasks.length ? tasks.join('') : '<div class="s13 mut" style="padding:8px 0">אין משימות פתוחות ✓</div>'}</div>
  <div class="grid2">
    <button class="card" data-a="tab" data-v="list" style="border:0;text-align:start"><div class="sm mut">השיעורים שלי החודש</div><div class="num">${self}</div><div class="sm mut">${L.todayLoggedText(data.workouts, today())}</div></button>
    <button class="card" data-a="tab" data-v="list" style="border:0;text-align:start"><div class="sm mut">מחליפות (לידיעה)</div><div class="num" style="color:var(--sub)">${subs}</div><div class="sm mut">לא נכללות בחיוב</div></button>
  </div>
  <button class="card" data-a="go" data-v="annual" style="border:0;text-align:start;display:block;width:100%">
    <div class="row"><b class="sp" style="font-weight:600;font-size:15px">תקרת עוסק פטור ${y}</b><span class="s13" style="color:${pct >= 80 ? 'var(--sub)' : 'var(--mut)'};font-weight:600">${pct}%</span></div>
    <div class="meter"><i style="width:${Math.min(100, pct)}%"></i></div>
    <div class="sm mut">${fmt(sum.turnover)} מתוך ${fmt(sum.ceiling.amount)} · נשארו ${fmt(Math.max(0, sum.ceiling.amount - sum.turnover))}${sum.ceiling.known ? '' : ` (לפי התקרה של ${sum.ceiling.basedOn} – לעדכן)`}</div>
  </button>
  ${nav('home')}`;
};

// ---------- הוספה/עריכה של אימון ----------
function newDraft(p = {}) {
  const w = p.id ? allWorkouts().find((x) => x.id === p.id) : null;
  if (w) return { id: w.id, workout_date: w.workout_date, start_time: hhmm(w.start_time), provider_id: w.provider_id, workout_type_id: w.workout_type_id, sub: w.performed_by === 'substitute', substitute_name: w.substitute_name || '', note: w.note || '', addToSched: false };
  const pr = activeProviders()[0];
  const t = pr ? typesOf(pr.id)[0] : null;
  return { id: null, workout_date: p.date || today(), start_time: p.time || '18:00', provider_id: p.provider_id || pr?.id || null, workout_type_id: p.type_id || t?.id || null, sub: false, substitute_name: '', note: '', addToSched: false };
}
V.add = () => {
  if (!D.providers.length) return `${header('הוספת אימון')}${empty('קודם צריך להוסיף ספק וסוג אימון')}<button class="pbtn" data-a="go" data-v="providers">להוספת ספק</button>`;
  const w = ui.w || (ui.w = newDraft(P));
  const ws = allWorkouts();
  const conflict = L.findConflict(ws, w);
  const locked = isClosed(L.monthOf(w.workout_date));
  const day = L.slotsForDay(D.schedule, w.workout_date);
  const quick = w.id ? '' : day.map((x) => {
    const t = hhmm(x.start_time);
    const done = ws.some((z) => z.workout_date === w.workout_date && hhmm(z.start_time) === t);
    const sel = !done && w.start_time === t && w.workout_type_id === x.workout_type_id;
    return `<button class="opt ${sel ? 'on' : ''}" data-a="slotPick" data-v="${t}|${x.workout_type_id}" ${done ? 'disabled style="opacity:.55"' : ''}><span class="box">${done || sel ? '✓' : ''}</span><span class="sp"><b style="font-weight:600" dir="ltr">${t}</b> <span class="s13">${esc(slotLabel(x.workout_type_id))}</span></span><span class="sm ${done ? '' : 'mut'}" style="${done ? 'color:var(--ok)' : ''}">${done ? 'נרשם' : 'הקשה למילוי'}</span></button>`;
  }).join('');
  const d0 = today(); const d1 = L.addDays(d0, -1); const d2 = L.addDays(d0, -2);
  const times = [...new Set(['07:00', '08:00', '09:00', '10:00', '17:00', '18:00', '19:00', '20:00', ...D.schedule.map((x) => hhmm(x.start_time))])].sort();
  const busy = new Set(ws.filter((z) => z.workout_date === w.workout_date && z.id !== w.id).map((z) => hhmm(z.start_time)));
  const types = typesOf(w.provider_id);
  const inSched = day.some((x) => hhmm(x.start_time) === w.start_time);
  return `${header(w.id ? 'עריכת אימון' : 'הוספת אימון')}
  ${quick ? `<div class="card"><p class="lbl" style="margin-bottom:4px">מהלוח הקבוע · יום ${dayName(w.workout_date)}</p><div class="sm mut" style="margin-bottom:10px">הקשה אחת ממלאת שעה, ספק וסוג</div><div style="display:flex;flex-direction:column;gap:8px">${quick}</div></div>` : ''}
  <div class="card">
    <p class="lbl">מתי</p>
    <div class="chips">${[[d0, 'היום'], [d1, 'אתמול'], [d2, 'שלשום']].map(([d, l]) => `<button class="chip ${w.workout_date === d ? 'on' : ''}" data-a="wDate" data-v="${d}">${l} · ${shortDate(d)}</button>`).join('')}</div>
    <div style="margin-top:10px"><input type="date" data-w="workout_date" value="${w.workout_date}" max="${L.addDays(d0, 60)}"></div>
    <p class="lbl" style="margin-top:16px">שעת התחלה</p>
    <div class="g5">${times.map((t) => `<button class="chip ${w.start_time === t ? 'on' : ''} ${busy.has(t) ? 'busy' : ''}" data-a="wTime" data-v="${t}">${t}</button>`).join('')}</div>
    <div style="margin-top:10px"><input type="time" data-w="start_time" value="${w.start_time}" step="300" max="23:00"></div>
    ${conflict ? `<div class="alert">בשעה הזו כבר רשום אימון (${hhmm(conflict.start_time)} · ${esc(slotLabel(conflict.workout_type_id))}).</div>` : `<div class="info row"><span class="sp" dir="ltr" style="text-align:right">${w.start_time} – ${endTime(w.start_time)}</span><span>אדום = כבר רשום</span></div>`}
    ${locked ? '<div class="alert">החודש הזה כבר נסגר. כדי לשנות בו צריך לפתוח אותו מחדש במסך הסגירה.</div>' : ''}
  </div>
  <div class="card">
    <p class="lbl">ספק</p>
    <div class="chips">${activeProviders().map((p) => `<button class="chip ${w.provider_id === p.id ? 'on' : ''}" data-a="wProv" data-v="${p.id}">${esc(p.name)}</button>`).join('')}</div>
    <p class="lbl" style="margin-top:16px">סוג אימון</p>
    <div class="chips">${types.length ? types.map((t) => `<button class="chip ${w.workout_type_id === t.id ? 'on' : ''}" data-a="wType" data-v="${t.id}">${esc(t.name)}${L.priceAt(D.prices, t.id, w.workout_date) == null ? ' ⚠' : ''}</button>`).join('') : '<span class="s13 mut">אין סוגי אימון לספק הזה</span>'}</div>
    ${w.workout_type_id && L.priceAt(D.prices, w.workout_type_id, w.workout_date) == null ? '<div class="alert" style="background:var(--subs);color:#8A4108">לסוג הזה אין מחיר בתאריך הזה. אפשר לשמור, אבל לפני סגירת החודש צריך להוסיף מחיר.</div>' : ''}
  </div>
  <div class="card">
    <p class="lbl">מי העבירה</p>
    <div class="chips"><button class="chip ${!w.sub ? 'on' : ''}" data-a="wSub" data-v="0">אני</button><button class="chip ${w.sub ? 'on' : ''}" data-a="wSub" data-v="1">מחליפה</button></div>
    ${w.sub ? `<div style="margin-top:10px"><input type="text" data-w="substitute_name" placeholder="שם המחליפה" value="${esc(w.substitute_name)}"></div><div class="sm mut" style="margin-top:6px">שיעור של מחליפה מופיע לספק לידיעה בלבד ולא נכלל בחיוב.</div>` : ''}
    <p class="lbl" style="margin-top:16px">הערה (לא חובה)</p>
    <input type="text" data-w="note" value="${esc(w.note)}">
    ${!w.id && !inSched ? `<button class="opt ${w.addToSched ? 'on' : ''}" data-a="wSched" style="margin-top:12px"><span class="box">${w.addToSched ? '✓' : ''}</span><span class="sp s13">להוסיף ללוח הקבוע (כל יום ${dayName(w.workout_date)} ב-${w.start_time})</span></button>` : ''}
  </div>
  <div class="row"><button class="pbtn" data-a="saveWorkout" ${conflict || locked || !w.workout_type_id ? 'disabled' : ''}>${w.id ? 'שמירת שינויים' : 'שמירה'}</button>
  ${w.id && !locked ? '<button class="gbtn" data-a="askDelWorkout" style="color:var(--bad)">מחיקה</button>' : ''}</div>`;
};

async function commitWorkout() {
  const w = ui.w;
  const row = {
    id: w.id || crypto.randomUUID(), workout_date: w.workout_date, start_time: w.start_time,
    provider_id: w.provider_id, workout_type_id: w.workout_type_id,
    performed_by: w.sub ? 'substitute' : 'self', substitute_name: w.sub ? w.substitute_name.trim() : null, note: w.note.trim(),
  };
  const op = w.id ? 'update' : 'insert';
  const addSched = w.addToSched;
  closeSheet();
  if (!navigator.onLine) {
    api.queueWorkout(op, row);
    ui.w = null; back(); toast('נשמר במכשיר · יישלח כשיהיה אינטרנט', true);
    return;
  }
  const ok = await run(async () => {
    if (op === 'insert') await api.insert('workouts', row); else await api.update('workouts', { id: row.id }, row);
    if (addSched) await api.insert('schedule_slots', { weekday: L.weekday(row.workout_date), start_time: row.start_time, workout_type_id: row.workout_type_id });
  }, addSched ? ['workouts', 'schedule'] : ['workouts']);
  if (ok) { ui.w = null; back(); toast(op === 'insert' ? `נשמר ✓ ${shortDate(row.workout_date)} ${row.start_time}` : 'עודכן ✓', true); }
}
function checkAndSave() {
  const w = ui.w;
  if (w.sub && !w.substitute_name.trim()) { toast('צריך לכתוב את שם המחליפה'); return; }
  if (w.start_time > '23:00') { toast('שעת התחלה עד 23:00'); return; }
  const c = L.scheduleCheck(D.schedule, D.types, w);
  if (c?.kind === 'mismatch') {
    openSheet(`<h2>התכוונת ל${esc(slotLabel(c.slot.workout_type_id))}?</h2>
      <div class="s13" style="line-height:1.6;margin-bottom:12px">בלוח הקבוע, ביום ${dayName(w.workout_date)} ב-${w.start_time}, יש <b>${esc(slotLabel(c.slot.workout_type_id))}</b>, ובחרת <b>${esc(slotLabel(w.workout_type_id))}</b>.</div>
      <div style="display:flex;flex-direction:column;gap:8px"><button class="pbtn" data-a="useSlot" data-v="${c.slot.workout_type_id}">כן, לתקן ל${esc(slotLabel(c.slot.workout_type_id))}</button><button class="gbtn" data-a="commitWorkout" style="background:var(--bg)">לא, לשמור כמו שבחרתי</button></div>`);
    return;
  }
  if (c?.kind === 'notInDay') {
    openSheet(`<h2>רגע, לבדוק</h2><div class="s13" style="line-height:1.6;margin-bottom:12px">ל${esc(prov(w.provider_id)?.name)} אין בדרך כלל שיעורים ביום ${dayName(w.workout_date)}. לשמור בכל זאת?</div>
      <div class="row"><button class="pbtn" data-a="commitWorkout">כן, לשמור</button><button class="gbtn" data-a="closeSheet" style="background:var(--bg)">חזרה לתיקון</button></div>`);
    return;
  }
  commitWorkout();
}

// ---------- רשימת אימונים ----------
V.list = () => {
  const m = ui.listMonth;
  const ws = allWorkouts().filter((w) => L.inMonth(w.workout_date, m) && (ui.filter === 'all' || w.provider_id === ui.filter))
    .sort((a, b) => b.workout_date.localeCompare(a.workout_date) || hhmm(a.start_time).localeCompare(hhmm(b.start_time)));
  const days = [...new Set(ws.map((w) => w.workout_date))];
  const mine = ws.filter((w) => w.performed_by === 'self').length;
  const provs = [...new Set(allWorkouts().filter((w) => L.inMonth(w.workout_date, m)).map((w) => w.provider_id))];
  return `<div class="head"><div class="sp"><h1>אימונים</h1><div class="s13 mut">${mine} שלי · ${ws.length - mine} מחליפות${isClosed(m) ? ' · 🔒 החודש נסגר' : ''}</div></div></div>
  ${monthNav(m, 'listMonth')}
  ${provs.length > 1 ? `<div class="chips"><button class="chip ${ui.filter === 'all' ? 'on' : ''}" data-a="filter" data-v="all">הכול</button>${provs.map((id) => `<button class="chip ${ui.filter === id ? 'on' : ''}" data-a="filter" data-v="${id}">${esc(prov(id)?.name)}</button>`).join('')}</div>` : ''}
  ${days.length ? days.map((d) => `<p class="day">יום ${dayName(d)} · ${shortDate(d)}</p><div class="card" style="padding:4px 16px">${ws.filter((w) => w.workout_date === d).map((w) => `
    <button class="wrow ${w._pending ? 'pending' : ''}" data-a="editWorkout" data-v="${w.id}" style="width:100%;background:none;border:0;text-align:start"><b dir="ltr" style="font-weight:600;min-width:44px">${hhmm(w.start_time)}</b><span class="sp"><span class="s13">${esc(slotLabel(w.workout_type_id))}</span>${w.note ? `<span class="sm mut" style="display:block">${esc(w.note)}</span>` : ''}</span>${w.performed_by === 'substitute' ? `<span class="pill" style="background:var(--subs);color:var(--sub)">${esc(w.substitute_name)}</span>` : ''}${w._pending ? '<span class="sm mut">⏳</span>' : ''}</button>`).join('')}</div>`).join('') : empty('אין אימונים בחודש הזה')}
  ${ws.length ? `<div class="row" style="margin-top:6px"><button class="gbtn" data-a="lessonsWA">פירוט שיעורים בוואטסאפ</button><button class="gbtn" data-a="go" data-v="close|${m}">סגירת החודש</button></div>` : ''}
  ${nav('list')}`;
};

// ---------- סגירת חודש ----------
V.close = () => {
  const m = P.month || L.shiftMonth(thisMonth(), -1);
  const data = dataWithQueue();
  if (isClosed(m)) {
    const reqs = D.requests.filter((r) => r.month === m);
    const anyPaid = reqs.some((r) => r.paid > 0 || r.receipt_number);
    return `${header(`סגירת ${monthLabel(m)}`, '🔒 החודש נסגר')}
    <div class="card"><h2>דרישות התשלום שהופקו</h2>${reqs.map((r) => `<div class="li"><span>${esc(prov(r.provider_id)?.name)} <span class="sm mut">${r.number}</span></span><b>${fmt(r.amount)}</b></div>`).join('') || empty('לא היו אימונים לחיוב')}</div>
    <button class="pbtn" data-a="go" data-v="req|${m}">לשליחת הדרישות</button>
    ${anyPaid ? '<div class="sm mut" style="text-align:center">כבר נרשמו תשלומים, ולכן אי אפשר לפתוח את החודש מחדש.</div>' : `<button class="gbtn" data-a="askReopen" data-v="${m}">פתיחת החודש מחדש</button>`}`;
  }
  const lastDay = L.addDays(L.shiftMonth(m, 1), -1);
  const miss = L.missingSlots(D.schedule, data.workouts, D.skips, m, today() < lastDay ? today() : lastDay);
  const bp = L.billingPreview(data, m);
  const missingPrice = bp.reduce((s, x) => s + x.missingPrice, 0);
  const future = m > thisMonth() || (m === thisMonth() && today() < lastDay);
  const pending = api.outbox().length;
  return `${header(`סגירת ${monthLabel(m)}`, 'בדיקה לפני הפקת דרישות תשלום')}
  ${monthNav(m, 'closeMonth')}
  ${future ? '<div class="banner info">החודש עוד לא נגמר. אפשר לבדוק, אבל כדאי לסגור רק בסופו.</div>' : ''}
  ${pending ? '<div class="banner warn">יש אימונים שעוד לא נשלחו לשרת. צריך אינטרנט לפני הסגירה.</div>' : ''}
  <div class="card"><h2>${miss.length ? `${miss.length === 1 ? 'שיעור אחד' : `${miss.length} שיעורים`} מהלוח לא נרשמו` : 'כל השיעורים מהלוח נרשמו ✓'}</h2>
    ${miss.length ? '<div class="sm mut" style="margin-bottom:6px">לכל אחד: האם התקיים? כך שום שיעור לא נשכח בחיוב.</div>' : ''}
    ${miss.map((x) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="sp s13"><b dir="ltr">${shortDate(x.date)} ${x.start_time}</b> · ${esc(slotLabel(x.workout_type_id))}</span><button class="sbtn" data-a="missAdd" data-v="${x.date}|${x.start_time}|${x.workout_type_id}">התקיים</button><button class="sbtn grey" data-a="missSkip" data-v="${x.date}|${x.start_time}">לא</button></div>`).join('')}
  </div>
  ${missingPrice ? `<div class="banner bad">יש ${missingPrice} אימונים בלי מחיר במחירון. צריך להוסיף מחיר לפני הסגירה. <button class="linkbtn" data-a="go" data-v="providers">למחירון</button></div>` : ''}
  ${bp.map((x) => `<div class="card"><div class="row"><b class="sp">${esc(x.provider.name)}</b><b>${fmt(x.amount)}</b></div>
    ${x.lines.map((l) => `<div class="li"><span>${esc(l.type)} · ${l.count} × ${fmt(l.price)}</span><span>${fmt(l.sum)}</span></div>`).join('')}
    ${x.substitutes.length ? `<div class="sm" style="color:var(--sub);margin-top:4px">מחליפות (לידיעה, ללא חיוב): ${x.substitutes.map((s) => `${shortDate(s.date)} ${esc(s.name)}`).join(' · ')}</div>` : ''}</div>`).join('') || empty('אין אימונים בחודש הזה')}
  ${bp.length ? `<div class="card"><div class="row"><b class="sp">סה״כ לגבייה</b><b style="font-size:18px">${fmt(bp.reduce((s, x) => s + x.amount, 0))}</b></div></div>
  <button class="pbtn" data-a="askClose" data-v="${m}" ${missingPrice || pending || miss.length ? 'disabled' : ''}>סגירת החודש והפקת דרישות</button>
  ${miss.length ? '<div class="sm mut" style="text-align:center">קודם לסמן את השיעורים מהלוח</div>' : ''}` : ''}`;
};

// ---------- שליחת דרישות ----------
V.req = () => {
  const m = P.month;
  const reqs = D.requests.filter((r) => r.month === m);
  const sent = reqs.filter((r) => r.sent_at).length;
  return `${header(`דרישות תשלום · ${monthLabel(m)}`, `${sent} מתוך ${reqs.length} נשלחו`)}
  ${reqs.map((r) => { const p = prov(r.provider_id); return `<div class="card" style="${stripe(r.status)}">
    <div class="row"><b class="sp">${esc(p?.name)}</b><b>${fmt(r.amount)}</b></div>
    <div class="sm mut">${r.number} · לתשלום עד ${dmy(r.due_date)} · ${r.sent_at ? `נשלחה ${shortDate(r.sent_at.slice(0, 10))}` : 'טרם נשלחה'}</div>
    <div class="row" style="margin-top:10px;flex-wrap:wrap;gap:8px"><button class="sbtn" data-a="reqWA" data-v="${r.id}" style="background:#1FA855;color:#fff">וואטסאפ</button><button class="sbtn grey" data-a="reqPdf" data-v="${r.id}">PDF</button><button class="sbtn grey" data-a="reqLessons" data-v="${r.id}">פירוט שיעורים</button>${p?.email ? `<button class="sbtn grey" data-a="reqMail" data-v="${r.id}">מייל</button>` : ''}${r.sent_at ? '' : `<button class="sbtn grey" data-a="markSent" data-v="${r.id}">סימון כנשלחה</button>`}</div></div>`; }).join('') || empty('אין דרישות לחודש הזה')}`;
};

// ---------- כספים ----------
V.pay = () => {
  const f = ui.payFilter;
  const match = (r) => (f === 'all' ? true : f === 'open' ? ['draft', 'sent', 'partial'].includes(r.status) : f === 'paid' ? r.status === 'paid' : r.status === 'receipt');
  const reqs = D.requests.filter(match);
  const open = D.requests.filter((r) => ['sent', 'partial', 'draft'].includes(r.status)).reduce((s, r) => s + r.amount - r.paid - r.withheld, 0);
  const months = [...new Set(reqs.map((r) => r.month))].sort().reverse();
  const counts = { open: D.requests.filter((r) => ['draft', 'sent', 'partial'].includes(r.status)).length, paid: D.requests.filter((r) => r.status === 'paid').length };
  return `<div class="head"><div class="sp"><h1>כספים</h1><div class="s13 mut">פתוח לגבייה: ${fmt(open)}</div></div><button class="sbtn grey" data-a="go" data-v="expenses">הוצאות</button></div>
  <div class="chips">${[['open', `פתוחות${counts.open ? ` (${counts.open})` : ''}`], ['paid', `חסרה קבלה${counts.paid ? ` (${counts.paid})` : ''}`], ['done', 'הושלמו'], ['all', 'הכול']].map(([v, l]) => `<button class="chip ${f === v ? 'on' : ''}" data-a="payFilter" data-v="${v}">${l}</button>`).join('')}</div>
  ${months.map((m) => `<p class="day">${monthLabel(m)}</p>${reqs.filter((r) => r.month === m).map((r) => `<button class="card" data-a="go" data-v="reqd|${r.id}" style="border:0;text-align:start;width:100%;display:block;${stripe(r.status)}">
    <div class="row"><b class="sp" style="font-weight:600">${esc(prov(r.provider_id)?.name)}</b><b>${fmt(r.amount)}</b></div>
    <div class="row sm"><span class="sp" style="color:${r.status === 'receipt' ? 'var(--ok)' : 'var(--mut)'}">${L.STATUS[r.status].label}${r.receipt_number ? ` ${r.receipt_number}` : ''}</span>${r.paid ? `<span class="mut">התקבל ${fmt(r.paid)}</span>` : r.status === 'sent' && r.due_date < today() ? `<span style="color:var(--sub)">באיחור ${L.daysBetween(r.due_date, today())} ימים</span>` : ''}</div></button>`).join('')}`).join('') || empty(f === 'open' ? 'אין דרישות פתוחות ✓' : 'אין כאן דרישות')}
  ${nav('pay')}`;
};

V.reqd = () => {
  const r = D.requests.find((x) => x.id === P.id);
  if (!r) return `${header('דרישת תשלום')}${empty('הדרישה לא נמצאה')}`;
  const p = prov(r.provider_id);
  const pays = D.payments.filter((x) => x.request_id === r.id);
  const rc = D.receipts.find((x) => x.request_id === r.id);
  const left = r.amount - r.paid - r.withheld;
  return `${header(p?.name, `${monthLabel(r.month)} · ${r.number}`)}
  <div class="card" style="${stripe(r.status)}"><div class="row"><span class="sp s13" style="font-weight:600">${L.STATUS[r.status].label}</span><b style="font-size:20px">${fmt(r.amount)}</b></div>
    ${r.lines.map((l) => `<div class="li"><span>${esc(l.type)} · ${l.count} × ${fmt(l.price)}</span><span>${fmt(l.sum)}</span></div>`).join('')}
    <div class="sm mut">לתשלום עד ${dmy(r.due_date)} · ${r.sent_at ? `נשלחה ${dmy(r.sent_at.slice(0, 10))}` : 'טרם נשלחה'}</div></div>
  <div class="card"><h2>תשלומים</h2>${pays.map((x) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span class="sp s13">${dmy(x.received_date)} · ${L.PAY_METHODS[x.method]}${x.withholding ? `<span class="sm mut" style="display:block">ניכוי במקור ${fmt(x.withholding)}</span>` : ''}</span><b>${fmt(x.amount)}</b>${rc ? '' : `<button class="ib" data-a="askDelPay" data-v="${x.id}" aria-label="מחיקה" style="color:var(--bad)">✕</button>`}</div>`).join('') || '<div class="s13 mut">עוד לא התקבל תשלום</div>'}
    ${left > 0 ? `<div class="row" style="margin-top:10px"><button class="pbtn" data-a="paySheet" data-v="${r.id}">רישום תשלום</button><button class="gbtn" data-a="remindWA" data-v="${r.id}">תזכורת</button></div>` : ''}</div>
  ${rc ? `<div class="card"><h2>קבלה ✓</h2><div class="f"><span>מספר</span><b>${esc(rc.sumit_number)}</b></div><div class="f"><span>תאריך</span><span>${dmy(rc.issued_date)}</span></div><div class="f"><span>סכום</span><span>${fmt(rc.amount)}</span></div>
    <div class="row" style="margin-top:10px"><button class="sbtn" data-a="receiptWA" data-v="${rc.id}" style="background:#1FA855;color:#fff">שליחה בוואטסאפ</button>${rc.file_path ? `<button class="sbtn grey" data-a="openFile" data-v="${esc(rc.file_path)}">הצגת הקבלה</button>` : ''}</div></div>`
    : r.status === 'paid' ? '<button class="pbtn" data-a="go" data-v="receipt|' + r.id + '">הפקת קבלה</button>' : ''}
  <div class="row"><button class="gbtn" data-a="reqWA" data-v="${r.id}">שליחה חוזרת של הדרישה</button><button class="gbtn" data-a="reqPdf" data-v="${r.id}">PDF</button></div>`;
};

function paySheet(id) {
  const r = D.requests.find((x) => x.id === id);
  const left = r.amount - r.paid - r.withheld;
  ui.pay = { id, method: 'transfer' };
  openSheet(`<h2>רישום תשלום · ${esc(prov(r.provider_id)?.name)}</h2>
    ${field('תאריך שהכסף התקבל', `<input type="date" id="pay_date" value="${today()}">`)}
    ${field(`סכום שהתקבל בפועל (נותר ${fmt(left)})`, `<input type="text" id="pay_amount" inputmode="decimal" dir="ltr" value="${sh(left)}">`)}
    <div id="whHint"></div>
    ${field('ניכוי מס במקור (אם נוכה)', '<input type="text" id="pay_wh" inputmode="decimal" dir="ltr" value="0">')}
    <p class="lbl">אמצעי תשלום</p><div class="chips" id="payMethods">${Object.entries(L.PAY_METHODS).map(([k, v]) => `<button class="chip ${k === 'transfer' ? 'on' : ''}" data-a="payMethod" data-v="${k}">${v}</button>`).join('')}</div>
    <button class="pbtn" data-a="savePay" style="width:100%;margin-top:14px">שמירה</button>`);
}
function updateWhHint() {
  const r = D.requests.find((x) => x.id === ui.pay?.id); if (!r) return;
  const left = r.amount - r.paid - r.withheld;
  const got = L.parseShekels(document.getElementById('pay_amount')?.value) || 0;
  const g = L.withholdingGuess(left, got);
  const el = document.getElementById('whHint'); if (!el) return;
  el.innerHTML = g && got ? `<div class="banner info" style="margin-bottom:12px">התקבלו ${fmt(g.gap)} פחות${g.rate ? ` – בדיוק ${g.rate}%, כנראה ניכוי מס במקור.` : '.'} <button class="linkbtn" data-a="whFill" data-v="${g.gap}">${g.rate ? 'לרשום כניכוי במקור' : 'זה ניכוי במקור'}</button></div>` : '';
}

V.receipt = () => {
  const r = D.requests.find((x) => x.id === P.id);
  if (!r) return `${header('הפקת קבלה')}${empty('הדרישה לא נמצאה')}`;
  const p = prov(r.provider_id);
  const d = L.receiptDraft(r, p, D.payments.filter((x) => x.request_id === r.id));
  const text = [`לקוח: ${d.customer}`, `תיאור: ${d.description}`, ...d.lines.map((l) => `תקבול: ${L.PAY_METHODS[l.method]} · ${dmy(l.date)} · ${fmt(l.amount)}`), ...(d.withheld ? [`ניכוי מס במקור: ${fmt(d.withheld)}`] : []), `סה״כ קבלה: ${fmt(d.total)}`].join('\n');
  ui.rcText = text;
  return `${header('הפקת קבלה', `${esc(p?.name)} · ${monthLabel(r.month)}`)}
  <div class="card"><div class="steps" style="margin:0 0 6px"></div>
    <p class="lbl">1 · הפרטים לקבלה ב-SUMIT</p>
    <div class="copybox">${esc(text)}</div>
    <div class="row" style="margin-top:10px"><button class="sbtn" data-a="copyRc">העתקה</button><button class="sbtn grey" data-a="openSumit">פתיחת SUMIT</button></div>
    ${d.withheld ? '<div class="sm mut" style="margin-top:8px">בקבלה רושמים את הסכום המלא. את הניכוי במקור מוסיפים כשורת תקבול "ניכוי במקור".</div>' : ''}
  </div>
  <div class="card"><p class="lbl">2 · אחרי ההפקה ב-SUMIT</p>
    ${field('מספר הקבלה', '<input type="tel" id="rc_no" dir="ltr" placeholder="למשל 1043">')}
    ${field('תאריך הקבלה', `<input type="date" id="rc_date" value="${d.date && d.date > r.issued_date ? d.date : today()}">`)}
    ${field('סכום הקבלה', `<input type="text" id="rc_amount" inputmode="decimal" dir="ltr" value="${sh(d.total)}">`)}
    ${field('קובץ הקבלה מ-SUMIT (לא חובה)', '<input type="file" id="rc_file" accept="application/pdf,image/*">')}
    <button class="pbtn" data-a="saveReceipt" data-v="${r.id}" style="width:100%">שמירת הקבלה</button>
  </div>`;
};

// ---------- הוצאות ----------
V.expense = () => {
  const e = ui.exp || (ui.exp = { expense_date: today(), category: L.EXPENSE_CATEGORIES[0], doc_type: 'tax_invoice_receipt', file: null, preview: null });
  return `${header('הוספת הוצאה')}
  <label class="card" style="display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer;text-align:center">
    ${e.preview ? `<img src="${e.preview}" alt="" style="max-width:100%;max-height:260px;border-radius:12px">` : `<span style="color:var(--acc)">${I.camera}</span><b>צילום החשבונית / הקבלה</b><span class="sm mut">או בחירה מהגלריה</span>`}
    <input type="file" id="exp_file" accept="image/*,application/pdf" style="display:none">
  </label>
  <div class="card">
    ${field('סכום', `<input type="text" id="exp_amount" inputmode="decimal" dir="ltr" value="${esc(e.amount || '')}">`)}
    ${field('ממי (שם העסק)', `<input type="text" id="exp_supplier" value="${esc(e.supplier || '')}">`)}
    ${field('תאריך', `<input type="date" id="exp_date" value="${e.expense_date}">`)}
    <p class="lbl">קטגוריה</p><div class="chips">${L.EXPENSE_CATEGORIES.map((c) => `<button class="chip ${e.category === c ? 'on' : ''}" data-a="expCat" data-v="${c}">${c}</button>`).join('')}</div>
    <p class="lbl" style="margin-top:14px">סוג המסמך</p><div class="chips">${Object.entries(L.DOC_TYPES).map(([k, v]) => `<button class="chip ${e.doc_type === k ? 'on' : ''}" data-a="expDoc" data-v="${k}">${v}</button>`).join('')}</div>
    <div style="margin-top:14px">${field('הערה (לא חובה)', `<input type="text" id="exp_note" value="${esc(e.note || '')}">`)}</div>
  </div>
  <button class="pbtn" data-a="saveExpense">שמירה</button>`;
};
V.expenses = () => {
  const y = String(ui.year);
  const list = D.expenses.filter((e) => e.expense_date.startsWith(y));
  return `${header('הוצאות', `סה״כ ${ui.year}: ${fmt(list.reduce((s, e) => s + e.amount, 0))}`, yearPick())}
  <button class="pbtn" data-a="newExpense">הוספת הוצאה</button>
  ${list.length ? `<div class="card" style="padding:4px 16px">${list.map((e) => `<button class="wrow" data-a="expSheet" data-v="${e.id}" style="width:100%;background:none;border:0;text-align:start"><span class="sp"><b style="font-weight:600">${esc(e.supplier || e.category)}</b><span class="sm mut" style="display:block">${dmy(e.expense_date)} · ${esc(e.category)} · ${L.DOC_TYPES[e.doc_type]}${e.file_path ? ' · 📎' : ''}</span></span><b>${fmt(e.amount)}</b></button>`).join('')}</div>` : empty('אין הוצאות בשנה הזו')}`;
};

// ---------- דוחות ----------
V.pnl = () => {
  const pl = L.profitAndLoss(D, ui.year);
  const max = Math.max(1, ...pl.months.map((m) => Math.max(m.income, m.expenses)));
  return `<div class="head"><div class="sp"><h1>רווח והפסד</h1><div class="s13 mut">הכנסה לפי קבלות שהופקו</div></div>${yearPick()}</div>
  <div class="hero"><div class="s13" style="opacity:.9">רווח ${ui.year}</div><div class="big">${fmt(pl.profit)}</div><div class="row" style="font-size:14px;opacity:.9"><span class="sp">הכנסות ${fmt(pl.income)}</span><span>הוצאות ${fmt(pl.expenses)}</span></div></div>
  <div class="card"><h2>הכנסות לפי חודש</h2><div class="bars">${pl.months.map((m, i) => `<div class="bar"><i style="height:${Math.round((m.income / max) * 100)}px"></i>${i + 1}</div>`).join('')}</div></div>
  <div class="card"><div class="row"><h2 class="sp">הוצאות לפי סוג</h2><button class="linkbtn" data-a="go" data-v="expenses">לכל ההוצאות</button></div>
    ${pl.categories.map((c) => `<div class="li"><span>${esc(c.name)}</span><span>${fmt(c.amount)}</span></div><div class="track"><i style="width:${Math.round((c.amount / pl.expenses) * 100)}%"></i></div>`).join('') || '<div class="s13 mut">אין הוצאות</div>'}</div>
  <button class="pbtn" data-a="go" data-v="annual">הדוח השנתי ותקרת עוסק פטור</button>
  ${nav('pnl')}`;
};

V.annual = () => {
  const y = ui.year;
  const s = L.annualSummary(D, y);
  const micro = D.profile?.micro_business;
  const better = s.microBetterBy > 0 ? 'micro' : 'regular';
  const paidProviders = [...new Set(D.payments.filter((p) => p.received_date.startsWith(String(y))).map((p) => D.requests.find((r) => r.id === p.request_id)?.provider_id).filter(Boolean))];
  const pct = Math.round(s.ceilingUsed * 100);
  return `${header(`דוחות שנתיים ${y}`, '', yearPick())}
  ${s.paidWithoutReceipt ? `<div class="banner warn">${s.paidWithoutReceipt} תשלומים עוד בלי קבלה – הם לא נספרים במחזור עד שתופק קבלה.</div>` : ''}
  <div class="card"><div class="row"><b class="sp">תקרת עוסק פטור</b><span class="s13" style="font-weight:600;color:${pct >= 80 ? 'var(--sub)' : 'var(--mut)'}">${pct}%</span></div>
    <div class="meter"><i style="width:${Math.min(100, pct)}%"></i></div><div class="sm mut">${fmt(s.turnover)} מתוך ${fmt(s.ceiling.amount)}${s.ceiling.known ? '' : ` · התקרה לשנה הזו עוד לא עודכנה באפליקציה (מוצגת של ${s.ceiling.basedOn})`}</div></div>
  <div class="card"><h2>הצהרה שנתית למע״מ</h2><div class="f"><span>מחזור עסקאות ${y}</span><b>${fmt(s.turnover)}</b></div><div class="f"><span>מספר קבלות</span><span>${s.receiptsCount}</span></div><div class="sm mut" style="margin-top:6px">מגישים עד 31 בינואר ${y + 1} באתר רשות המסים (או באמצעות מייצג).</div></div>
  <div class="card"><div class="row"><h2 class="sp">דוח שנתי למס הכנסה</h2><button class="ib" data-a="microInfo" aria-label="הסבר">${I.info}</button></div>
    <div class="opt ${better === 'regular' ? 'on' : ''}" style="margin-bottom:8px"><span class="sp"><b style="font-weight:600">מסלול רגיל</b><span class="sm mut" style="display:block">הכנסות פחות הוצאות בפועל (${fmt(s.expenses)})</span></span><b>${fmt(s.regularTaxable)}</b></div>
    <div class="opt ${better === 'micro' ? 'on' : ''}"><span class="sp"><b style="font-weight:600">עסק זעיר · ניכוי 30%</b><span class="sm mut" style="display:block">ניכוי קבוע של ${fmt(s.microDeduction)}, בלי צורך בהוצאות</span></span><b>${fmt(s.microTaxable)}</b></div>
    <div class="sm" style="margin-top:8px;color:var(--acc2)">הכנסה חייבת נמוכה יותר ב${better === 'micro' ? 'מסלול עסק זעיר' : 'מסלול הרגיל'} – בהפרש של ${fmt(Math.abs(s.microBetterBy))}.${micro == null ? ' כדאי לבדוק עם רואה חשבון אם את רשומה כעסק זעיר.' : ''}</div></div>
  <div class="card"><h2>ניכוי מס במקור ואישורים (טופס 857)</h2>
    ${paidProviders.map((pid) => { const p = prov(pid); const w = s.withholding.find((x) => x.providerId === pid); const cert = D.certs.find((c) => c.provider_id === pid && c.year === y);
      return `<div class="row" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="sp s13"><b style="font-weight:600">${esc(p?.name)}</b><span class="sm mut" style="display:block">${w ? `נוכה ${fmt(w.amount)}` : 'לא נוכה מס'} · ${cert ? 'אישור התקבל ✓' : 'אין אישור'}</span></span>${cert ? (cert.file_path ? `<button class="sbtn grey" data-a="openFile" data-v="${esc(cert.file_path)}">הצגה</button>` : '') : `<button class="sbtn grey" data-a="certWA" data-v="${pid}">בקשה</button><button class="sbtn grey" data-a="certSheet" data-v="${pid}">התקבל</button>`}</div>`; }).join('') || '<div class="s13 mut">אין תשלומים בשנה הזו</div>'}
    <div class="sm mut" style="margin-top:8px">כדאי לבקש אישור מכל ספק גם אם לא נוכה מס, כדי לוודא.</div></div>
  <button class="pbtn" data-a="exportXlsx">קובץ Excel לרואה החשבון</button>
  <div class="sm mut" style="text-align:center">המידע כאן מסייע ואינו ייעוץ מס. את הדוחות כדאי לבדוק עם רואה חשבון או יועץ מס.</div>`;
};

// ---------- הגדרות ----------
V.settings = () => {
  const p = D.profile;
  const item = (v, t, s) => `<button class="fold" data-a="go" data-v="${v}"><span><b style="font-weight:600">${t}</b><span class="sm mut" style="display:block">${s}</span></span>${I.left}</button>`;
  return `${header('הגדרות')}
  ${item('profile', 'הפרטים שלי', esc(p?.full_name || ''))}
  ${item('providers', 'ספקים, סוגי אימונים ומחירון', `${D.providers.length} ספקים`)}
  ${item('schedule', 'הלוח השבועי הקבוע', `${D.schedule.length} שיעורים בשבוע`)}
  ${item('reminder', 'תזכורת יומית', p?.reminder_enabled ? `${hhmm(p.reminder_time)} · ${(p.reminder_days || []).map((d) => DAYS_SHORT[d]).join(' ')}` : 'כבויה')}
  ${item('import', 'ייבוא מהגרסה הקודמת', 'מקובץ גיבוי של היומן הישן')}
  <button class="fold" data-a="backup"><span><b style="font-weight:600">גיבוי כל הנתונים</b><span class="sm mut" style="display:block">קובץ לשמירה בדרייב או במייל · מומלץ פעם בחודש</span></span>${I.left}</button>
  <button class="gbtn" data-a="askSignOut" style="margin-top:10px">יציאה מהחשבון</button>
  <div class="sm mut" style="text-align:center">${esc(api.getSession()?.user?.email || '')}</div>`;
};

V.providers = () => `${header('ספקים ומחירון')}
  <button class="pbtn" data-a="provSheet">הוספת ספק</button>
  ${D.providers.map((p) => `<button class="card" data-a="go" data-v="provider|${p.id}" style="border:0;text-align:start;width:100%;display:block;${p.is_active ? '' : 'opacity:.55'}">
    <div class="row"><b class="sp">${esc(p.name)}</b>${p.is_active ? '' : '<span class="pill">לא פעיל</span>'}</div>
    ${typesOf(p.id, true).map((t) => { const c = L.priceAt(D.prices, t.id, today()); return `<div class="li"><span>${esc(t.name)}${t.is_active ? '' : ' (לא פעיל)'}</span><span style="${c == null ? 'color:var(--bad)' : ''}">${c == null ? 'אין מחיר' : fmt(c)}</span></div>`; }).join('') || '<div class="sm mut">אין סוגי אימון</div>'}</button>`).join('') || empty('עוד אין ספקים')}`;

V.provider = () => {
  const p = prov(P.id);
  if (!p) return `${header('ספק')}${empty('לא נמצא')}`;
  return `${header(p.name)}
  <div class="card">
    ${field('שם', `<input type="text" id="pv_name" value="${esc(p.name)}">`)}
    ${field('איש קשר', `<input type="text" id="pv_contact" value="${esc(p.contact_name)}">`)}
    ${field('טלפון לוואטסאפ', `<input type="tel" id="pv_phone" dir="ltr" value="${esc(p.contact_phone)}">`)}
    ${field('מייל לדרישות', `<input type="email" id="pv_email" dir="ltr" value="${esc(p.email)}">`)}
    <div class="row"><button class="pbtn" data-a="saveProvider" data-v="${p.id}">שמירה</button><button class="gbtn" data-a="toggleProvider" data-v="${p.id}">${p.is_active ? 'השבתה' : 'הפעלה'}</button></div>
  </div>
  <div class="row"><h2 class="sp" style="margin:6px 0 0">סוגי אימון ומחירים</h2><button class="sbtn" data-a="typeSheet" data-v="${p.id}">הוספת סוג</button></div>
  ${typesOf(p.id, true).map((t) => { const hist = D.prices.filter((x) => x.workout_type_id === t.id).sort((a, b) => b.valid_from.localeCompare(a.valid_from));
    return `<div class="card" style="${t.is_active ? '' : 'opacity:.6'}"><div class="row"><b class="sp">${esc(t.name)}</b><button class="sbtn grey" data-a="priceSheet" data-v="${t.id}">שינוי מחיר</button></div>
    ${hist.map((h, i) => `<div class="li"><span>${i === 0 && h.valid_from <= today() ? 'בתוקף מ-' : h.valid_from > today() ? 'יחול מ-' : 'מ-'}${dmy(h.valid_from)}</span><span>${fmt(h.amount)}</span></div>`).join('') || '<div class="sm" style="color:var(--bad)">אין מחיר</div>'}
    <button class="linkbtn" data-a="toggleType" data-v="${t.id}">${t.is_active ? 'השבתת הסוג' : 'הפעלת הסוג'}</button></div>`; }).join('') || empty('אין סוגי אימון')}`;
};

V.schedule = () => `${header('הלוח השבועי הקבוע', 'משמש לרישום מהיר ולבדיקה שלא נשכח שיעור')}
  <button class="pbtn" data-a="slotSheet">הוספת שיעור קבוע</button>
  ${DAYS.map((d, i) => { const s = D.schedule.filter((x) => x.weekday === i); return s.length ? `<p class="day">יום ${d}</p><div class="card" style="padding:4px 16px">${s.map((x) => `<div class="wrow"><b dir="ltr" style="font-weight:600;min-width:44px">${hhmm(x.start_time)}</b><span class="sp s13">${esc(slotLabel(x.workout_type_id))}</span><button class="ib" data-a="askDelSlot" data-v="${x.id}" aria-label="מחיקה" style="color:var(--bad)">✕</button></div>`).join('')}</div>` : ''; }).join('') || empty('הלוח ריק')}`;

V.reminder = () => {
  const p = D.profile;
  const r = ui.rem || (ui.rem = { on: p.reminder_enabled, time: hhmm(p.reminder_time), days: [...(p.reminder_days || [])] });
  return `${header('תזכורת יומית')}
  <div class="card">
    <button class="opt ${r.on ? 'on' : ''}" data-a="remToggle"><span class="box">${r.on ? '✓' : ''}</span><span class="sp">להזכיר לי לרשום את האימונים</span></button>
    ${r.on ? `<div style="margin-top:14px">${field('שעה', `<input type="time" id="rem_time" value="${r.time}">`)}</div>
    <p class="lbl">ימים</p><div class="chips">${DAYS_SHORT.map((d, i) => `<button class="chip ${r.days.includes(i) ? 'on' : ''}" data-a="remDay" data-v="${i}">${d}</button>`).join('')}</div>` : ''}
  </div>
  <div class="notif"><div class="h">BALANZ · ${r.time}</div><b>${esc(L.reminderTitle(p.full_name))}</b><p>הקשי לרישום מהיר מהלוח הקבוע</p></div>
  <button class="pbtn" data-a="saveReminder">שמירה</button>
  ${A?.scheduleDaily ? '' : '<div class="sm mut" style="text-align:center">התזכורת פועלת באפליקציה שמותקנת בטלפון.</div>'}`;
};

V.import = () => {
  const im = ui.imp;
  return `${header('ייבוא מהגרסה הקודמת')}
  <div class="card"><div class="s13" style="line-height:1.6">ביומן הישן: הגדרות ← גיבוי ← ייצוא. את הקובץ שנוצר בוחרים כאן. ספקים וסוגים שכבר קיימים (באותו שם) לא ייכפלו.</div>
    <input type="file" id="imp_file" accept="application/json,.json" style="margin-top:12px"></div>
  ${im ? `<div class="card"><h2>בקובץ</h2><div class="f"><span>ספקים</span><b>${im.providers.length}</b></div><div class="f"><span>סוגי אימון</span><b>${im.workoutTypes.length}</b></div><div class="f"><span>אימונים</span><b>${im.workouts.length}</b></div>
    <div class="sm mut" style="margin-top:8px">בגרסה הקודמת לא היו מחירים – אחרי הייבוא צריך להוסיף מחיר לכל סוג.</div></div>
    <button class="pbtn" data-a="doImport" ${ui.importing ? 'disabled' : ''}>${ui.importing ? `<span class="spin"></span> ${esc(ui.importing)}` : 'ייבוא'}</button>` : ''}`;
};

// ---------- ציור ----------
function render() {
  if (!isConfigured()) { $app.innerHTML = V.setup(); return; }
  if (!api.getSession()) { $app.innerHTML = V.login(); return; }
  if (!D || !D.loadedAt) { $app.innerHTML = '<div class="center"><span class="spin dark"></span></div>'; return; }
  if (!D.profile?.onboarded) { $app.innerHTML = V.profile(); return; }
  const v = stack.at(-1);
  P = params.at(-1) || {};
  $app.innerHTML = (V[v] || V.home)();
}

// ---------- פעולות ----------
const act = {
  back, closeSheet,
  tab: (v) => tab(v),
  go: (v) => { const [s, x] = v.split('|'); if (s === 'add') ui.w = null; go(s, x ? (['close', 'req'].includes(s) ? { month: x } : { id: x }) : {}); },
  plusMenu: () => openSheet(`<h2>מה להוסיף?</h2><div style="display:flex;flex-direction:column;gap:10px">
    <button class="opt" data-a="plusGo" data-v="add"><span style="color:var(--acc)">${I.dumbbell}</span><span class="sp"><b style="font-weight:600">אימון חדש</b><span class="sm mut" style="display:block">רישום שיעור שהתקיים</span></span></button>
    <button class="opt" data-a="plusGo" data-v="expense"><span style="color:var(--acc)">${I.camera}</span><span class="sp"><b style="font-weight:600">צילום הוצאה</b><span class="sm mut" style="display:block">חשבונית או קבלה מספק</span></span></button></div>`),
  plusGo: (v) => { closeSheet(); if (v === 'add') ui.w = null; if (v === 'expense') ui.exp = null; go(v); },

  saveConfig: () => {
    const url = val('cfg_url'); const key = val('cfg_key').replace(/\s+/g, '');
    if (!/^https?:\/\/[\w.-]+(:\d+)?\/?$/.test(url)) { toast('הכתובת צריכה להיראות כך: http://100.x.x.x:8000'); return; }
    if (!key) { toast('חסר מפתח'); return; }
    saveConfig(url, key); location.reload();
  },

  // התחברות
  sendCode: async () => {
    const email = (document.getElementById('email')?.value ?? ui.login.email).trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast('כתובת המייל לא תקינה'); return; }
    try { await api.sendCode(email); ui.login = { email, step: 'code' }; render(); toast('הקוד נשלח למייל', true); } catch (e) { toast(e.status === 429 ? 'נשלחו יותר מדי קודים. נסי שוב בעוד דקה.' : L.errorText(e)); }
  },
  verifyCode: async () => {
    const code = document.getElementById('otp').value.replace(/\D/g, '');
    if (code.length < 6) { toast('צריך את כל הספרות מהמייל'); return; }
    try { await api.verifyCode(ui.login.email, code); } catch (e) { toast(e.status === 0 ? L.errorText(e) : 'הקוד שגוי או שפג תוקפו'); return; }
    await start();
  },
  loginBack: () => { ui.login.step = 'email'; render(); },
  askSignOut: () => { const q = api.outbox().length; confirmSheet('יציאה מהחשבון', q ? `<b style="color:var(--bad)">${q} אימונים עוד לא נשלחו לשרת ויימחקו.</b> כדאי להתחבר לאינטרנט קודם.` : 'הנתונים שמורים בשרת ויחזרו בכניסה הבאה.', 'signOut', '', q > 0); },
  signOut: async () => { closeSheet(); await api.signOut(); D = null; ui.login = { email: '', step: 'email' }; tab('home'); },

  // פרופיל
  pfMicro: (v) => { ui.pfMicro = v === 'null' ? null : v === 'true'; const keep = readProfileForm(); render(); fillProfileForm(keep); },
  microInfo: () => infoSheet('עסק זעיר – ניכוי 30%', 'עוסק עם הכנסה שנתית קטנה יכול להירשם במס הכנסה כ״עסק זעיר״. במסלול הזה מנכים באופן קבוע 30% מההכנסה כהוצאות, בלי צורך להציג קבלות על הוצאות, והדוח השנתי פשוט יותר.<br><br>אם ההוצאות בפועל גבוהות מ-30% – המסלול הרגיל משתלם יותר. האפליקציה מחשבת את שתי האפשרויות.<br><br>את ההצטרפות למסלול ואת התנאים העדכניים כדאי לבדוק עם רואה חשבון.'),
  saveProfile: async () => {
    const f = readProfileForm();
    if (!f.full_name) { toast('צריך שם מלא'); return; }
    const terms = Number(f.terms);
    if (!Number.isInteger(terms) || terms < 0 || terms > 120) { toast('ימים לתשלום: מספר בין 0 ל-120'); return; }
    const first = !D.profile?.onboarded;
    const patch = { full_name: f.full_name, business_id: f.business_id, phone: f.phone, bank_details: f.bank_details, payment_terms_days: terms, onboarded: true, micro_business: ui.pfMicro === undefined ? (D.profile?.micro_business ?? null) : ui.pfMicro };
    if (await run(() => api.update('profiles', { user_id: api.userId() }, patch), ['profile'], 'נשמר ✓')) {
      ui.pfMicro = undefined;
      if (first) { scheduleReminder(); tab('home'); go('providers'); } else back();
    }
  },

  // אימון
  slotPick: (v) => { const [t, type] = v.split('|'); const w = ui.w; w.start_time = t; w.workout_type_id = type; w.provider_id = typ(type).provider_id; render(); },
  wDate: (v) => { ui.w.workout_date = v; render(); },
  wTime: (v) => { ui.w.start_time = v; render(); },
  wProv: (v) => { ui.w.provider_id = v; ui.w.workout_type_id = typesOf(v)[0]?.id || null; render(); },
  wType: (v) => { ui.w.workout_type_id = v; render(); },
  wSub: (v) => { ui.w.sub = v === '1'; render(); },
  wSched: () => { ui.w.addToSched = !ui.w.addToSched; render(); },
  saveWorkout: () => checkAndSave(),
  commitWorkout: () => commitWorkout(),
  useSlot: (v) => { ui.w.workout_type_id = v; ui.w.provider_id = typ(v).provider_id; commitWorkout(); },
  editWorkout: (id) => { ui.w = null; go('add', { id }); },
  askDelWorkout: () => confirmSheet('מחיקת אימון', `למחוק את האימון של ${shortDate(ui.w.workout_date)} ב-${ui.w.start_time}?`, 'delWorkout', ui.w.id, true),
  delWorkout: async (id) => {
    closeSheet();
    if (!navigator.onLine) { api.queueWorkout('delete', { id }); ui.w = null; back(); toast('יימחק כשיהיה אינטרנט', true); return; }
    if (await run(() => api.remove('workouts', { id }), ['workouts'], 'נמחק')) { ui.w = null; back(); }
  },

  // רשימה
  listMonth: (v) => { ui.listMonth = L.shiftMonth(ui.listMonth, Number(v)); ui.filter = 'all'; render(); },
  filter: (v) => { ui.filter = v; render(); },
  lessonsWA: () => {
    const m = ui.listMonth; const data = dataWithQueue();
    const pids = ui.filter === 'all' ? [...new Set(data.workouts.filter((w) => L.inMonth(w.workout_date, m)).map((w) => w.provider_id))] : [ui.filter];
    const sel = pids.map((id) => ({ providerId: id, typeIds: typesOf(id, true).map((t) => t.id) }));
    previewWA('פירוט שיעורים', L.lessonsDetailText(data, m, sel), null, pids.length === 1 ? prov(pids[0])?.contact_phone : '');
  },

  // סגירה
  closeMonth: (v) => { params[params.length - 1] = { month: L.shiftMonth(P.month || L.shiftMonth(thisMonth(), -1), Number(v)) }; render(); },
  missAdd: async (v) => {
    const [date, t, type] = v.split('|');
    await run(() => api.insert('workouts', { workout_date: date, start_time: t, workout_type_id: type, provider_id: typ(type).provider_id, performed_by: 'self' }), ['workouts'], `נוסף ${shortDate(date)} ${t}`);
  },
  missSkip: (v) => { const [date, t] = v.split('|'); run(() => api.insert('slot_skips', { skip_date: date, start_time: t }), ['skips'], 'סומן שלא התקיים'); },
  askClose: (m) => confirmSheet(`סגירת ${monthLabel(m)}`, 'ייווצרו דרישות תשלום לכל הספקים לפי המחירון. אחרי הסגירה אי אפשר לשנות אימונים בחודש הזה (אלא אם פותחים אותו מחדש לפני שמתקבל תשלום).', 'doClose', m),
  doClose: async (m) => { closeSheet(); if (await run(() => api.rpc('close_month', { p_month: m }), ['closes', 'requests'], 'החודש נסגר ✓')) { stack.pop(); params.pop(); go('req', { month: m }); } },
  askReopen: (m) => confirmSheet('פתיחת החודש מחדש', 'דרישות התשלום של החודש יימחקו, ואפשר יהיה לתקן אימונים ולסגור שוב. אם כבר שלחת דרישות – כדאי לעדכן את הספקים.', 'doReopen', m, true),
  doReopen: async (m) => { closeSheet(); await run(() => api.rpc('reopen_month', { p_month: m }), ['closes', 'requests'], 'החודש נפתח'); },

  // דרישות
  reqWA: (id) => { const r = D.requests.find((x) => x.id === id); const p = prov(r.provider_id); previewWA(`דרישת תשלום · ${p.name}`, L.requestText(r, p, D.profile), () => markSent(r.id, 'whatsapp'), p.contact_phone); },
  reqMail: (id) => {
    const r = D.requests.find((x) => x.id === id); const p = prov(r.provider_id);
    openExternal(`mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent(`דרישת תשלום ${r.number} – ${monthLabel(r.month)}`)}&body=${encodeURIComponent(L.requestText(r, p, D.profile).replace(/\*/g, ''))}`);
    markSent(r.id, 'email');
  },
  reqPdf: async (id) => {
    const r = D.requests.find((x) => x.id === id); const p = prov(r.provider_id);
    toast('מכין PDF…');
    try { await shareFile(requestPdf(r, p, D.profile, dataWithQueue()), `דרישת תשלום ${r.number} ${p.name}.pdf`, 'application/pdf'); } catch (e) { console.error(e); toast('לא הצלחתי ליצור PDF'); }
  },
  reqLessons: (id) => { const r = D.requests.find((x) => x.id === id); const p = prov(r.provider_id); previewWA(`פירוט שיעורים · ${p.name}`, L.lessonsDetailText(dataWithQueue(), r.month, [{ providerId: p.id, typeIds: typesOf(p.id, true).map((t) => t.id) }]), null, p.contact_phone); },
  markSent: (id) => markSent(id, 'other'),
  waGo: () => { const t = document.getElementById('waText').value; const after = waAfter; closeSheet(); openWA(t, waPhone); if (after) after(); },
  waCopy: () => copyText(document.getElementById('waText').value),

  // כספים
  payFilter: (v) => { ui.payFilter = v; render(); },
  paySheet: (id) => { paySheet(id); updateWhHint(); },
  payMethod: (v) => { ui.pay.method = v; document.querySelectorAll('#payMethods .chip').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); },
  whFill: (v) => { document.getElementById('pay_wh').value = sh(Number(v)); },
  savePay: async () => {
    const amount = L.parseShekels(document.getElementById('pay_amount').value);
    const whText = document.getElementById('pay_wh').value.trim();
    const withholding = !whText || Number(whText.replace(/[^\d.]/g, '')) === 0 ? 0 : L.parseShekels(whText);
    const date = document.getElementById('pay_date').value;
    if (!amount) { toast('סכום לא תקין'); return; }
    if (withholding === null) { toast('סכום הניכוי לא תקין'); return; }
    if (!date) { toast('צריך תאריך'); return; }
    closeSheet();
    await run(() => api.insert('payments', { request_id: ui.pay.id, received_date: date, amount, withholding, method: ui.pay.method }), ['payments', 'requests'], 'התשלום נרשם ✓');
    const r = D.requests.find((x) => x.id === ui.pay.id);
    if (r?.status === 'paid') toast('שולם במלואו – אפשר להפיק קבלה', true);
  },
  askDelPay: (id) => confirmSheet('מחיקת תשלום', 'למחוק את רישום התשלום?', 'delPay', id, true),
  delPay: (id) => { closeSheet(); run(() => api.remove('payments', { id }), ['payments', 'requests'], 'נמחק'); },
  remindWA: (id) => { const r = D.requests.find((x) => x.id === id); const p = prov(r.provider_id); previewWA('תזכורת תשלום', L.reminderPaymentText(r, p, D.profile), null, p.contact_phone); },

  // קבלה
  copyRc: () => copyText(ui.rcText),
  openSumit: () => openExternal('https://app.sumit.co.il/'),
  saveReceipt: async (reqId) => {
    const no = document.getElementById('rc_no').value.trim();
    const date = document.getElementById('rc_date').value;
    const amount = L.parseShekels(document.getElementById('rc_amount').value);
    const file = document.getElementById('rc_file').files[0];
    if (!no) { toast('צריך את מספר הקבלה מ-SUMIT'); return; }
    if (!amount || !date) { toast('סכום או תאריך לא תקינים'); return; }
    toast('שומר…');
    let saved = null;
    const ok = await run(async () => {
      let file_path = null;
      if (file) { const b = await shrinkImage(file); file_path = await api.uploadFile(b, 'receipts', extOf(b, file)); }
      saved = await api.insert('receipts', { request_id: reqId, sumit_number: no, issued_date: date, amount, file_path });
    }, ['receipts', 'requests']);
    if (!ok) return;
    stack.pop(); params.pop(); P = params.at(-1);
    if (stack.at(-1) !== 'reqd') { stack.push('reqd'); params.push({ id: reqId }); P = { id: reqId }; }
    render();
    sendReceipt(saved, file);
  },
  receiptWA: (id) => sendReceipt(D.receipts.find((x) => x.id === id)),
  openFile: async (path) => { try { openExternal(await api.fileUrl(path)); } catch (e) { toast(L.errorText(e)); } },

  // הוצאות
  newExpense: () => { ui.exp = null; go('expense'); },
  expCat: (v) => { keepExp(); ui.exp.category = v; render(); },
  expDoc: (v) => { keepExp(); ui.exp.doc_type = v; render(); },
  saveExpense: async () => {
    keepExp();
    const e = ui.exp;
    const amount = L.parseShekels(e.amount);
    if (!amount) { toast('סכום לא תקין'); return; }
    if (!e.supplier) { toast('צריך את שם העסק שממנו קנית'); return; }
    if (!e.expense_date) { toast('צריך תאריך'); return; }
    toast('שומר…');
    const ok = await run(async () => {
      let file_path = null;
      if (e.file) file_path = await api.uploadFile(e.file, 'expenses', extOf(e.file));
      await api.insert('expenses', { expense_date: e.expense_date, supplier: e.supplier.trim(), category: e.category, doc_type: e.doc_type, amount, file_path, note: (e.note || '').trim() });
    }, ['expenses'], 'ההוצאה נשמרה ✓');
    if (ok) { ui.exp = null; back(); }
  },
  expSheet: (id) => {
    const e = D.expenses.find((x) => x.id === id);
    openSheet(`<h2>${esc(e.supplier || e.category)}</h2><div class="f"><span>סכום</span><b>${fmt(e.amount)}</b></div><div class="f"><span>תאריך</span><span>${dmy(e.expense_date)}</span></div><div class="f"><span>קטגוריה</span><span>${esc(e.category)}</span></div><div class="f"><span>מסמך</span><span>${L.DOC_TYPES[e.doc_type]}</span></div>${e.note ? `<div class="f"><span>הערה</span><span>${esc(e.note)}</span></div>` : ''}
      <div class="row" style="margin-top:12px">${e.file_path ? `<button class="sbtn" data-a="openFile" data-v="${esc(e.file_path)}">הצגת הצילום</button>` : ''}<button class="sbtn grey" data-a="delExpense" data-v="${e.id}" style="color:var(--bad)">מחיקה</button></div>`);
  },
  delExpense: (id) => { closeSheet(); run(() => api.remove('expenses', { id }), ['expenses'], 'נמחק'); },

  // דוחות
  year: (v) => { ui.year = Number(v); render(); },
  certWA: (pid) => {
    const p = prov(pid); const y = ui.year; const w = L.annualSummary(D, y).withholding.find((x) => x.providerId === pid);
    const text = w ? L.certRequestText(p, y, w.amount, D.profile) : `היי, אשמח לקבל אישור ניכוי מס במקור (טופס 857) לשנת ${y}, גם אם לא נוכה מס, כדי לצרף לדוח השנתי. תודה!\n${(D.profile.full_name || '').split(' ')[0]}`;
    previewWA('בקשת אישור 857', text, null, p.contact_phone);
  },
  certSheet: (pid) => openSheet(`<h2>אישור 857 · ${esc(prov(pid).name)} · ${ui.year}</h2>${field('צילום או PDF של האישור (לא חובה)', '<input type="file" id="cert_file" accept="application/pdf,image/*">')}<button class="pbtn" data-a="saveCert" data-v="${pid}" style="width:100%">סימון שהתקבל</button>`),
  saveCert: async (pid) => {
    const file = document.getElementById('cert_file').files[0];
    closeSheet();
    await run(async () => {
      let file_path = null;
      if (file) { const b = await shrinkImage(file); file_path = await api.uploadFile(b, 'certs', extOf(b, file)); }
      await api.insert('withholding_certs', { provider_id: pid, year: ui.year, file_path, received_at: today() });
    }, ['certs'], 'נשמר ✓');
  },
  exportXlsx: async () => {
    try { await shareFile(accountantXlsx(D, ui.year, L.annualSummary(D, ui.year)), `דוח שנתי ${ui.year} ${D.profile.full_name}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (e) { console.error(e); toast('לא הצלחתי ליצור את הקובץ'); }
  },

  // ספקים
  provSheet: () => openSheet(`<h2>ספק חדש</h2>${field('שם הספק', '<input type="text" id="np_name" placeholder="למשל: ספייס אפרידר">')}${field('סוג אימון ראשון', '<input type="text" id="np_type" placeholder="למשל: סטודיו">')}${field('מחיר לשיעור', '<input type="text" id="np_price" inputmode="decimal" dir="ltr">')}${field('בתוקף מתאריך', `<input type="date" id="np_from" value="${today().slice(0, 4)}-01-01">`)}<button class="pbtn" data-a="addProvider" style="width:100%">הוספה</button>`),
  addProvider: async () => {
    const name = document.getElementById('np_name').value.trim(); const tname = document.getElementById('np_type').value.trim();
    const price = L.parseShekels(document.getElementById('np_price').value); const from = document.getElementById('np_from').value;
    if (!name || !tname) { toast('צריך שם ספק וסוג אימון'); return; }
    if (!price || !from) { toast('מחיר או תאריך לא תקינים'); return; }
    closeSheet();
    await run(async () => {
      const p = await api.insert('providers', { name });
      const t = await api.insert('workout_types', { provider_id: p.id, name: tname });
      await api.insert('prices', { workout_type_id: t.id, amount: price, valid_from: from });
    }, ['providers', 'types', 'prices'], 'הספק נוסף ✓');
  },
  saveProvider: (id) => {
    const patch = { name: val('pv_name'), contact_name: val('pv_contact'), contact_phone: val('pv_phone'), email: val('pv_email') };
    if (!patch.name) { toast('צריך שם'); return; }
    run(() => api.update('providers', { id }, patch), ['providers'], 'נשמר ✓');
  },
  toggleProvider: (id) => run(() => api.update('providers', { id }, { is_active: !prov(id).is_active }), ['providers']),
  typeSheet: (pid) => openSheet(`<h2>סוג אימון חדש</h2>${field('שם', '<input type="text" id="nt_name">')}${field('מחיר לשיעור', '<input type="text" id="nt_price" inputmode="decimal" dir="ltr">')}${field('בתוקף מתאריך', `<input type="date" id="nt_from" value="${today().slice(0, 4)}-01-01">`)}<button class="pbtn" data-a="addType" data-v="${pid}" style="width:100%">הוספה</button>`),
  addType: async (pid) => {
    const name = val('nt_name'); const price = L.parseShekels(val('nt_price')); const from = val('nt_from');
    if (!name || !price || !from) { toast('צריך שם, מחיר ותאריך'); return; }
    closeSheet();
    await run(async () => { const t = await api.insert('workout_types', { provider_id: pid, name }); await api.insert('prices', { workout_type_id: t.id, amount: price, valid_from: from }); }, ['types', 'prices'], 'נוסף ✓');
  },
  toggleType: (id) => run(() => api.update('workout_types', { id }, { is_active: !typ(id).is_active }), ['types']),
  priceSheet: (tid) => openSheet(`<h2>שינוי מחיר · ${esc(typ(tid).name)}</h2><div class="s13 mut" style="margin-bottom:10px">המחיר החדש יחול על אימונים מהתאריך שתבחרי. אימונים קודמים נשארים במחיר הקודם.</div>${field('מחיר חדש לשיעור', '<input type="text" id="pr_amount" inputmode="decimal" dir="ltr">')}${field('בתוקף מתאריך', `<input type="date" id="pr_from" value="${L.shiftMonth(thisMonth(), 1)}">`)}<button class="pbtn" data-a="addPrice" data-v="${tid}" style="width:100%">שמירה</button>`),
  addPrice: async (tid) => {
    const amount = L.parseShekels(val('pr_amount')); const from = val('pr_from');
    if (!amount || !from) { toast('מחיר או תאריך לא תקינים'); return; }
    const closedAfter = D.closes.some((c) => c.month >= L.monthOf(from));
    closeSheet();
    await run(() => api.upsert('prices', { workout_type_id: tid, amount, valid_from: from }, 'workout_type_id,valid_from'), ['prices'], closedAfter ? 'נשמר. חודשים שכבר נסגרו לא משתנים.' : 'המחיר עודכן ✓');
  },

  // לוח קבוע
  slotSheet: () => openSheet(`<h2>שיעור קבוע</h2><p class="lbl">יום</p><div class="chips" id="sl_days">${DAYS_SHORT.map((d, i) => `<button class="chip" data-a="slDay" data-v="${i}">${d}</button>`).join('')}</div>
    <div style="margin-top:12px">${field('שעה', '<input type="time" id="sl_time" value="18:00" max="23:00">')}</div>
    ${field('ספק וסוג', `<select id="sl_type">${activeProviders().map((p) => `<optgroup label="${esc(p.name)}">${typesOf(p.id).map((t) => `<option value="${t.id}">${esc(p.name)} · ${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}</select>`)}
    <button class="pbtn" data-a="addSlot" style="width:100%">הוספה</button>`),
  slDay: (v) => { const b = document.querySelector(`#sl_days [data-v="${v}"]`); b.classList.toggle('on'); },
  addSlot: async () => {
    const days = [...document.querySelectorAll('#sl_days .chip.on')].map((b) => Number(b.dataset.v));
    const t = val('sl_time'); const type = val('sl_type');
    if (!days.length || !t || !type) { toast('צריך לבחור יום, שעה וסוג'); return; }
    closeSheet();
    await run(() => api.insertMany('schedule_slots', days.map((d) => ({ weekday: d, start_time: t, workout_type_id: type }))), ['schedule'], 'נוסף ללוח ✓');
  },
  askDelSlot: (id) => confirmSheet('הסרה מהלוח', 'להסיר את השיעור הקבוע? אימונים שכבר נרשמו לא יימחקו.', 'delSlot', id, true),
  delSlot: (id) => { closeSheet(); run(() => api.remove('schedule_slots', { id }), ['schedule'], 'הוסר'); },

  // תזכורת
  remToggle: () => { ui.rem.time = val('rem_time') || ui.rem.time; ui.rem.on = !ui.rem.on; render(); },
  remDay: (v) => { ui.rem.time = val('rem_time') || ui.rem.time; const d = Number(v); const s = new Set(ui.rem.days); if (s.has(d)) s.delete(d); else s.add(d); ui.rem.days = [...s].sort(); render(); },
  saveReminder: async () => {
    const r = ui.rem; r.time = val('rem_time') || r.time;
    if (await run(() => api.update('profiles', { user_id: api.userId() }, { reminder_enabled: r.on, reminder_time: r.time, reminder_days: r.days }), ['profile'], 'נשמר ✓')) { scheduleReminder(); ui.rem = null; back(); }
  },

  // ייבוא
  doImport: () => doImport(),
  backup: async () => {
    try {
      D = await api.loadAll();
      const { loadedAt, ...data } = D;
      const json = JSON.stringify({ app: 'trainer-log-2', version: 1, exported_at: new Date().toISOString(), data }, null, 1);
      await shareFile(new Blob([json], { type: 'application/json' }), `גיבוי BALANZ ${today()}.json`, 'application/json');
    } catch (e) { toast(L.errorText(e)); }
  },
};

const val = (id) => (document.getElementById(id)?.value ?? '').trim();
function readProfileForm() { return { full_name: val('pf_name'), business_id: val('pf_bid'), phone: val('pf_phone'), bank_details: val('pf_bank'), terms: val('pf_terms') }; }
function fillProfileForm(f) { const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; }; set('pf_name', f.full_name); set('pf_bid', f.business_id); set('pf_phone', f.phone); set('pf_bank', f.bank_details); set('pf_terms', f.terms); }
function keepExp() { const e = ui.exp; if (!e || !document.getElementById('exp_amount')) return; e.amount = val('exp_amount'); e.supplier = val('exp_supplier'); e.expense_date = val('exp_date'); e.note = val('exp_note'); }

async function markSent(id, via) {
  const r = D.requests.find((x) => x.id === id);
  if (r?.sent_at) return;
  await run(() => api.update('payment_requests', { id }, { sent_at: new Date().toISOString(), sent_via: via }), ['requests']);
}
function sendReceipt(rc, file) {
  const r = D.requests.find((x) => x.id === rc.request_id); const p = prov(r.provider_id);
  openSheet(`<h2>הקבלה נשמרה ✓</h2><div class="s13" style="line-height:1.6;margin-bottom:12px">עכשיו לשלוח אותה ל${esc(p.name)}. ${rc.file_path ? 'אפשר לשתף את קובץ הקבלה, ולצרף הודעה.' : 'אם הורדת את הקבלה מ-SUMIT – אפשר לצרף אותה בוואטסאפ.'}</div>
    <div style="display:flex;flex-direction:column;gap:8px">${rc.file_path ? `<button class="pbtn" data-a="shareReceiptFile" data-v="${rc.id}">שיתוף קובץ הקבלה</button>` : ''}<button class="pbtn" data-a="receiptMsg" data-v="${rc.id}" style="background:#1FA855;box-shadow:none">הודעה בוואטסאפ</button><button class="gbtn" data-a="closeSheet" style="background:var(--bg)">אחר כך</button></div>`);
  ui.lastReceiptFile = file || null;
}
act.receiptMsg = (id) => { const rc = D.receipts.find((x) => x.id === id); const r = D.requests.find((x) => x.id === rc.request_id); const p = prov(r.provider_id); previewWA('שליחת קבלה', L.receiptSentText(rc, r, D.profile), null, p.contact_phone); };
act.shareReceiptFile = async (id) => {
  const rc = D.receipts.find((x) => x.id === id);
  try {
    let blob = ui.lastReceiptFile;
    if (!blob) { const res = await fetch(await api.fileUrl(rc.file_path)); blob = await res.blob(); }
    await shareFile(blob, `קבלה ${rc.sumit_number}.${rc.file_path.split('.').pop()}`, blob.type || 'application/pdf');
  } catch (e) { toast(L.errorText(e)); }
};

async function doImport() {
  const im = ui.imp; if (!im || ui.importing) return;
  ui.importing = 'מייבא ספקים…'; render();
  const provMap = new Map(); const typeMap = new Map();
  let added = 0; let skipped = 0;
  try {
    for (const p of im.providers) {
      const ex = D.providers.find((x) => x.name.trim() === p.name.trim());
      const row = ex || await api.insert('providers', { name: p.name.trim(), is_active: p.is_active !== false });
      provMap.set(p.id, row.id);
    }
    D = await api.loadAll(['providers']);
    for (const t of im.workoutTypes) {
      const pid = provMap.get(t.provider_id); if (!pid) continue;
      const ex = D.types.find((x) => x.provider_id === pid && x.name.trim() === t.name.trim());
      const row = ex || await api.insert('workout_types', { provider_id: pid, name: t.name.trim(), is_active: t.is_active !== false });
      typeMap.set(t.id, row.id);
    }
    const rows = im.workouts.map((w) => ({ workout_date: w.workout_date, start_time: hhmm(w.start_time), provider_id: provMap.get(w.provider_id), workout_type_id: typeMap.get(w.workout_type_id), performed_by: w.performed_by === 'substitute' ? 'substitute' : 'self', substitute_name: w.performed_by === 'substitute' ? (w.substitute_name || 'מחליפה') : null }))
      .filter((w) => w.provider_id && w.workout_type_id && w.start_time <= '23:00');
    for (let i = 0; i < rows.length; i++) {
      if (i % 20 === 0) { ui.importing = `מייבא אימונים ${i}/${rows.length}`; render(); }
      try { await api.insert('workouts', rows[i]); added++; } catch (e) { if (e.status === 0) throw e; skipped++; }
    }
    D = await api.loadAll();
    ui.imp = null; ui.importing = null;
    tab('home'); go('providers');
    infoSheet('הייבוא הסתיים', `נוספו ${added} אימונים${skipped ? `, ו-${skipped} דולגו (כבר קיימים, חופפים או בחודש סגור)` : ''}.<br><br>עכשיו צריך להוסיף מחיר לכל סוג אימון במחירון.`);
  } catch (e) {
    ui.importing = null; render(); toast(L.errorText(e));
  }
}

// ---------- אירועים ----------
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  if (el.dataset.a === 'closeSheet' && el.classList.contains('sheetback') && ev.target !== el) return;
  if (el.disabled) return;
  ev.preventDefault();
  const fn = act[el.dataset.a];
  if (fn) fn(el.dataset.v);
});
document.addEventListener('input', (ev) => {
  const k = ev.target.dataset?.w;
  if (k && ui.w) ui.w[k] = ev.target.value;
  if (ev.target.id === 'pay_amount') updateWhHint();
});
document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (ui.w && (t.dataset?.w === 'start_time' || t.dataset?.w === 'workout_date') && t.value) { ui.w[t.dataset.w] = t.value; render(); return; }
  if (t.id === 'exp_file' && t.files[0]) {
    keepExp();
    const f = t.files[0];
    const b = await shrinkImage(f);
    keepExp(); // ייתכן שהקלידה בזמן שהתמונה עובדה
    ui.exp.file = b; ui.exp.preview = b.type.startsWith('image/') ? URL.createObjectURL(b) : null;
    if (!ui.exp.preview) toast(`צורף ${f.name}`, true);
    render();
  }
  if (t.id === 'imp_file' && t.files[0]) {
    try {
      const j = JSON.parse(await t.files[0].text());
      const d = j.data || j;
      if (!Array.isArray(d.providers) || !Array.isArray(d.workouts)) throw new Error('bad');
      ui.imp = { providers: d.providers, workoutTypes: d.workoutTypes || [], workouts: d.workouts };
      render();
    } catch { toast('הקובץ לא נראה כמו גיבוי של היומן'); }
  }
});
window.addEventListener('online', async () => { const r = await api.flushOutbox(); if (r.sent) toast(`נשלחו ${r.sent} אימונים שנשמרו בלי רשת ✓`, true); reportFailed(r.failed); reload(); });
window.addEventListener('offline', () => toast('אין אינטרנט · אפשר להמשיך לרשום אימונים'));
function reportFailed(failed) {
  if (!failed?.length) return;
  infoSheet('חלק מהאימונים לא נשמרו', failed.map((f) => `${shortDate(f.row.workout_date || '')} ${f.row.start_time || ''}: ${L.errorText(f.error)}`).join('<br>'));
}

// ---------- הפעלה ----------
async function start() {
  render();
  if (!isConfigured() || !api.getSession()) return;
  try {
    D = await api.loadAll();
    if (!D.profile) { await api.upsert('profiles', { user_id: api.userId() }, 'user_id'); D = await api.loadAll(['profile']); }
    const r = await api.flushOutbox();
    if (r.sent || r.failed.length) { D = await api.loadAll(['workouts']); reportFailed(r.failed); }
    scheduleReminder();
  } catch (e) {
    if (e.status === 401) { D = null; } else if (!D) { $app.innerHTML = `<div class="center"><div class="card" style="text-align:center"><b>${L.errorText(e)}</b><br><button class="pbtn" style="margin-top:12px" onclick="location.reload()">נסיון חוזר</button></div></div>`; return; } else toast(L.errorText(e));
  }
  render();
  // פתיחה מתוך התראת התזכורת
  if (location.hash === '#add') { ui.w = null; go('add'); }
}
window.__app = { get D() { return D; }, ui, go, tab, render, toast, openAdd: () => { closeSheet(); ui.w = null; tab('home'); go('add'); } };
start();
