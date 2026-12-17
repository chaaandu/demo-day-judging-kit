// node tests/sheets.mjs   The Google Sheets path, against a pretend Google (no network): signing in with the service
// account, making the Live and Scores tabs with headers, appending rows, adding a rubric column, reading everything back.
import crypto from 'crypto';
import fs from 'fs';

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
Object.assign(process.env, { SHEET_ID: 'sheet123', GOOGLE_SA_EMAIL: 'judging@x.iam.gserviceaccount.com', GOOGLE_SA_KEY: JSON.stringify({ private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), client_email: 'judging@x.iam.gserviceaccount.com' }), DEMO: '' });
const setup = JSON.parse(fs.readFileSync(new URL('../demo/setup.json', import.meta.url), 'utf8'));
const book = { ...setup }; // tab -> rows
const calls = [];
const A1 = r => { const m = decodeURIComponent(r).match(/^'([^']+)'!([A-Z]+)(\d+)/); return { tab: m[1], row: +m[3] }; };
globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url), json = (j, s = 200) => ({ ok: s < 300, status: s, json: async () => j });
  if (u.host === 'oauth2.googleapis.com') { const a = new URLSearchParams(o.body).get('assertion').split('.'); const ok = crypto.createVerify('RSA-SHA256').update(a[0] + '.' + a[1]).verify(privateKey, Buffer.from(a[2], 'base64url')); return ok ? json({ access_token: 'tok', expires_in: 3600 }) : json({ error: 'bad sig' }, 400); }
  if (o.headers.Authorization !== 'Bearer tok') return json({ error: { message: 'no auth' } }, 401);
  const p = u.pathname.replace('/v4/spreadsheets/sheet123', ''); calls.push((o.method || 'GET') + ' ' + p);
  if (p === '' && u.searchParams.get('fields')) return json({ sheets: Object.keys(book).map(title => ({ properties: { title } })) });
  if (p === ':batchUpdate') { const t = JSON.parse(o.body).requests[0].addSheet.properties.title; book[t] = []; return json({}); }
  if (p === '/values:batchGet') { const R = u.searchParams.getAll('ranges'), miss = R.find(r => !book[A1(r).tab]); if (miss) return json({ error: { message: 'Unable to parse range: ' + miss } }, 400);
    return json({ valueRanges: R.map(r => { const { tab, row } = A1(r); return { values: /A1:AZ1$/.test(r) ? book[tab].slice(0, 1) : book[tab].slice(row - 1) }; }) }); }
  const m = p.match(/^\/values\/([^:?]+)(:append)?$/);
  if (m && o.method === 'PUT') { const { tab, row } = A1(m[1]); const vals = JSON.parse(o.body).values; vals.forEach((v, i) => { book[tab][row - 1 + i] = v; }); return json({}); }
  if (m && m[2]) { const { tab } = A1(m[1]); book[tab].push(...JSON.parse(o.body).values); return json({}); }
  return json({ error: { message: 'unknown ' + p } }, 400);
};
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const { readAll, add } = await import('../api/_lib/store.js');
let d = await readAll();
ok(book.Live && book.Live[0].join() === 'When,By,Action,Startup ID,Note' && book.Scores[0][0] === 'When', 'Live and Scores tabs made, with headers');
ok(d.setup.Judges.length === 5 && d.Live.length === 0, 'setup read as rows; Live empty');
await add('Live', { when: '2027-02-14T10:00:00.000Z', by: 'Control', action: 'up', startup: 'kitchenos', note: '' });
await add('Scores', { when: '2027-02-14T10:05:00.000Z', judge: 'asha', name: 'Asha Rao', startup: 'kitchenos', verdict: 'fund', notes: 'good', s1: '4', s2: '5', s3: '3', s4: '4', s5: '5' }, ['s1', 's2', 's3', 's4', 's5']);
ok(book.Scores[0].join() === 'When,Judge ID,Judge,Startup ID,Verdict,Notes,s1,s2,s3,s4,s5', 'rubric columns added to the Scores header');
ok(book.Scores[1].join() === '2027-02-14T10:05:00.000Z,asha,Asha Rao,kitchenos,fund,good,4,5,3,4,5', 'a score row lands under the right headers');
await add('Scores', { when: '2027-02-14T10:06:00.000Z', judge: 'vikram', name: 'Vikram Shah', startup: 'kitchenos', verdict: '', notes: '', s1: '3', s2: '3', s3: '3', s4: '3', s5: '3', s6: '2' }, ['s1', 's2', 's3', 's4', 's5', 's6']);
ok(book.Scores[0].length === 12 && book.Scores[0][11] === 's6' && book.Scores[2][11] === '2', 'a new rubric row later: one more column, old rows untouched');
d = await readAll();
ok(d.Live[0].action === 'up' && d.Live[0].startup === 'kitchenos' && d.Live[0].by === 'Control', 'Live reads back as objects');
ok(d.Scores[0].judge === 'asha' && d.Scores[0].name === 'Asha Rao' && d.Scores[0].s2 === '5' && d.Scores[1].s6 === '2', 'Scores read back with rubric IDs');
const { state } = await import('../api/_lib/judging.js');
const st = await state(true);
ok(st.S.current === 'kitchenos' && st.scores.asha.kitchenos.s.join() === '4,5,3,4,5' && st.scores.asha.kitchenos.verdict === 'fund', 'the app sees KitchenOS on stage and Asha\'s score');
delete book.Live;
d = await readAll(); ok(book.Live && book.Live.length === 1 && d.Live.length === 0, 'Live deleted while running: made again, empty');
console.log(fails ? `\n${fails} failed` : '\nAll passed'); process.exit(fails ? 1 : 0);
