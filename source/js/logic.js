// לוגיקה טהורה של האפליקציה: תאריכים, כסף, מחירון, חיוב, בדיקות מול הלוח, הודעות, דוחות.
// ללא תלות בשרת או במסך – נבדקת ב-Node (tests/unit.test.mjs).
// כל הסכומים באגורות (מספר שלם).

export const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const DAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

/** תקרת מחזור לעוסק פטור לפי שנה (₪). שנה לא מוכרת – האחרונה הידועה. */
export const EXEMPT_CEILING = { 2025: 120000, 2026: 122833 };
export const ceilingFor = (year) => {
  if (EXEMPT_CEILING[year]) return { amount: EXEMPT_CEILING[year] * 100, known: true };
  const last = Math.max(...Object.keys(EXEMPT_CEILING).map(Number));
  return { amount: EXEMPT_CEILING[last] * 100, known: false, basedOn: last };
};
export const MICRO_RATE = 0.30;

export const EXPENSE_CATEGORIES = ['נסיעות ודלק', 'ציוד ואביזרים', 'השתלמויות', 'טלפון ואינטרנט', 'ביטוחים', 'פרסום', 'אחר'];
export const DOC_TYPES = { tax_invoice: 'חשבונית מס', receipt: 'קבלה', tax_invoice_receipt: 'חשבונית מס/קבלה', other: 'אחר' };
export const PAY_METHODS = { transfer: 'העברה בנקאית', bit: 'ביט', cash: 'מזומן', check: 'צ׳ק', card: 'אשראי', other: 'אחר' };

// ---------- כסף ----------
/** 183000 → "1,830 ₪", 183050 → "1,830.50 ₪" */
export function fmt(agorot) {
  const neg = agorot < 0;
  const a = Math.abs(Math.round(agorot || 0));
  const sh = Math.floor(a / 100);
  const ag = a % 100;
  const s = sh.toLocaleString('en-US') + (ag ? `.${String(ag).padStart(2, '0')}` : '');
  return `${neg ? '-' : ''}${s} ₪`;
}
/** "1,830.5" / "1830" / "₪ 249" → אגורות, או null אם לא תקין */
export function parseShekels(text) {
  const clean = String(text ?? '').replace(/[^\d.]/g, '');
  if (!clean || (clean.match(/\./g) || []).length > 1) return null;
  const v = Math.round(Number(clean) * 100);
  return Number.isFinite(v) && v > 0 ? v : null;
}

// ---------- תאריכים ----------
export const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
export const weekday = (s) => parseISO(s).getDay();
export const dayName = (s) => DAYS[weekday(s)];
export const monthOf = (s) => `${s.slice(0, 7)}-01`;              // '2026-12-17' → '2026-12-01'
export const monthLabel = (m) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
export const shiftMonth = (m, k) => { const d = parseISO(m); d.setMonth(d.getMonth() + k, 1); return iso(d); };
export const shortDate = (s) => `${Number(s.slice(8, 10))}.${Number(s.slice(5, 7))}`;   // 5.12
export const dmy = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
export const inMonth = (s, m) => s.slice(0, 7) === m.slice(0, 7);
export const hhmm = (t) => String(t).slice(0, 5);
export const toMin = (t) => { const [h, m] = hhmm(t).split(':').map(Number); return h * 60 + m; };
export const endTime = (t) => { const m = toMin(t) + 60; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
export const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);

// ---------- מחירון ----------
/** המחיר בתוקף לסוג אימון בתאריך: האחרון שתחילתו עד אותו יום (כמו price_at בשרת) */
export function priceAt(prices, typeId, date) {
  let best = null;
  for (const p of prices) {
    if (p.workout_type_id !== typeId || p.valid_from > date) continue;
    if (!best || p.valid_from > best.valid_from) best = p;
  }
  return best ? best.amount : null;
}
export const currentPrice = (prices, typeId, today) => priceAt(prices, typeId, today);

