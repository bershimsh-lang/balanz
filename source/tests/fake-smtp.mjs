// שרת SMTP מזויף לבדיקות: מקבל מייל ב-TLS ושומר את קוד הכניסה לקובץ.
import tls from 'node:tls';
import { readFileSync, writeFileSync } from 'node:fs';
const OUT = process.env.OUT || '/tmp/gwtest/codes.json';
const codes = {};
tls.createServer({ key: readFileSync('/tmp/gwtest/key.pem'), cert: readFileSync('/tmp/gwtest/cert.pem') }, (s) => {
  let data = false; let buf = ''; let to = ''; let mail = ''; let auth = [];
  s.write('220 fake ESMTP\r\n');
  s.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\r\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 2);
      if (data) {
        if (line === '.') {
          data = false;
          const subj = mail.match(/^Subject: =\?UTF-8\?B\?(.+?)\?=/m);
          const text = subj ? Buffer.from(subj[1], 'base64').toString() : '';
          codes[to] = { code: text.match(/(\d{6})/)?.[1], subject: text, auth, at: Date.now() };
          writeFileSync(OUT, JSON.stringify(codes));
          s.write('250 queued\r\n');
        } else mail += `${line}\n`;
        continue;
      }
      if (/^EHLO/.test(line)) s.write('250-fake\r\n250-AUTH LOGIN PLAIN\r\n250 OK\r\n');
      else if (line === 'AUTH LOGIN') { auth = []; s.write('334 VXNlcm5hbWU6\r\n'); }
      else if (auth.length < 2 && /^[A-Za-z0-9+/=]+$/.test(line) && !line.startsWith('MAIL')) { auth.push(Buffer.from(line, 'base64').toString()); s.write(auth.length === 1 ? '334 UGFzc3dvcmQ6\r\n' : (auth[1] === 'app-pass-1234' ? '235 ok\r\n' : '535 bad creds\r\n')); }
      else if (line.startsWith('MAIL FROM')) s.write('250 ok\r\n');
      else if (line.startsWith('RCPT TO')) { to = line.match(/<(.+)>/)[1]; s.write('250 ok\r\n'); }
      else if (line === 'DATA') { data = true; mail = ''; s.write('354 go\r\n'); }
      else if (line === 'QUIT') { s.write('221 bye\r\n'); s.end(); }
      else s.write('500 ?\r\n');
    }
  });
}).listen(2465, '127.0.0.1', () => console.log('fake smtp 2465'));
