// BALANZ – שירות השרת ב-NAS. מחקה את הכתובות של Supabase כדי שהאפליקציה לא תשתנה:
//   /auth/v1/*     כניסה בקוד חד-פעמי למייל + רענון התחברות
//   /rest/v1/*     מועבר ל-PostgREST (הרשאות ו-RLS נאכפים במסד)
//   /storage/v1/*  קבצים (קבלות, צילומי הוצאות) בתיקייה של כל משתמשת
// בלי ספריות חיצוניות: רק Node.js.
import http from 'node:http';
import tls from 'node:tls';
import crypto from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync, createReadStream, renameSync, statSync } from 'node:fs';
import { dirname, join, resolve, extname } from 'node:path';

const env = (k, d) => process.env[k] ?? d;
const PORT = Number(env('PORT', 8000));
const PGRST = env('PGRST_URL', 'http://rest:3000');
const SECRET = env('JWT_SECRET');
const DATA = resolve(env('DATA_DIR', '/data'));
const FILES = join(DATA, 'files');
const AUTHF = join(DATA, 'auth', 'sessions.json');
const ALLOWED = env('ALLOWED_EMAILS', '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const SMTP = { host: env('SMTP_HOST', 'smtp.gmail.com'), port: Number(env('SMTP_PORT', 465)), user: env('SMTP_USER', ''), pass: env('SMTP_PASS', '').replace(/\s+/g, ''), from: env('MAIL_FROM', '') };
const ACCESS_TTL = 3600;
const REFRESH_TTL = 180 * 24 * 3600;
const MAX_UPLOAD = 15 * 1024 * 1024;

if (!SECRET || SECRET.length < 32) { console.error('JWT_SECRET חסר או קצר מ-32 תווים'); process.exit(1); }
if (!ALLOWED.length) console.warn('אזהרה: ALLOWED_EMAILS ריק – אף אחד לא יוכל להיכנס');
mkdirSync(FILES, { recursive: true });
mkdirSync(dirname(AUTHF), { recursive: true });
const log = (...a) => console.log(new Date().toISOString(), ...a);

// ---------- JWT ----------
const b64u = (b) => Buffer.from(b).toString('base64url');
const hmac = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
function jwt(claims, ttl) {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({ ...claims, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + ttl }));
  return `${h}.${p}.${hmac(`${h}.${p}`)}`;
}
function verifyJwt(t) {
  const [h, p, s] = String(t || '').split('.');
  if (!h || !p || !s) return null;
  const good = Buffer.from(hmac(`${h}.${p}`)); const got = Buffer.from(s);
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null;
  try { const c = JSON.parse(Buffer.from(p, 'base64url')); return c.exp > Date.now() / 1000 ? c : null; } catch { return null; }
}