// ---------- התנגשויות ----------
export function findConflict(workouts, { id, workout_date, start_time }) {
  const s = toMin(start_time);
  return workouts.find((w) => w.id !== id && w.workout_date === workout_date && Math.abs(toMin(w.start_time) - s) < 60) || null;
}

// ---------- הלוח השבועי ----------
export const slotsForDay = (schedule, date) => schedule
  .filter((x) => x.weekday === weekday(date))
  .sort((a, b) => hhmm(a.start_time).localeCompare(hhmm(b.start_time)));

/**
 * בדיקה מול הלוח הקבוע לפני שמירה.
 * mismatch – בשעה הזו בלוח יש סוג אחר; notInDay – הספק לא מופיע בכלל בלוח של היום הזה.
 */
export function scheduleCheck(schedule, types, { workout_date, start_time, workout_type_id }) {
  const day = slotsForDay(schedule, workout_date);
  const slot = day.find((x) => hhmm(x.start_time) === hhmm(start_time));
  if (slot && slot.workout_type_id !== workout_type_id) return { kind: 'mismatch', slot };
  if (slot) return null;
  if (!day.length) return null;
  const provOf = (tid) => types.find((t) => t.id === tid)?.provider_id;
  const prov = provOf(workout_type_id);
  if (!day.some((x) => provOf(x.workout_type_id) === prov)) {
    return { kind: 'notInDay', providerIds: [...new Set(day.map((x) => provOf(x.workout_type_id)))] };
  }
  return null;
}

/** שיעורים מהלוח שלא נרשמו בחודש, עד היום (כולל), בלי אלה שסומנו כמבוטלים */
export function missingSlots(schedule, workouts, skips, month, today) {
  const out = [];
  const last = addDays(shiftMonth(month, 1), -1);
  const end = today < last ? today : last;
  for (let d = month; d <= end; d = addDays(d, 1)) {
    for (const x of slotsForDay(schedule, d)) {
      const t = hhmm(x.start_time);
      if (skips.some((k) => k.skip_date === d && hhmm(k.start_time) === t)) continue;
      if (workouts.some((w) => w.workout_date === d && hhmm(w.start_time) === t)) continue;
      out.push({ date: d, start_time: t, workout_type_id: x.workout_type_id });
    }
  }
  return out;
}

// ---------- חיוב חודשי (תצוגה מקדימה, זהה ללוגיקה של close_month בשרת) ----------
export function billingPreview({ providers, types, prices, workouts }, month) {
  const ws = workouts.filter((w) => inMonth(w.workout_date, month));
  const typeName = (id) => types.find((t) => t.id === id)?.name ?? '?';
  const result = [];
  for (const p of [...providers].sort((a, b) => a.name.localeCompare(b.name, 'he'))) {
    const mine = ws.filter((w) => w.provider_id === p.id);
    if (!mine.length) continue;
    const groups = new Map();
    let missingPrice = 0;
    for (const w of mine.filter((x) => x.performed_by === 'self')) {
      const price = priceAt(prices, w.workout_type_id, w.workout_date);
      if (price == null) { missingPrice++; continue; }
      const key = `${typeName(w.workout_type_id)}|${price}`;
      const g = groups.get(key) || { type: typeName(w.workout_type_id), price, count: 0, first: w.workout_date };
      g.count++;
      if (w.workout_date < g.first) g.first = w.workout_date;
      groups.set(key, g);
    }
    const lines = [...groups.values()]
      .sort((a, b) => a.first.localeCompare(b.first) || a.type.localeCompare(b.type))
      .map(({ type, price, count }) => ({ type, count, price, sum: count * price }));
    const substitutes = mine.filter((x) => x.performed_by === 'substitute')
      .sort((a, b) => a.workout_date.localeCompare(b.workout_date) || hhmm(a.start_time).localeCompare(hhmm(b.start_time)))
      .map((w) => ({ date: w.workout_date, time: hhmm(w.start_time), type: typeName(w.workout_type_id), name: w.substitute_name }));
    result.push({
      provider: p, lines, substitutes, missingPrice,
      amount: lines.reduce((s, l) => s + l.sum, 0),
      count: lines.reduce((s, l) => s + l.count, 0),
    });
  }
  return result;
}

