// npm run check   Reads your sheet (keys from .env.local, or the demo with DEMO=1) and says what is missing or wrong:
// the tabs, every ID, the date, and whether each photo and link opens. Run it after you fill the sheet, and again the day before.
import fs from 'fs';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
process.chdir(root);
if (fs.existsSync('.env.local')) for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
}
if (!process.env.SHEET_ID) process.env.DEMO = '1';
const { readAll } = await import('../api/_lib/store.js');
const { parse } = await import('../api/_lib/config.js');

const ok = m => console.log('  ✓ ' + m), bad = m => { console.log('  ✗ ' + m); process.exitCode = 1; }, note = m => console.log('  · ' + m);
console.log(`\nChecking ${process.env.DEMO === '1' ? 'the demo sheet (demo/setup.json)' : 'your Google Sheet'}\n`);
let d;
try { d = await readAll(); ok('The sheet opens, and the app can write to it'); }
catch (e) { bad(e.message); console.log('\nSee docs/1-SETUP.md and docs/TROUBLESHOOTING.md.\n'); process.exit(1); }
const C = parse(d.setup);
C.problems.forEach(bad);
ok(`${C.title} on ${C.date || '(no date)'}: ${C.judges.length} judges, ${C.criteria.length} rubric rows, ${C.startups.length} startups`);
if (!process.env.LINK_SECRET || process.env.LINK_SECRET.length < 16) (process.env.DEMO === '1' ? note : bad)('LINK_SECRET is not set here (16+ characters). It must be set in Vercel.');
if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8) (process.env.DEMO === '1' ? note : bad)('ADMIN_PASSWORD is not set here (8+ characters). It must be set in Vercel.');
if (C.date && new Date(`${C.date}T23:59:59${C.tz}`).getTime() + 864e5 < Date.now()) bad('The Event date has passed, so every link has stopped. Change the Event date.');

const urls = [];
C.judges.forEach(j => j.photo ? urls.push([`Photo of judge ${j.name}`, j.photo]) : note(`Judge ${j.name} has no photo (initials show instead)`));
C.startups.forEach(s => {
  s.founders.forEach(f => f.photo ? urls.push([`Photo of ${f.name} (${s.name})`, f.photo]) : note(`${f.name} (${s.name}) has no photo (initials show instead)`));
  s.links.forEach(([l, u]) => urls.push([`${l} of ${s.name}`, u]));
  if (!s.founders.length) note(`${s.name} has no founders listed`);
});
for (const [what, u] of urls) {
  if (u.startsWith('/photos/')) { fs.existsSync(path.join('public', u)) ? ok(what) : bad(`${what}: public${u} is not in the repo`); continue; }
  try {
    const r = await fetch(u, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 judging-kit check' } });
    const type = r.headers.get('content-type') || '';
    if (!r.ok) bad(`${what}: does not open (${r.status}). If it is on Google Drive, share it as "Anyone with the link".`);
    else if (/photo/i.test(what) && !type.startsWith('image/')) bad(`${what}: opens, but is not an image. If it is on Google Drive, share it as "Anyone with the link".`);
    else if (/accounts\.google\.com/.test(r.url)) bad(`${what}: asks to sign in. Share it as "Anyone with the link".`);
    else ok(what);
  } catch (e) { bad(`${what}: ${e.message}`); }
}
console.log(process.exitCode ? '\nFix the ✗ lines, then run npm run check again.\n' : '\nAll good.\n');
