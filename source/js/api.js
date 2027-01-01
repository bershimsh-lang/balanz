// לקוח לשרת Supabase ללא ספריות: התחברות בקוד למייל, קריאה וכתיבה (PostgREST), קבצים (Storage).
// אימונים שנרשמים בלי אינטרנט נשמרים בתור ונשלחים כשהחיבור חוזר.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const LS_SESSION = 'tl2.session';
const LS_CACHE = 'tl2.cache';
const LS_OUTBOX = 'tl2.outbox';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* מלא/חסום */ } };

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || body?.msg || body?.error_description || body?.error || `HTTP ${status}`);
    this.status = status;
    this.code = body?.code || body?.error_code || '';
    this.details = body?.details || '';
    this.hint = body?.hint || '';
  }
}

let session = read(LS_SESSION, null);
export const getSession = () => session;
export const userId = () => session?.user?.id || null;
const saveSession = (s) => { session = s; if (s) write(LS_SESSION, s); else localStorage.removeItem(LS_SESSION); };

async function call(path, { method = 'GET', body, headers = {}, auth = true, raw = false } = {}) {
  if (!navigator.onLine) throw new ApiError(0, { message: 'OFFLINE' });
  if (auth) await ensureFreshToken();
  const h = { apikey: SUPABASE_ANON_KEY, ...headers };
  if (auth && session) h.Authorization = `Bearer ${session.access_token}`;
  if (body !== undefined && !(body instanceof Blob) && !h['Content-Type']) h['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}${path}`, { method, headers: h, body: body === undefined ? undefined : (body instanceof Blob ? body : JSON.stringify(body)) });
  } catch (e) {
    throw new ApiError(0, { message: 'OFFLINE' });
  }
  if (raw) { if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => ({}))); return res; }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    if (res.status === 401 && auth) { saveSession(null); }
    throw new ApiError(res.status, data);
  }
  return data;
}

// ---------- התחברות בקוד חד-פעמי למייל ----------
export async function sendCode(email) {
  await call('/auth/v1/otp', { method: 'POST', auth: false, body: { email, create_user: true } });
}
export async function verifyCode(email, token) {
  const s = await call('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'email', email, token } });
  saveSession({ ...s, expires_at: Math.floor(Date.now() / 1000) + (s.expires_in || 3600) });
  return s;
}
let refreshing = null;
async function ensureFreshToken() {
  if (!session) throw new ApiError(401, { message: 'JWT missing' });
  if (session.expires_at - 60 > Date.now() / 1000) return;
  // כמה בקשות במקביל – רענון אחד בלבד
  if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null; });
  return refreshing;
}
async function doRefresh() {
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  } catch { throw new ApiError(0, { message: 'OFFLINE' }); } // בלי רשת – לא מנתקים
  if (!res.ok) { if (res.status < 500) saveSession(null); throw new ApiError(401, { message: 'JWT expired' }); }
  const s = await res.json();
  saveSession({ ...s, expires_at: Math.floor(Date.now() / 1000) + (s.expires_in || 3600) });
}
export async function signOut() {
  try { await call('/auth/v1/logout', { method: 'POST' }); } catch { /* ממשיכים גם בלי רשת */ }
  saveSession(null);
  localStorage.removeItem(LS_CACHE);
  localStorage.removeItem(LS_OUTBOX);
}

// ---------- טבלאות ----------
const q = (params) => Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
export const select = (table, params = {}) => call(`/rest/v1/${table}?${q({ select: '*', ...params })}`);
export const insert = (table, row) => call(`/rest/v1/${table}`, { method: 'POST', body: row, headers: { Prefer: 'return=representation' } }).then((r) => r[0]);
export const insertMany = (table, rows) => call(`/rest/v1/${table}`, { method: 'POST', body: rows, headers: { Prefer: 'return=representation' } });
export const update = (table, match, patch) => call(`/rest/v1/${table}?${q(Object.fromEntries(Object.entries(match).map(([k, v]) => [k, `eq.${v}`])))}`,
  { method: 'PATCH', body: patch, headers: { Prefer: 'return=representation' } }).then((r) => r[0]);