// ---------- מצב דרישות ----------
export const STATUS = {
  draft: { label: 'טרם נשלחה', color: '#C5CBD8' },
  sent: { label: 'נשלחה · ממתין', color: '#B9C6F5' },
  partial: { label: 'התקבל חלקית', color: '#F59E0B' },
  paid: { label: 'שולם · חסרה קבלה', color: '#3B5BDB' },
  receipt: { label: 'קבלה ✓', color: '#22A15A' },
};
/** הפרש בין הסכום שנדרש לשהתקבל: אם הוא בדיוק 5%/3%/2% – כנראה ניכוי מס במקור */
export function withholdingGuess(requested, received) {
  const gap = requested - received;
  if (gap <= 0) return null;
  for (const rate of [5, 3, 2, 1, 10, 20]) {
    if (Math.abs(requested * rate / 100 - gap) <= 100) return { rate, gap };
  }
  return { rate: null, gap };
}

// ---------- ניסוח בעברית ----------
const COUNT = ['', 'אחד', 'שני', 'שלושה', 'ארבעה', 'חמישה', 'שישה', 'שבעה', 'שמונה', 'תשעה', 'עשרה'];
export const lessonsPhrase = (n) => (n === 1 ? 'שיעור אחד' : n <= 10 ? `${COUNT[n]} שיעורים` : `${n} שיעורים`);
const totalPhrase = (n) => (n === 1 ? 'שיעור אחד' : `${n} שיעורים`);
const firstName = (s) => String(s || '').trim().split(/\s+/)[0] || '';

// ---------- הודעות וואטסאפ ----------
/** דרישת תשלום */
export function requestText(req, provider, profile) {
  const lines = [`*דרישת תשלום – ${monthLabel(req.month)}*`, `מס׳ ${req.number}`, `לכבוד ${provider.name}`, ''];
  for (const l of req.lines) lines.push(`${l.type}: ${totalPhrase(l.count)} × ${fmt(l.price)} = ${fmt(l.sum)}`);
  lines.push(`*סה"כ לתשלום: ${fmt(req.amount)}*`, `לתשלום עד ${dmy(req.due_date)}`);
  if (req.substitutes?.length) {
    lines.push('', '_החלפות (לידיעה, ללא חיוב):_');
    for (const s of req.substitutes) lines.push(`◦ ${shortDate(s.date)} ${s.name} – ${s.type}`);
  }
  if (profile.bank_details) lines.push('', `להעברה: ${profile.bank_details}`);
  lines.push('', 'עוסק פטור – לא נגבה מע"מ', 'קבלה חתומה תישלח אוטומטית מיד עם קבלת התשלום.', profile.full_name || '');
  return lines.join('\n').trim();
}

