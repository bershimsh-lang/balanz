// כתובת השרת: ה-NAS בבית, דרך הרשת הפרטית של Tailscale.
// (אותו קוד עובד גם מול Supabase: כתובת הפרויקט + anon key.)
// אפשר לשנות כאן, או במסך הראשון של האפליקציה (נשמר במכשיר).
const BUILT_IN = { url: 'http://100.114.72.42:8000', key: 'balanz' };

let saved = {};
try { saved = JSON.parse(localStorage.getItem('tl2.config')) || {}; } catch { /* אין */ }
const o = globalThis.TL_CONFIG || (saved.url ? saved : BUILT_IN);
export const SUPABASE_URL = (o.url || BUILT_IN.url).replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = o.key || BUILT_IN.key;
export const isConfigured = () => !SUPABASE_URL.includes('YOUR-PROJECT') && !SUPABASE_ANON_KEY.includes('YOUR-ANON');
export function saveConfig(url, key) { localStorage.setItem('tl2.config', JSON.stringify({ url: url.trim(), key: key.trim() })); }
