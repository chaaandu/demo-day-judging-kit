// npm test   Runs a whole event against the demo (no Google): links, lineup, scoring, privacy, Finish, results, rescoring,
// closing. Starts its own server on port 3999 with a scratch copy of demo/setup.json.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'judging-'));
const SETUP = path.join(tmp, 'setup.json'), STORE = path.join(tmp, 'store.json');
const base = JSON.parse(fs.readFileSync(path.join(root, 'demo/setup.json'), 'utf8'));
const setSetting = (k, v) => { const s = JSON.parse(fs.readFileSync(SETUP, 'utf8')); const r = s.Settings.find(x => x[0] === k); if (r) r[1] = v; else s.Settings.push([k, v]); fs.writeFileSync(SETUP, JSON.stringify(s)); };
fs.writeFileSync(SETUP, JSON.stringify(base));
const env = { ...process.env, DEMO: '1', DEMO_SETUP: SETUP, DEMO_STORE: STORE, LINK_SECRET: 'test-secret-0123456789', ADMIN_PASSWORD: 'test-password', PORT: '3999', SHEET_ID: '' };
const srv = spawn('node', [path.join(root, 'scripts/dev.mjs')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.once('data', r));
const B = 'http://localhost:3999';
let fails = 0;
const wait = () => new Promise(r => setTimeout(r, 2700)); // the app reads the sheet at most every 2.5 seconds
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
try {
  Object.assign(process.env, { LINK_SECRET: env.LINK_SECRET });
  const { parse, photoUrl } = await import('../api/_lib/config.js');
  const { links } = await import('../api/_lib/links.js');
  const C = parse(base), L = links(C);
  const key = p => new URL(B + p).searchParams.get('key');
  const as = p => ({
    page: (extra = '') => fetch(B + '/?key=' + key(p) + extra).then(async r => ({ s: r.status, t: await r.text() })),
    get: (h = {}) => fetch(B + '/api/state/?key=' + key(p), { headers: h }).then(async r => ({ s: r.status, j: await r.json() })),
    post: o => fetch(B + '/api/act/?key=' + key(p), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }).then(async r => ({ s: r.status, j: await r.json() })),
  });
  const CT = as(L.control), TM = as(L.team), ST = as(L.stage), [J1, J2, J3, J4] = L.judges.map(j => as(j.path));
  const v = async () => (await CT.get()).j.vc;

  // the sheet
  ok(C.judges.length === 4 && C.criteria.length === 5 && C.startups.length === 6 && !C.problems.length, 'demo sheet: 4 judges, 5 rubric rows, 6 startups, no problems');
  ok(photoUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view?usp=sharing') === 'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOpQrStUvWxYz012345&sz=w1200', 'a Drive share link becomes an image address');
  ok(photoUrl('asha.jpg') === '/photos/asha.jpg' && photoUrl('https://x.com/a.png') === 'https://x.com/a.png', 'a file name means public/photos; a web address stays');
  ok(parse({ ...base, Settings: [['Setting', 'Value'], ['Event date', 'next Friday']] }).problems.some(p => /Event date/.test(p)), 'a date the app cannot read is reported');
  ok(['2027-02-14', '14/02/2027', '14 Feb 2027', 'February 14, 2027'].every(d => parse({ ...base, Settings: [['Setting', 'Value'], ['Event date', d]] }).date === '2027-02-14'), 'dates as Google Sheets shows them are understood');
  ok(parse({ ...base, Judges: [['ID', 'Name', 'Photo'], ['', 'Asha Rao', ''], ['asha-rao', 'Someone', '']] }).problems.some(p => /Two judges/.test(p)), 'two judges with the same ID are reported');

  // pages and links
  let r = await fetch(B + '/'); ok(r.status === 200 && /Open the link/.test(await r.text()), 'no key: "open the link you were given"');
  r = await fetch(B + '/?key=abcdefghijklmnopqrstuvwx'); ok(r.status === 403, 'a made-up key is refused');
  let p = await J1.page(); ok(p.s === 200 && p.t.includes('"kind":"judge"') && p.t.includes('"email":"asha"') && p.t.includes('<title>Demo Day</title>'), 'a judge link opens the judging screen');
  p = await CT.page(); ok(p.t.includes('"kind":"control"'), 'the control link opens the control screen');
  r = await fetch(B + '/links'); ok(r.status === 200 && /Admin password/.test(await r.text()), '/links asks for the password');
  r = await fetch(B + '/links', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'password=nope' }); ok(r.status === 401, '/links: wrong password refused');
  r = await fetch(B + '/links', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'password=test-password' }); const lt = await r.text();
  ok(r.status === 200 && lt.includes(key(L.control)) && lt.includes(key(L.judges[0].path)) && lt.includes('Big screen'), '/links: the right password shows every link');
  r = await fetch(B + '/icon.png'); ok(r.status === 200 && /image/.test(r.headers.get('content-type')), 'static files load');

  // who sees what
  let s = await CT.get(); ok(s.j.mode === 'control' && s.j.canControl && s.j.links && s.j.links.judges.length === 4, 'control: runs it, with the judges\' links');
  s = await TM.get(); ok(s.j.mode === 'control' && !s.j.canControl && !s.j.links, 'team: view only, no links');
  s = await ST.get(); ok(s.j.mode === 'stage' && s.j.headline === 'Demo Day' && !JSON.stringify(s.j).includes('startups'), 'big screen: wallpaper only');
  s = await J1.get(); ok(s.j.mode === 'judge' && s.j.me.name === 'Asha Rao' && !s.j.results && !s.j.status, 'judge: no results, no one else\'s status');
  ok((await TM.post({ op: 'up', startup: 'kitchenos' })).s === 403 && (await J1.post({ op: 'up', startup: 'kitchenos' })).s === 403 && (await ST.post({ op: 'up', startup: 'kitchenos' })).s === 403, 'only the control link changes the lineup');

  // the lineup and scoring
  ok((await J1.post({ op: 'score', startup: 'kitchenos', s: [3, 3, 3, 3, 3] })).s === 409, 'no scoring before a startup pitches');
  r = await CT.post({ op: 'next', startup: 'kitchenos', v: await v() }); ok(r.j.live.next === 'kitchenos', 'Up next');
  ok((await CT.post({ op: 'up', startup: 'kitchenos', v: 0 })).s === 409, 'a stale screen is refused (two people tapping at once)');
  r = await CT.post({ op: 'up', startup: 'kitchenos', v: await v() }); ok(r.j.live.current === 'kitchenos', 'Bring up: KitchenOS on stage');
  r = await J1.post({ op: 'score', startup: 'kitchenos', s: [4, 5, 4, 3, 5], verdict: 'fund', notes: 'strong team' }); ok(r.s === 200 && r.j.mine.scores.kitchenos.s.join() === '4,5,4,3,5', 'judge 1 scores');
  await J2.post({ op: 'score', startup: 'kitchenos', s: [3, 3, 0, 0, 0] });
  s = await CT.get(); ok(s.j.status.kitchenos.asha === 'done' && s.j.status.kitchenos.vikram === 'partial', 'control sees done / partly done');
  s = await J2.get(); ok(!JSON.stringify(s.j).includes('strong team') && s.j.mine.scores.kitchenos.s[0] === 3, 'judge 2 never sees judge 1\'s scores or notes');
  await CT.post({ op: 'up', startup: 'tutorloop', v: await v() });
  await CT.post({ op: 'up', startup: 'threadback', v: await v() });
  await CT.post({ op: 'noshow', startup: 'shiftly', v: await v() });
  r = await CT.post({ op: 'undo', v: await v() }); ok(!r.j.live.noshow.includes('shiftly'), 'Undo the No show');
  await CT.post({ op: 'noshow', startup: 'shiftly', v: await v() });
  r = await CT.post({ op: 'end', v: await v() }); ok(r.j.live.current === null && r.j.live.done.join() === 'kitchenos,tutorloop,threadback', 'End pitch: 3 pitched');
  const sheet = [[J1, [5, 5, 4, 4, 5], [3, 3, 3, 3, 3], [2, 2, 2, 2, 2]], [J2, [4, 4, 4, 4, 4], [5, 5, 5, 5, 5], [3, 3, 3, 3, 3]], [J3, [3, 3, 3, 3, 3], [4, 4, 4, 4, 4], [5, 5, 5, 5, 5]], [J4, [4, 4, 4, 4, 4], [4, 4, 4, 4, 4], [4, 4, 4, 4, 4]]];
  for (const [J, a, b, c] of sheet) {
    await J.post({ op: 'score', startup: 'kitchenos', s: a, verdict: 'fund' });
    await J.post({ op: 'score', startup: 'tutorloop', s: b, verdict: J === J1 ? 'pass' : 'fund' });
    await J.post({ op: 'score', startup: 'threadback', s: c });
  }
  s = await CT.get(); const R = s.j.results.rows;
  ok(R.map(x => x.id).join() === 'tutorloop,kitchenos,threadback' && R[0].avgScore === 20 && R[0].fund === 3, 'results by average score: TutorLoop 20 first');
  ok(R[1].avgScore === 19.5 && R[1].fund === 4 && R[2].avgScore === 17.5 && R[1].scored === 4, 'KitchenOS 19.5 (4 Fund), Threadback 17.5');
  s = await TM.get(); ok(!s.j.results.rows.length && s.j.results.ranksOnly, 'team: no results before Finish');

  // Finish
  ok((await CT.post({ op: 'unlock', startup: 'kitchenos', note: 'asha', v: await v() })).s === 409, 'no rescoring unlock before Finish');
  r = await CT.post({ op: 'finish', note: 'open', v: await v() }); ok(r.j.live.finished, 'Finish');
  ok((await J1.post({ op: 'score', startup: 'kitchenos', s: [1, 1, 1, 1, 1] })).s === 409, 'scores lock after Finish');
  s = await J1.get(); ok(s.j.final && s.j.final.rows[0].id === 'tutorloop' && !JSON.stringify(s.j.final).includes('"per"') && s.j.final.notPitched.includes('shiftly'), 'judges see averages only, and who did not pitch');
  s = await TM.get(); ok(s.j.results.rows.map(x => x.id).join() === 'tutorloop,kitchenos,threadback' && !JSON.stringify(s.j.results).includes('avgScore'), 'team: the order only, no scores');
  r = await CT.post({ op: 'unlock', startup: 'threadback', note: 'meera', v: await v() }); ok(r.j.unlocked.includes('meera:threadback'), 'control lets one judge rescore one startup');
  r = await J3.post({ op: 'score', startup: 'threadback', s: [1, 1, 1, 1, 1] }); ok(r.s === 200, 'that judge can change it');
  ok((await J3.post({ op: 'score', startup: 'kitchenos', s: [1, 1, 1, 1, 1] })).s === 409, 'but nothing else');
  await J3.post({ op: 'done', startup: 'threadback' });
  s = await CT.get(); ok(!s.j.unlocked.length && s.j.results.rows[2].avgScore === 12.5, 'Done locks it again; the new score counts');
  setSetting('Announced', 'kitchenos'); await wait();
  s = await TM.get(); ok(s.j.results.rows[0].id === 'kitchenos' && s.j.results.rows[0].top, 'Announced pins a place for the team');

  // links expire, Start fresh, Closed
  ok((await J1.get({ 'x-now': '2027-02-16T00:30:00+05:30' })).s === 401, 'links stop after the day after the event');
  ok((await J1.get({ 'x-now': '2027-02-15T22:00:00+05:30' })).s === 200, 'links still work the day after');
  r = await CT.post({ op: 'reset', v: await v() }); ok(r.j.live.reset && !r.j.live.pitched.length && !r.j.live.finished && !r.j.results.rows.length, 'Start fresh: a clean lineup, old rows ignored');
  s = await J1.get(); ok(!Object.keys(s.j.mine.scores).length && s.j.live.reset, 'judges start empty after Start fresh');
  const st = JSON.parse(fs.readFileSync(STORE, 'utf8')); ok(st.Scores.length > 10 && st.Live.length > 5, 'Start fresh never deletes rows');
  setSetting('Links version', '2'); await wait();
  ok((await J1.get()).s === 401 && (await as(links(parse(JSON.parse(fs.readFileSync(SETUP, 'utf8')))).judges[0].path).get()).s === 200, 'a new Links version retires old links; new ones work');
  setSetting('Links version', '1'); setSetting('Closed', 'Yes'); await wait();
  ok((await J1.get()).s === 410 && !(await J1.page()).t.includes('"kind"'), 'Closed: judges get an empty page');
  s = await CT.get(); ok(s.s === 200 && s.j.closed && !s.j.canControl, 'Closed: control still sees results, changes nothing');
  ok((await CT.post({ op: 'up', startup: 'kitchenos', v: s.j.vc })).s === 409, 'Closed: no changes');
} catch (e) { console.error(e); fails++; }
finally { srv.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(fails ? `\n${fails} failed` : '\nAll passed');
process.exit(fails ? 1 : 0);