export const remove = (table, match) => call(`/rest/v1/${table}?${q(Object.fromEntries(Object.entries(match).map(([k, v]) => [k, `eq.${v}`])))}`, { method: 'DELETE' });
export const upsert = (table, row, onConflict) => call(`/rest/v1/${table}${onConflict ? `?on_conflict=${onConflict}` : ''}`,
  { method: 'POST', body: row, headers: { Prefer: 'return=representation,resolution=merge-duplicates' } }).then((r) => r[0]);
export const rpc = (fn, args) => call(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args });

// ---------- קבצים ----------
export async function uploadFile(blob, folder, ext) {
  const path = `${userId()}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  await call(`/storage/v1/object/documents/${path}`, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type || 'application/octet-stream', 'x-upsert': 'false' } });
  return path;
}
export async function fileUrl(path) {
  const r = await call(`/storage/v1/object/sign/documents/${path}`, { method: 'POST', body: { expiresIn: 600 } });
  const u = r.signedURL || r.signedUrl;
  return u.startsWith('http') ? u : `${SUPABASE_URL}/storage/v1${u}`;
}

// ---------- כל הנתונים + מטמון לעבודה בלי רשת ----------
export const TABLES = {
  profile: ['profiles', {}],
  providers: ['providers', { order: 'created_at' }],
  types: ['workout_types', { order: 'created_at' }],
  prices: ['prices', { order: 'valid_from' }],
  schedule: ['schedule_slots', { order: 'weekday,start_time' }],
  skips: ['slot_skips', {}],
  workouts: ['workouts', { order: 'workout_date.desc,start_time' }],
  closes: ['month_closes', {}],
  requests: ['request_status', { order: 'month.desc,number' }],
  payments: ['payments', { order: 'received_date' }],
  receipts: ['receipts', { order: 'issued_date' }],
  expenses: ['expenses', { order: 'expense_date.desc' }],
  certs: ['withholding_certs', {}],
};
export const cached = () => read(LS_CACHE, null);

export async function loadAll(only) {
  const keys = only || Object.keys(TABLES);
  const res = await Promise.all(keys.map((k) => select(TABLES[k][0], TABLES[k][1])));
  const data = { ...(cached() || {}) };
  keys.forEach((k, i) => { data[k] = k === 'profile' ? (res[i][0] || null) : res[i]; });
  data.loadedAt = new Date().toISOString();
  write(LS_CACHE, data);
  return data;
}

// ---------- תור אימונים שנרשמו בלי רשת ----------
export const outbox = () => read(LS_OUTBOX, []);
export function queueWorkout(op, row) {
  const list = outbox();
  list.push({ op, row, at: Date.now() });
  write(LS_OUTBOX, list);
}
/** שולח את התור. מחזיר את מה שנכשל (עם הסיבה) כדי להציג למשתמשת. */
export async function flushOutbox() {
  const list = outbox();
  if (!list.length || !navigator.onLine || !session) return { sent: 0, failed: [] };
  const failed = [];
  let sent = 0;
  for (const item of list) {
    try {
      if (item.op === 'insert') await insert('workouts', item.row);
      else if (item.op === 'update') await update('workouts', { id: item.row.id }, item.row);
      else if (item.op === 'delete') await remove('workouts', { id: item.row.id });
      sent++;
    } catch (e) {
      if (e.status === 0) { failed.push(...list.slice(list.indexOf(item)).map((x) => ({ ...x, retry: true }))); break; }
      failed.push({ ...item, error: e });
    }
  }
  write(LS_OUTBOX, failed.filter((f) => f.retry).map(({ retry, ...x }) => x));
  return { sent, failed: failed.filter((f) => !f.retry) };
}
