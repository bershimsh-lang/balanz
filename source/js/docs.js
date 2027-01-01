// הפקת מסמכים: דרישת תשלום כ-PDF (כולל פירוט שיעורים) וחבילת Excel לרואה החשבון.
// ה-PDF מצויר על canvas ונשמר כתמונות, כך שהעברית ו-RTL תמיד תקינים בכל מכשיר.
import { buildPdfFromJpegs, dataUrlToBytes } from './pdf.js';
import { buildXlsx, STYLE } from './xlsx.js';
import { fmt, dmy, monthLabel, dayName, hhmm, endTime, inMonth, DOC_TYPES, PAY_METHODS, iso } from './logic.js';

const PAGE_W = 1240;
const PAGE_H = 1754; // A4 ב-150dpi
const M = 90;
const RIGHT = PAGE_W - M;
const CW = PAGE_W - 2 * M;
const FONT = 'Rubik, system-ui, -apple-system, "Segoe UI", Arial, "Noto Sans Hebrew", "DejaVu Sans", sans-serif';
const C = {
  ink: '#1B2333', muted: '#6B7385', line: '#E2E6F0', acc: '#3B5BDB', accBg: '#EAF0FF',
  sub: '#B45309', subBg: '#FEF3E2', zebra: '#F8F9FC', white: '#ffffff', ok: '#15803D', okBg: '#E8F6EE',
};

class Painter {
  constructor(footer) { this.pages = []; this.footer = footer; this.newPage(); }
  newPage() {
    const cv = document.createElement('canvas');
    cv.width = PAGE_W; cv.height = PAGE_H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = C.white; ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
    this.pages.push(cv); this.ctx = ctx; this.y = M;
  }
  ensure(h) { if (this.y + h > PAGE_H - M - 40) { this.newPage(); return true; } return false; }
  fit(text, maxW) {
    const ctx = this.ctx; text = String(text ?? '');
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(`${text}…`).width > maxW) text = text.slice(0, -1);
    return `${text}…`;
  }
  text(str, x, y, { size = 24, weight = 400, color = C.ink, align = 'right', maxW = CW, ltr = false } = {}) {
    const ctx = this.ctx;
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align;
    if (ltr) ctx.direction = 'ltr';
    ctx.fillText(this.fit(str, maxW), x, y);
    ctx.direction = 'rtl';
  }
  rect(x, y, w, h, color, r = 0) {
    const ctx = this.ctx; ctx.fillStyle = color; ctx.beginPath();
    if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    ctx.fill();
  }
  section(title, color = C.acc) {
    this.ensure(130);
    this.rect(RIGHT - 8, this.y - 20, 8, 40, color, 3);
    this.text(title, RIGHT - 24, this.y, { size: 30, weight: 700, color });
    this.y += 46;
  }
  note(str, color = C.muted, size = 22) { this.ensure(44); this.text(str, RIGHT, this.y, { size, color }); this.y += 40; }
  table(columns, rows, { color = C.acc, footer = [], rowH = 46 } = {}) {
    const total = columns.reduce((s, c) => s + c.w, 0);
    const widths = columns.map((c) => (c.w / total) * CW);
    const head = () => {
      this.rect(M, this.y, CW, rowH, color);
      let x = RIGHT;
      columns.forEach((c, i) => { this.text(c.label, x - 14, this.y + rowH / 2, { size: 21, weight: 700, color: C.white, maxW: widths[i] - 20 }); x -= widths[i]; });
      this.y += rowH;
    };
    const row = (cells, i, foot) => {
      if (this.ensure(rowH)) head();
      this.rect(M, this.y, CW, rowH, foot ? C.accBg : (i % 2 ? C.zebra : C.white));
      const ctx = this.ctx; ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(M, this.y + rowH); ctx.lineTo(RIGHT, this.y + rowH); ctx.stroke();
      let x = RIGHT;
      columns.forEach((c, ci) => { this.text(cells[ci] ?? '', x - 14, this.y + rowH / 2, { size: 21, weight: foot ? 700 : 400, maxW: widths[ci] - 20, ltr: c.ltr }); x -= widths[ci]; });
      this.y += rowH;
    };
    this.ensure(rowH * 2); head();
    rows.forEach((r, i) => row(r, i, false));
    footer.forEach((r) => row(r, 0, true));
    this.y += 28;
  }
  finish() {
    const n = this.pages.length;
    this.pages.forEach((cv, i) => {
      const ctx = cv.getContext('2d');
      ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(M, PAGE_H - 70); ctx.lineTo(RIGHT, PAGE_H - 70); ctx.stroke();
      ctx.font = `400 18px ${FONT}`; ctx.fillStyle = C.muted; ctx.direction = 'rtl';
      ctx.textAlign = 'right'; ctx.fillText(this.footer, RIGHT, PAGE_H - 45);
      ctx.textAlign = 'left'; ctx.fillText(`עמוד ${i + 1} מתוך ${n}`, M, PAGE_H - 45);
    });
    return this.pages;
  }
  toPdf() {
    return buildPdfFromJpegs(this.finish().map((cv) => ({ bytes: dataUrlToBytes(cv.toDataURL('image/jpeg', 0.9)), width: cv.width, height: cv.height })));
  }
}