/** פירוט שיעורים חודשי לפי תאריך (הפורמט שאושר בדמו) */
export function lessonsDetailText({ providers, types, workouts }, month, selections) {
  const out = [`*פירוט שיעורים – ${monthLabel(month).replace(/ (\d{2})(\d{2})$/, ' $2')}*`];
  let self = 0;
  let subs = 0;
  for (const sel of selections) {
    const p = providers.find((x) => x.id === sel.providerId);
    if (!p) continue;
    const ws = workouts.filter((w) => w.provider_id === p.id && inMonth(w.workout_date, month) && sel.typeIds.includes(w.workout_type_id))
      .sort((a, b) => a.workout_date.localeCompare(b.workout_date) || hhmm(a.start_time).localeCompare(hhmm(b.start_time)));
    if (!ws.length) continue;
    const mine = ws.filter((w) => w.performed_by === 'self');
    const theirs = ws.filter((w) => w.performed_by === 'substitute');
    self += mine.length;
    subs += theirs.length;
    out.push('', `🏢 *${p.name}*`);
    const order = [...new Set(mine.map((w) => w.workout_type_id))];
    for (const tid of order) {
      const name = types.find((t) => t.id === tid)?.name ?? '';
      const per = new Map();
      mine.filter((w) => w.workout_type_id === tid).forEach((w) => per.set(w.workout_date, (per.get(w.workout_date) || 0) + 1));
      out.push('', `${name}:`);
      for (const [d, n] of per) out.push(`• ${shortDate(d)} ${lessonsPhrase(n)}`);
      out.push(`*סה"כ ${name}: ${totalPhrase([...per.values()].reduce((a, b) => a + b, 0))}*`);
    }
    if (order.length > 1) out.push('', `*סה"כ ${p.name}: ${totalPhrase(mine.length)}*`);
    if (theirs.length) {
      out.push('', '_החלפות:_');
      const per = new Map();
      theirs.forEach((w) => { const k = `${w.workout_date}|${w.substitute_name}`; per.set(k, (per.get(k) || 0) + 1); });
      for (const [k, n] of per) { const [d, name] = k.split('|'); out.push(`◦ ${shortDate(d)} ${name} – ${lessonsPhrase(n)}`); }
    }
  }
  out.push('', '📊 *סיכום*', `• שיעורים שלי: *${self}*`, `• שיעורי מחליפות: *${subs}*`, `• סה"כ שיעורים שהתקיימו: *${self + subs}*`);
  return out.join('\n');
}

export const reminderPaymentText = (req, provider, profile) =>
  `היי, תזכורת קטנה לגבי דרישת התשלום לחודש ${monthLabel(req.month)} (${fmt(req.amount - (req.paid || 0) - (req.withheld || 0))}). הקבלה תישלח אליכם אוטומטית מיד עם קבלת התשלום. תודה!\n${firstName(profile.full_name)}`;

export const certRequestText = (provider, year, withheld, profile) =>
  `היי, תודה על התשלומים!\nראיתי שבשנת ${year} נוכה מס במקור (${fmt(withheld)}). אשמח שתשלחו לי את אישור הניכוי (טופס 857) לשנת ${year}, כדי שאוכל לצרף אותו לדוח השנתי.\n${firstName(profile.full_name)}`;

export const receiptSentText = (receipt, req, profile) =>
  `היי, תודה על התשלום! מצורפת קבלה מס׳ ${receipt.sumit_number} על סך ${fmt(receipt.amount)} עבור ${monthLabel(req.month)}.\n${firstName(profile.full_name)}`;

/** פרטים להעתקה לטופס הקבלה ב-SUMIT */
export function receiptDraft(req, provider, payments) {
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const withheld = payments.reduce((s, p) => s + p.withholding, 0);
  return {
    customer: provider.name,
    description: `הדרכת שיעורים – ${monthLabel(req.month)} (דרישה ${req.number})`,
    lines: payments.map((p) => ({ method: p.method, date: p.received_date, amount: p.amount })),
    withheld,
    total: paid + withheld,
    date: payments.length ? payments.map((p) => p.received_date).sort().at(-1) : null,
  };
}

// ---------- רווח והפסד ----------
/** הכנסה = קבלות שהופקו (לפי תאריך הקבלה), כולל מס שנוכה במקור */
export function profitAndLoss({ receipts, expenses }, year) {
  const months = Array.from({ length: 12 }, () => ({ income: 0, expenses: 0 }));
  const y = String(year);
  for (const r of receipts) if (r.issued_date.startsWith(y)) months[Number(r.issued_date.slice(5, 7)) - 1].income += r.amount;
  const cats = new Map();
  for (const e of expenses) {
    if (!e.expense_date.startsWith(y)) continue;
    months[Number(e.expense_date.slice(5, 7)) - 1].expenses += e.amount;
    cats.set(e.category, (cats.get(e.category) || 0) + e.amount);
  }
  const income = months.reduce((s, m) => s + m.income, 0);
  const exp = months.reduce((s, m) => s + m.expenses, 0);
  return {
    year, months, income, expenses: exp, profit: income - exp,
    categories: [...cats.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount),
  };
}