// ---------- התחברויות (רענון) ----------
let sessions = {};
try { sessions = JSON.parse(readFileSync(AUTHF, 'utf8')); } catch { sessions = {}; }
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function saveSessions() {
  const now = Date.now();
  for (const [k, v] of Object.entries(sessions)) if (v.exp < now) delete sessions[k];
  const tmp = `${AUTHF}.tmp`; writeFileSync(tmp, JSON.stringify(sessions)); renameSync(tmp, AUTHF);
}
function newSession(user) {
  const refresh = crypto.randomBytes(32).toString('base64url');
  sessions[sha(refresh)] = { uid: user.id, email: user.email, exp: Date.now() + REFRESH_TTL * 1000 };
  saveSessions();
  return { access_token: jwt({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated' }, ACCESS_TTL), refresh_token: refresh, expires_in: ACCESS_TTL, token_type: 'bearer', user };
}

// ---------- קודים חד-פעמיים ----------
const otps = new Map(); // email -> { hash, exp, tries, sentAt }
const sendLog = [];
function canSend(email) {
  const now = Date.now();
  while (sendLog.length && sendLog[0] < now - 3600e3) sendLog.shift();
  const o = otps.get(email);
  if (o && now - o.sentAt < 60e3) return 'wait';
  if (sendLog.length >= 20) return 'global';
  return 'ok';
}

// ---------- שליחת מייל (SMTP מעל TLS, פורט 465) ----------
function smtpSend(to, subject, html) {
  return new Promise((res, rej) => {
    const sock = tls.connect({ host: SMTP.host, port: SMTP.port, servername: SMTP.host, rejectUnauthorized: env('SMTP_INSECURE') !== '1' });
    const enc = (s) => `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`;
    const body = Buffer.from(html).toString('base64').replace(/.{76}/g, '$&\r\n');
    const from = SMTP.from || SMTP.user;
    const msg = [`From: ${enc('BALANZ')} <${from}>`, `To: <${to}>`, `Subject: ${enc(subject)}`, `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${crypto.randomUUID()}@balanz>`, 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', body, '.'].join('\r\n');
    const steps = [
      [null, 220], [`EHLO balanz`, 250], ['AUTH LOGIN', 334], [Buffer.from(SMTP.user).toString('base64'), 334], [Buffer.from(SMTP.pass).toString('base64'), 235],
      [`MAIL FROM:<${from}>`, 250], [`RCPT TO:<${to}>`, 250], ['DATA', 354], [msg, 250], ['QUIT', 221],
    ];
    let i = 0; let buf = '';
    const timer = setTimeout(() => { sock.destroy(); rej(new Error('SMTP timeout')); }, 20000);
    const next = () => { i++; if (i >= steps.length) { clearTimeout(timer); sock.end(); res(); return; } sock.write(`${steps[i][0]}\r\n`); };
    sock.on('data', (d) => {
      buf += d.toString();
      const lines = buf.split('\r\n'); buf = lines.pop();
      for (const line of lines) {
        if (/^\d{3}-/.test(line)) continue; // שורת המשך
        const code = Number(line.slice(0, 3));
        if (code !== steps[i][1]) { clearTimeout(timer); sock.destroy(); rej(new Error(`SMTP ${i}: ${line}`)); return; }
        next();
      }
    });
    sock.on('error', (e) => { clearTimeout(timer); rej(e); });
  });
}
async function deliverCode(email, code) {
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif"><h2>קוד הכניסה ל-BALANZ</h2><p style="font-size:30px;letter-spacing:8px"><b>${code}</b></p><p>הקוד תקף ל-10 דקות. אם לא ביקשת קוד – אפשר להתעלם מהמייל.</p></div>`;
  if (!SMTP.user || !SMTP.pass) { log(`[קוד כניסה] ${email}: ${code}  (לא הוגדר מייל – הקוד מוצג רק כאן)`); return; }
  await smtpSend(email, `קוד כניסה ל-BALANZ: ${code}`, html);
}

// ---------- עזרים ----------
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, prefer, x-upsert, range, accept-profile, content-profile', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'Access-Control-Expose-Headers': 'content-range, content-location', 'Access-Control-Max-Age': '86400' };
const send = (res, code, obj, type = 'application/json') => { res.writeHead(code, { ...CORS, 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(obj === '' ? '' : (typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj))); };
function readBody(req, limit) {
  return new Promise((res, rej) => {
    const c = []; let n = 0;
    req.on('data', (d) => { n += d.length; if (n > limit) { rej(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } else c.push(d); });
    req.on('end', () => res(Buffer.concat(c))); req.on('error', rej);
  });
}
const json = (b) => { try { return JSON.parse(b.toString() || '{}'); } catch { return {}; } };
const bearer = (req) => verifyJwt((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
async function ensureUser(email) {
  const r = await fetch(`${PGRST}/rpc/gw_ensure_user`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jwt({ role: 'gateway_svc' }, 60)}` }, body: JSON.stringify({ p_email: email }) });
  if (!r.ok) throw new Error(`ensure_user ${r.status} ${await r.text()}`);
  return { id: await r.json(), email };
}
const MIME = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic' };
function safePath(rel) {
  const p = resolve(FILES, rel);
  if (!p.startsWith(FILES + '/') || rel.includes('\0')) return null;
  return p;
}

// ---------- שרת ----------
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const path = u.pathname;
  try {
    if (req.method === 'OPTIONS') return send(res, 204, '');
    if (path === '/health') return send(res, 200, { ok: true });

    // ----- כניסה -----
    if (path === '/auth/v1/otp' && req.method === 'POST') {
      const email = String(json(await readBody(req, 4096)).email || '').trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return send(res, 400, { msg: 'invalid email' });
      // לא מגלים אם המייל מורשה – תמיד אותה תשובה
      if (!ALLOWED.includes(email)) { log(`ניסיון כניסה ממייל לא מורשה: ${email}`); return send(res, 200, {}); }
      const c = canSend(email);
      if (c !== 'ok') return send(res, 429, { msg: 'rate limit', error_code: 'over_email_send_rate_limit' });
      const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
      otps.set(email, { hash: sha(`${email}:${code}`), exp: Date.now() + 10 * 60e3, tries: 0, sentAt: Date.now() });
      sendLog.push(Date.now());
      try { await deliverCode(email, code); } catch (e) { log('שליחת מייל נכשלה:', e.message); otps.delete(email); return send(res, 502, { msg: 'email failed' }); }
      return send(res, 200, {});
    }
    if (path === '/auth/v1/verify' && req.method === 'POST') {
      const b = json(await readBody(req, 4096));
      const email = String(b.email || '').trim().toLowerCase(); const token = String(b.token || '').replace(/\D/g, '');
      const o = otps.get(email);
      if (!o || o.exp < Date.now() || o.tries >= 5) { otps.delete(email); return send(res, 403, { msg: 'Token has expired or is invalid', error_code: 'otp_expired' }); }
      o.tries++;
      const a = Buffer.from(o.hash); const bb = Buffer.from(sha(`${email}:${token}`));
      if (!crypto.timingSafeEqual(a, bb)) return send(res, 403, { msg: 'Token has expired or is invalid', error_code: 'otp_expired' });
      otps.delete(email);
      const user = await ensureUser(email);
      log(`כניסה: ${email}`);
      return send(res, 200, newSession(user));
    }
    if (path === '/auth/v1/token' && req.method === 'POST' && u.searchParams.get('grant_type') === 'refresh_token') {
      const rt = String(json(await readBody(req, 4096)).refresh_token || '');
      const k = sha(rt); const s = sessions[k];
      if (!s || s.exp < Date.now() || !ALLOWED.includes(s.email)) { delete sessions[k]; return send(res, 400, { msg: 'Invalid Refresh Token', error_code: 'refresh_token_not_found' }); }
      // רוטציה: הטוקן הישן נשאר תקף עוד 30 שניות בלבד (למקרה של בקשות במקביל או תשובה שלא הגיעה)
      if (!s.rotatedAt) { s.rotatedAt = Date.now(); s.exp = Math.min(s.exp, Date.now() + 30e3); }
      return send(res, 200, newSession({ id: s.uid, email: s.email }));
    }
    if (path === '/auth/v1/logout' && req.method === 'POST') {
      const c = bearer(req);
      if (c) { for (const [k, v] of Object.entries(sessions)) if (v.uid === c.sub) delete sessions[k]; saveSessions(); }
      return send(res, 204, '');
    }

    // ----- קבצים -----
    let m;
    if ((m = path.match(/^\/storage\/v1\/object\/sign\/documents\/(.+)$/))) {
      const rel = decodeURIComponent(m[1]);
      if (req.method === 'GET') {
        const t = u.searchParams.get('token') || ''; const [exp, sig] = t.split('.');
        const good = hmac(`file:${rel}:${exp}`);
        if (!exp || Number(exp) < Date.now() / 1000 || sig !== good) return send(res, 400, { message: 'invalid signature' });
        const p = safePath(rel); if (!p || !existsSync(p)) return send(res, 404, { message: 'Object not found' });
        res.writeHead(200, { ...CORS, 'Content-Type': MIME[extname(p).toLowerCase()] || 'application/octet-stream', 'Content-Length': statSync(p).size, 'Cache-Control': 'private, max-age=600' });
        return createReadStream(p).pipe(res);
      }
      if (req.method === 'POST') {
        const c = bearer(req); if (!c?.sub) return send(res, 401, { message: 'JWT invalid' });
        if (!rel.startsWith(`${c.sub}/`)) return send(res, 403, { message: 'not allowed' });
        const p = safePath(rel); if (!p || !existsSync(p)) return send(res, 404, { message: 'Object not found' });
        const ttl = Math.min(Number(json(await readBody(req, 4096)).expiresIn) || 600, 3600);
        const exp = Math.floor(Date.now() / 1000) + ttl;
        return send(res, 200, { signedURL: `/object/sign/documents/${rel.split('/').map(encodeURIComponent).join('/')}?token=${exp}.${hmac(`file:${rel}:${exp}`)}` });
      }
    }
    if ((m = path.match(/^\/storage\/v1\/object\/documents\/(.+)$/))) {
      const c = bearer(req); if (!c?.sub) return send(res, 401, { message: 'JWT invalid' });
      const rel = decodeURIComponent(m[1]);
      if (!rel.startsWith(`${c.sub}/`)) return send(res, 403, { message: 'new row violates row-level security policy' });
      const p = safePath(rel); if (!p) return send(res, 400, { message: 'bad path' });
      if (req.method === 'POST' || req.method === 'PUT') {
        if (existsSync(p) && req.headers['x-upsert'] !== 'true') return send(res, 409, { message: 'The resource already exists' });
        const data = await readBody(req, MAX_UPLOAD);
        mkdirSync(dirname(p), { recursive: true });
        writeFileSync(`${p}.tmp`, data); renameSync(`${p}.tmp`, p);
        return send(res, 200, { Key: `documents/${rel}` });
      }
    }

    // ----- נתונים: העברה ל-PostgREST -----
    if (path.startsWith('/rest/v1/')) {
      const h = {};
      for (const k of ['authorization', 'content-type', 'prefer', 'accept', 'range', 'accept-profile', 'content-profile']) if (req.headers[k]) h[k] = req.headers[k];
      if (h.authorization && !bearer(req)) return send(res, 401, { code: 'PGRST301', message: 'JWT expired' });
      const c = bearer(req);
      if (c && c.role !== 'authenticated') return send(res, 403, { message: 'forbidden role' });
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req, 2 * 1024 * 1024);
      const r = await fetch(`${PGRST}${path.slice(8)}${u.search}`, { method: req.method, headers: h, body });
      const out = Buffer.from(await r.arrayBuffer());
      const rh = { ...CORS, 'Content-Type': r.headers.get('content-type') || 'application/json' };
      if (r.headers.get('content-range')) rh['Content-Range'] = r.headers.get('content-range');
      res.writeHead(r.status, rh);
      return res.end(out);
    }
    return send(res, 404, { message: 'not found' });
  } catch (e) {
    log('שגיאה', req.method, path, e.message);
    if (!res.headersSent) send(res, e.status || 500, { message: e.status === 413 ? 'הקובץ גדול מדי' : 'server error' });
  }
});
server.requestTimeout = 60000;
server.listen(PORT, '0.0.0.0', () => log(`BALANZ server on :${PORT} · מיילים מורשים: ${ALLOWED.join(', ') || '—'} · מייל: ${SMTP.user ? SMTP.user : 'לא מוגדר (קודים בלוג)'}`));