/**
 * דרישת תשלום כ-PDF: עמוד ראשון – הדרישה עצמה; אחריו פירוט כל השיעורים של החודש,
 * ובנפרד שיעורי מחליפות (לידיעה, ללא חיוב).
 */
export function requestPdf(req, provider, profile, { workouts, types }) {
  const p = new Painter(`דרישת תשלום ${req.number} · ${provider.name}`);
  // כותרת
  p.rect(0, 0, PAGE_W, 220, C.acc);
  p.text('דרישת תשלום', RIGHT, 78, { size: 52, weight: 700, color: C.white });
  p.text(`מס׳ ${req.number} · תאריך ${dmy(req.issued_date)}`, RIGHT, 140, { size: 24, color: '#DDE4FF' });
  p.text(profile.full_name || '', M, 70, { size: 28, weight: 700, color: C.white, align: 'left', maxW: 520 });
  p.text(`עוסק פטור ${profile.business_id || ''}`, M, 112, { size: 22, color: '#DDE4FF', align: 'left', maxW: 520 });
  if (profile.phone) p.text(profile.phone, M, 150, { size: 22, color: '#DDE4FF', align: 'left', maxW: 520, ltr: true });
  p.y = 280;
  p.text('לכבוד', RIGHT, p.y, { size: 22, color: C.muted }); p.y += 40;
  p.text(provider.name, RIGHT, p.y, { size: 36, weight: 700 }); p.y += 60;
  p.note(`עבור הדרכת שיעורים בחודש ${monthLabel(req.month)}`, C.ink, 24); p.y += 10;
  p.table(
    [{ label: 'סוג אימון', w: 3 }, { label: 'מספר שיעורים', w: 1.6, ltr: true }, { label: 'מחיר לשיעור', w: 1.6, ltr: true }, { label: 'סה״כ', w: 1.6, ltr: true }],
    req.lines.map((l) => [l.type, String(l.count), fmt(l.price), fmt(l.sum)]),
    { footer: [['סה״כ לתשלום', String(req.lines.reduce((s, l) => s + l.count, 0)), '', fmt(req.amount)]] },
  );
  p.note('עוסק פטור – לא נגבה מע״מ', C.muted, 21);
  p.note(`לתשלום עד ${dmy(req.due_date)}`, C.ink, 24);
  if (profile.bank_details) p.note(`להעברה: ${profile.bank_details}`, C.ink, 24);
  p.y += 10;
  p.ensure(80); p.rect(M, p.y - 10, CW, 64, C.okBg, 12);
  p.text('זו אינה קבלה. קבלה חתומה תישלח אליכם אוטומטית מיד עם קבלת התשלום.', RIGHT - 20, p.y + 22, { size: 22, color: C.ok, maxW: CW - 40 });
  p.y += 90;

  // פירוט שיעורים
  const typeName = (id) => types.find((t) => t.id === id)?.name ?? '';
  const ws = workouts.filter((w) => w.provider_id === provider.id && inMonth(w.workout_date, req.month))
    .sort((a, b) => a.workout_date.localeCompare(b.workout_date) || hhmm(a.start_time).localeCompare(hhmm(b.start_time)));
  const mine = ws.filter((w) => w.performed_by === 'self');
  const subs = ws.filter((w) => w.performed_by === 'substitute');
  p.section(`פירוט שיעורים · ${monthLabel(req.month)}`);
  p.table(
    [{ label: 'תאריך', w: 1.3, ltr: true }, { label: 'יום', w: 1.2 }, { label: 'שעה', w: 1.6, ltr: true }, { label: 'סוג אימון', w: 2.6 }],
    mine.map((w) => [dmy(w.workout_date).slice(0, 5), dayName(w.workout_date), `${hhmm(w.start_time)}-${endTime(w.start_time)}`, typeName(w.workout_type_id)]),
    { footer: [['סה״כ', '', '', `${mine.length} שיעורים`]] },
  );
  if (subs.length) {
    p.section('שיעורים שהועברו על ידי מחליפות · לידיעה, ללא חיוב', C.sub);
    p.table(
      [{ label: 'תאריך', w: 1.3, ltr: true }, { label: 'שעה', w: 1.6, ltr: true }, { label: 'סוג אימון', w: 2.2 }, { label: 'מחליפה', w: 2 }],
      subs.map((w) => [dmy(w.workout_date).slice(0, 5), `${hhmm(w.start_time)}-${endTime(w.start_time)}`, typeName(w.workout_type_id), w.substitute_name]),
      { color: C.sub },
    );
  }
  return p.toPdf();
}

