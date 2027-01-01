// מגיש את dist לבדיקות
import http from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
const D = new URL('../dist/', import.meta.url).pathname; const T = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript', '.webmanifest': 'application/json' };
http.createServer((q, r) => { const p = join(D, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!p.startsWith(D) || !existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': T[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); }).listen(8790, '127.0.0.1');
