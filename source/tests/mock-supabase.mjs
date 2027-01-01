// שרת בדיקות מקומי שמחקה את Supabase: התחברות בקוד (קוד קבוע 123456), אחסון קבצים בזיכרון,
// והעברת /rest/v1 ל-PostgREST אמיתי מעל Postgres עם הסכמה האמיתית. מגיש גם את האפליקציה מ-dist.
import http from 'node:http';
import crypto from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const PORT = Number(process.env.PORT || 8787);
const PGRST = process.env.PGRST || 'http://127.0.0.1:3300';
const SECRET = 'local-test-secret-local-test-secret-123456';
const DIST = new URL('../dist/', import.meta.url).pathname;
const USERS = { 'marina@example.com': '11111111-1111-1111-1111-111111111111', 'other@example.com': '22222222-2222-2222-2222-222222222222' };
const files = new Map();
export const log = [];

const b64u = (b) => Buffer.from(b).toString('base64url');
function jwt(sub, email, exp = 3600) {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({ sub, email, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + exp }));
  const s = crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${s}`;
}
function verify(token) {
  try {
    const [h, p, s] = token.split('.');
    if (crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url') !== s) return null;
    const c = JSON.parse(Buffer.from(p, 'base64url'));
    return c.exp > Date.now() / 1000 ? c : null;
  } catch { return null; }
}
const session = (email) => ({ access_token: jwt(USERS[email], email), refresh_token: `r-${email}`, expires_in: 3600, token_type: 'bearer', user: { id: USERS[email], email } });
const body = (req) => new Promise((res) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => res(Buffer.concat(c))); });
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Expose-Headers': '*' };
const send = (res, code, obj, type = 'application/json') => { res.writeHead(code, { ...cors, 'Content-Type': type }); res.end(typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj)); };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === 'OPTIONS') return send(res, 204, '');
  const raw = await body(req);
  const json = () => { try { return JSON.parse(raw.toString() || '{}'); } catch { return {}; } };
  log.push(`${req.method} ${u.pathname}`);

  if (u.pathname === '/auth/v1/otp') { const { email } = json(); return USERS[email] ? send(res, 200, {}) : send(res, 400, { msg: 'unknown user' }); }
  if (u.pathname === '/auth/v1/verify') { const { email, token } = json(); return token === '123456' && USERS[email] ? send(res, 200, session(email)) : send(res, 403, { msg: 'Token has expired or is invalid', error_code: 'otp_expired' }); }
  if (u.pathname === '/auth/v1/token') { const { refresh_token } = json(); const email = refresh_token?.slice(2); return USERS[email] ? send(res, 200, session(email)) : send(res, 400, { msg: 'Invalid Refresh Token' }); }
  if (u.pathname === '/auth/v1/logout') return send(res, 204, '');

  if ((u.pathname.match(/^\/storage\/v1\/object\/public-test\/(.+)$/))) {
    const f = files.get(decodeURIComponent(u.pathname.split('/public-test/')[1]));
    return f ? send(res, 200, f.data, f.type) : send(res, 404, 'nf', 'text/plain');
  }
  if (u.pathname.startsWith('/storage/v1/')) {
    const c = verify((req.headers.authorization || '').replace('Bearer ', ''));
    if (!c) return send(res, 401, { message: 'JWT invalid' });
    let m;
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/sign\/documents\/(.+)$/))) {
      const path = decodeURIComponent(m[1]);
      if (!path.startsWith(`${c.sub}/`) || !files.has(path)) return send(res, 400, { message: 'Object not found' });
      return send(res, 200, { signedURL: `/object/public-test/${encodeURIComponent(path)}` });
    }
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/documents\/(.+)$/)) && req.method === 'POST') {
      const path = decodeURIComponent(m[1]);
      if (!path.startsWith(`${c.sub}/`)) return send(res, 403, { message: 'new row violates row-level security policy' });
      files.set(path, { type: req.headers['content-type'], data: raw });
      return send(res, 200, { Key: `documents/${path}` });
    }
  }
  if (u.pathname === '/__files') return send(res, 200, [...files.keys()]);

  if (u.pathname.startsWith('/rest/v1/')) {
    const headers = { ...req.headers }; delete headers.host; delete headers['content-length']; delete headers.apikey;
    const r = await fetch(`${PGRST}${u.pathname.slice(8)}${u.search}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : raw });
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, { ...cors, 'Content-Type': r.headers.get('content-type') || 'application/json' });
    return res.end(buf);
  }

  // האפליקציה
  let p = join(DIST, u.pathname === '/' ? 'index.html' : u.pathname);
  if (!p.startsWith(DIST) || !existsSync(p)) return send(res, 404, 'not found', 'text/plain');
  return send(res, 200, readFileSync(p), MIME[extname(p)] || 'application/octet-stream');
});
server.listen(PORT, '127.0.0.1', () => console.log(`mock supabase on ${PORT}`));