// ---------- Excel לרואה החשבון ----------
const h = (v) => ({ v, s: STYLE.header });
const t = (v) => ({ v, s: STYLE.total });
const sh = (a) => Math.round(a) / 100;   // אגורות → ₪ כמספר

export function accountantXlsx(data, year, summary) {
  const y = String(year);
  const prov = (id) => data.providers.find((p) => p.id === id)?.name ?? '';
  const reqById = (id) => data.requests.find((r) => r.id === id);
  const receipts = data.receipts.filter((r) => r.issued_date.startsWith(y)).sort((a, b) => a.issued_date.localeCompare(b.issued_date));
  const expenses = data.expenses.filter((e) => e.expense_date.startsWith(y)).sort((a, b) => a.expense_date.localeCompare(b.expense_date));
  const pays = data.payments.filter((p) => p.received_date.startsWith(y)).sort((a, b) => a.received_date.localeCompare(b.received_date));
  const sheets = [
    { name: 'סיכום', colWidths: [34, 18], rows: [
      [{ v: `סיכום שנתי ${year} – ${data.profile?.full_name || ''}`, s: STYLE.title }],
      [{ v: `עוסק פטור ${data.profile?.business_id || ''} · הופק ${dmy(iso(new Date()))}`, s: STYLE.muted }],
      [],
      [h('נושא'), h('₪')],
      ['מחזור (קבלות שהופקו)', sh(summary.turnover)],
      ['הוצאות בפועל', sh(summary.expenses)],
      [t('הכנסה חייבת – מסלול רגיל'), t(sh(summary.regularTaxable))],
      ['ניכוי 30% – מסלול עסק זעיר', sh(summary.microDeduction)],
      [t('הכנסה חייבת – עסק זעיר'), t(sh(summary.microTaxable))],
      ['מס שנוכה במקור', sh(summary.withholdingTotal)],
      ['מספר קבלות', summary.receiptsCount],
    ] },
    { name: 'קבלות', colWidths: [14, 12, 26, 26, 14], rows: [
      [h('תאריך'), h('מס׳ קבלה'), h('ספק'), h('עבור'), h('סכום')],
      ...receipts.map((r) => { const q = reqById(r.request_id); return [dmy(r.issued_date), r.sumit_number, prov(q?.provider_id), q ? `${monthLabel(q.month)} (${q.number})` : '', sh(r.amount)]; }),
      [t('סה״כ'), t(''), t(''), t(''), t(sh(receipts.reduce((s, r) => s + r.amount, 0)))],
    ] },
    { name: 'תשלומים', colWidths: [14, 26, 16, 14, 14, 16], rows: [
      [h('תאריך'), h('ספק'), h('דרישה'), h('התקבל'), h('ניכוי במקור'), h('אמצעי')],
      ...pays.map((p) => { const q = reqById(p.request_id); return [dmy(p.received_date), prov(q?.provider_id), q?.number || '', sh(p.amount), sh(p.withholding), PAY_METHODS[p.method] || p.method]; }),
    ] },
    { name: 'הוצאות', colWidths: [14, 24, 18, 18, 14, 22], rows: [
      [h('תאריך'), h('ספק'), h('סוג'), h('מסמך'), h('סכום'), h('הערה')],
      ...expenses.map((e) => [dmy(e.expense_date), e.supplier, e.category, DOC_TYPES[e.doc_type] || e.doc_type, sh(e.amount), e.note || (e.file_path ? 'יש צילום' : '')]),
      [t('סה״כ'), t(''), t(''), t(''), t(sh(expenses.reduce((s, e) => s + e.amount, 0))), t('')],
    ] },
    { name: 'דרישות תשלום', colWidths: [14, 16, 26, 14, 14, 18], rows: [
      [h('חודש'), h('מספר'), h('ספק'), h('סכום'), h('שולם'), h('מצב')],
      ...data.requests.filter((r) => r.month.startsWith(y)).map((r) => [monthLabel(r.month), r.number, prov(r.provider_id), sh(r.amount), sh((r.paid || 0) + (r.withheld || 0)), r.receipt_number ? `קבלה ${r.receipt_number}` : r.status]),
    ] },
  ];
  return buildXlsx(sheets);
}