// ---------- דוח שנתי ----------
export function annualSummary(data, year) {
  const pl = profitAndLoss(data, year);
  const y = String(year);
  const withheldByProvider = new Map();
  for (const p of data.payments) {
    if (!p.received_date.startsWith(y) || !p.withholding) continue;
    const req = data.requests.find((r) => r.id === p.request_id);
    if (!req) continue;
    withheldByProvider.set(req.provider_id, (withheldByProvider.get(req.provider_id) || 0) + p.withholding);
  }
  const withholding = [...withheldByProvider.entries()].map(([providerId, amount]) => ({
    providerId, amount, certReceived: data.certs.some((c) => c.provider_id === providerId && c.year === year),
  }));
  const micro = Math.round(pl.income * MICRO_RATE);
  const ceil = ceilingFor(year);
  return {
    year,
    turnover: pl.income,
    expenses: pl.expenses,
    regularTaxable: pl.income - pl.expenses,
    microDeduction: micro,
    microTaxable: pl.income - micro,
    microBetterBy: micro - pl.expenses,
    withholding,
    withholdingTotal: withholding.reduce((s, w) => s + w.amount, 0),
    ceiling: ceil,
    ceilingUsed: ceil.amount ? pl.income / ceil.amount : 0,
    receiptsCount: data.receipts.filter((r) => r.issued_date.startsWith(y)).length,
    paidWithoutReceipt: data.requests.filter((r) => r.status === 'paid').length,
  };
}

// ---------- תזכורת יומית ----------
export function reminderTitle(name) {
  const f = firstName(name);
  return `היי${f ? ` ${f}` : ''}, הכנסת את כל האימונים של היום?`;
}
export function todayLoggedText(workouts, today) {
  const times = workouts.filter((w) => w.workout_date === today).map((w) => hhmm(w.start_time)).sort();
  if (!times.length) return 'עוד לא נרשמו אימונים היום';
  return `${times.length === 1 ? 'נרשם היום אימון אחד' : `נרשמו היום ${times.length} אימונים`} (${times.join(', ')})`;
}

/** הודעת שגיאה בעברית לשגיאות שהשרת מחזיר */
export function errorText(e) {
  const m = `${e?.message || ''} ${e?.code || ''} ${e?.details || ''} ${e?.hint || ''}`;
  if (m.includes('MONTH_LOCKED')) return 'החודש הזה כבר נסגר. כדי לשנות בו אימונים צריך לפתוח אותו מחדש במסך הסגירה.';
  if (m.includes('23P01') || m.includes('exclusion')) return 'כבר רשום אימון שחופף לשעה הזו באותו יום.';
  if (m.includes('OVERPAID')) return 'הסכום גבוה מהסכום שנותר לתשלום בדרישה הזו.';
  if (m.includes('ALREADY_CLOSED')) return 'החודש הזה כבר נסגר.';
  if (m.includes('MISSING_PRICE')) return 'יש אימונים בלי מחיר במחירון. עדכני את המחירון ונסי שוב.';
  if (m.includes('HAS_PAYMENTS')) return 'אי אפשר לפתוח מחדש חודש שכבר נרשמו בו תשלומים או קבלות.';
  if (m.includes('23505') || m.includes('duplicate key')) return 'הפריט הזה כבר קיים (למשל מספר קבלה שכבר נרשם).';
  if (m.includes('23503')) return 'אי אפשר למחוק פריט שיש עליו נתונים. אפשר להשבית אותו במקום.';
  if (m.includes('OFFLINE') || m.includes('Failed to fetch') || m.includes('NetworkError')) return 'אין חיבור לשרת. לבדוק שיש אינטרנט ושאפליקציית Tailscale מחוברת.';
  if (m.includes('JWT') || m.includes('401')) return 'פג תוקף ההתחברות. התחברי שוב.';
  return 'משהו השתבש. נסי שוב, ואם זה חוזר – שלחי צילום מסך.';
}
