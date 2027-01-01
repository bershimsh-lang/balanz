// בונה קובץ index.html אחד (עם כל הקוד והעיצוב בפנים) לתיקייה dist – לאנדרואיד ולאתר.
const { build } = await import('esbuild').catch(() => import('/opt/npm-tools/node_modules/esbuild/lib/main.js')); // npm i esbuild
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
const r = await build({ entryPoints: ['js/app.js'], bundle: true, format: 'iife', target: 'es2020', write: false, minify: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('css/app.css', 'utf8');
const html = readFileSync('index.html', 'utf8')
  .replace('<link rel="stylesheet" href="css/app.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="js/app.js"></script>', `<script>\n${js}\n</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
for (const f of ['manifest.webmanifest', 'icon-512.png']) copyFileSync(f, `dist/${f}`);
writeFileSync('dist/sw.js', readFileSync('sw.js', 'utf8').replace(/const FILES = \[[^\]]*\];/, "const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-512.png'];"));
console.log('dist/index.html', (html.length / 1024).toFixed(0), 'KB');
