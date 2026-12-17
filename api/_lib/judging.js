// The judging: judges score each startup live on their iPads; the person running the event (the control screen) brings each
// startup up, and at the end taps Finish. Every startup is then placed by its average score across the judges
// (ties: more Fund votes, then the best single judge's score). This is the same logic Mesa used at Demo Day Finals, 28 Nov 2026.
//
// The Live tab is replayed in order: undo cancels the latest control action still standing (a judge's own "lock" is never undone);
// "reset" (Start fresh, after the dry run) starts everything again: rows before it, in both tabs, are ignored, never deleted.
// Scores: the latest row per judge and startup wins.
//
// Every screen asks for news every 2 seconds; the sheet is read at most every 2.5 seconds per running server (Google allows
// about 60 reads a minute), and a failed read serves the last good copy. A judge never sees another judge's scores.
import { readAll, add } from './store.js';
import { parse, low } from './config.js';
import { stamp } from './http.js';
import { links } from './links.js';

const ACTIONS = ['next', 'up', 'end', 'back', 'noshow', 'finish', 'unlock', 'lock'];
class JudgingError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

// ---- reading, with a short cache per warm server
const TTL = 2500;
let cache = null, inflight = null;
async function read(fresh) {
  if (!fresh && cache && Date.now() - cache.at < TTL) return cache.data;
  if (inflight) return inflight;
  inflight = readAll()
    .then(d => { cache = { at: Date.now(), data: d }; return d; })
    .catch(e => { if (cache && !fresh) return cache.data; throw e; })
    .finally(() => { inflight = null; });
  return inflight;
}
async function write(tab, obj, extra) {
  await add(tab, obj, extra);
  if (cache) cache.data[tab] = [...(cache.data[tab] || []), obj];
}
const config = async () => parse((await read()).setup);

// ---- the lineup, replayed from the control log
function replay(C, live) {
  const byId = id => C.startups.some(s => s.id === id), J = new Set(C.judges.map(j => j.id));
  let from = 0, resetAt = '';
  live.forEach((r, i) => { if (r.action === 'reset') { from = i + 1; resetAt = r.when; } });
  const acts = [];
  for (const r of live.slice(from)) {
    if (r.action === 'undo') { for (let i = acts.length - 1; i >= 0; i--) if (acts[i].action !== 'lock') { acts.splice(i, 1); break; } }
    else if (ACTIONS.includes(r.action)) acts.push(r);
  }
  const mine = acts.filter(a => a.action !== 'lock');
  const S = { current: null, upAt: null, next: null, done: [], noshow: [], finished: false, unlocked: {}, resetAt, last: mine[mine.length - 1] || null, vc: live.filter(r => r.action !== 'lock').length };
  const drop = (a, id) => a.filter(x => x !== id);
  for (const a of acts) {
    const id = a.startup, known = byId(id);
    if (a.action === 'next') S.next = known && id !== S.current ? id : null;
    else if (a.action === 'up' && known) {
      if (S.current && S.current !== id && !S.done.includes(S.current)) S.done.push(S.current);
      S.done = drop(S.done, id); S.noshow = drop(S.noshow, id); S.current = id; S.upAt = a.when; if (S.next === id) S.next = null;
    } else if (a.action === 'end') { if (S.current && !S.done.includes(S.current)) S.done.push(S.current); S.current = null; S.upAt = null; }
    else if (a.action === 'back' && known) { S.done = drop(S.done, id); S.noshow = drop(S.noshow, id); if (S.current === id) { S.current = null; S.upAt = null; } }
    else if (a.action === 'noshow' && known) {
      S.done = drop(S.done, id); if (S.current === id) { S.current = null; S.upAt = null; } if (S.next === id) S.next = null; if (!S.noshow.includes(id)) S.noshow.push(id);
    } else if (a.action === 'finish') { S.finished = a.note === 'open'; if (!S.finished) S.unlocked = {}; }
    else if (a.action === 'unlock' && known && J.has(low(a.note))) S.unlocked[low(a.note) + ':' + id] = a.when;
    else if (a.action === 'lock') delete S.unlocked[low(a.note) + ':' + id];
  }
  return S;
}
const pitched = S => [...S.done, ...(S.current ? [S.current] : [])];

function scoresOf(C, rows, S) { // m[judge][startup] = { s: [1..5 or 0], verdict: fund | pass | '', notes, at }
  const m = {}, J = new Set(C.judges.map(j => j.id)), known = new Set(C.startups.map(s => s.id));
  rows.filter(r => !S.resetAt || r.when > S.resetAt).forEach(r => {
    const j = low(r.judge);
    if (!J.has(j) || !known.has(r.startup)) return;
    (m[j] = m[j] || {})[r.startup] = { s: C.criteria.map(c => Math.max(0, Math.min(5, parseInt(r[c.id], 10) || 0))), verdict: ['fund', 'pass'].includes(r.verdict) ? r.verdict : '', notes: r.notes || '', at: r.when };
  });
  return m;
}
const complete = sc => !!sc && sc.s.every(v => v > 0); // every rubric scored; Fund / Don't fund is optional

async function state(fresh) {
  const d = await read(fresh), C = parse(d.setup);
  const S = replay(C, d.Live || []);
  return { C, S, scores: scoresOf(C, d.Scores || [], S), n: { live: (d.Live || []).length, scores: (d.Scores || []).length } };
}

// ---- results: the highest average score (over the judges who scored every rubric) wins. Ties: more Fund votes, then the best
// single judge's score. Fewer than half the judges can still say Fund: low conviction.
const sum = a => a.reduce((x, y) => x + y, 0), mean = a => a.length ? sum(a) / a.length : null;
const nullsLast = (a, b) => (a == null) - (b == null);
function results(st) {
  const { C, S, scores } = st, J = C.judges.map(j => j.id), name = id => (C.judges.find(j => j.id === id) || {}).name;
  const su = id => C.startups.find(s => s.id === id);
  const rows = pitched(S).map(id => {
    const per = J.map(e => {
      const sc = scores[e] && scores[e][id];
      return { judge: e, name: name(e), s: sc ? sc.s : null, total: complete(sc) ? sum(sc.s) : null, verdict: sc ? sc.verdict : '', notes: sc ? sc.notes : '', open: !!S.unlocked[e + ':' + id] };
    });
    const totals = per.filter(p => p.total != null).map(p => p.total);
    const fund = per.filter(p => p.verdict === 'fund').length, pass = per.filter(p => p.verdict === 'pass').length;
    return { id, best: totals.length ? Math.max(...totals) : null, fund, pass, total: sum(totals), avgScore: mean(totals),
      crit: C.criteria.map((c, i) => mean(per.filter(p => p.s && p.s[i] > 0).map(p => p.s[i]))), scored: totals.length, low: fund + pass > 0 && (fund + J.length - fund - pass) * 2 < J.length, per };
  });
  const key = r => [r.avgScore == null ? null : -r.avgScore, -r.fund, r.best == null ? null : -r.best];
  const cmp = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) { const n = nullsLast(x[i], y[i]); if (n) return n; if (x[i] != null && x[i] !== y[i]) return x[i] - y[i]; } return 0; };
  rows.sort((a, b) => cmp(a, b) || su(a.id).name.localeCompare(su(b.id).name));
  rows.forEach((r, i) => { r.pos = i > 0 && r.avgScore != null && !cmp(rows[i - 1], r) ? rows[i - 1].pos : i + 1; r.tie = r.avgScore != null && ((i > 0 && !cmp(rows[i - 1], r)) || (i < rows.length - 1 && !cmp(r, rows[i + 1]))); });
  return { judges: J.length, rows };
}

const liveOf = S => ({ current: S.current, next: S.next, pitched: pitched(S), noshow: S.noshow, finished: S.finished, reset: S.resetAt });
const judgesOf = C => C.judges.map(j => ({ id: j.id, name: j.name, photo: j.photo }));

// the big screen: the wallpaper only. No startups, no scores
const stageView = st => ({ mode: 'stage', title: st.C.title, headline: st.C.headline, welcome: st.C.welcome, n: st.n });

// after Finish, a judge sees every startup's average across all the judges (never another judge's own scores or notes)
function finalOf(st) {
  const R = results(st), gone = new Set(pitched(st.S));
  return { rows: R.rows.map(r => ({ id: r.id, pos: r.pos, tie: r.tie, avgScore: r.avgScore, scored: r.scored, fund: r.fund, crit: r.crit })),
    judges: R.judges, notPitched: st.C.startups.filter(s => !gone.has(s.id)).map(s => s.id) };
}
function judgeView(id, st, { preview = false } = {}) {
  const { C, S, scores } = st, e = low(id), me = C.judges.find(j => j.id === e) || { id: e, name: '', photo: '' };
  const unlocked = Object.keys(S.unlocked).filter(k => k.startsWith(e + ':')).map(k => k.slice(e.length + 1));
  return { mode: 'judge', preview, me, cutouts: C.cutouts, title: C.title, organiser: C.organiser, criteria: C.criteria, startups: C.startups,
    live: liveOf(S), mine: { scores: scores[e] || {}, unlocked }, final: S.finished ? finalOf(st) : null, n: st.n };
}
// control: the person running the event. team: the same screen, view only, and after Finish only the final order
function controlView(st, { canControl, t = new Date() }) {
  const { C, S, scores } = st, J = C.judges.map(j => j.id);
  const status = Object.fromEntries(C.startups.map(s => [s.id, Object.fromEntries(J.map(e => { const sc = scores[e] && scores[e][s.id]; return [e, complete(sc) ? 'done' : sc && (sc.s.some(v => v) || sc.verdict) ? 'partial' : '']; }))]));
  const last = S.last ? { action: S.last.action, startup: S.last.startup, note: S.last.note, by: S.last.by, at: S.last.when } : null;
  return { mode: 'control', cutouts: C.cutouts, canControl: canControl && !C.closed, closed: C.closed, isSuper: canControl && !C.closed, title: C.title, date: C.date, criteria: C.criteria,
    now: new Date().toISOString(), timing: C.timing, judges: judgesOf(C), startups: C.startups, live: { ...liveOf(S), done: S.done, upAt: S.upAt, last },
    status, unlocked: Object.keys(S.unlocked), results: canControl ? results(st) : rankView(st), vc: S.vc, n: st.n,
    links: canControl && !C.closed ? links(C, t) : null, problems: canControl ? C.problems : [] };
}
// the team's view of the results: the final order only, never a score, a vote or a note. Empty until Finish.
// Settings "Announced" pins the places announced on the day; everyone else keeps the order by average score.
function rankView(st) {
  if (!st.S.finished) return { rows: [], ranksOnly: true };
  const calc = results(st).rows.filter(r => r.avgScore != null).map(r => r.id);
  const pinned = st.C.announced.filter(id => calc.includes(id));
  const order = [...pinned, ...calc.filter(id => !pinned.includes(id))];
  return { rows: order.map((id, i) => ({ id, pos: i + 1, top: i < pinned.length })), ranksOnly: true };
}

// ---- writes
async function score(id, st, b, t) {
  const { C, S } = st, e = low(id), sid = String(b.startup || '');
  if (C.closed) throw new JudgingError(409, 'Judging is closed.');
  if (!C.startups.some(s => s.id === sid)) throw new JudgingError(404, 'That startup is not on the list.');
  if (!pitched(S).includes(sid)) throw new JudgingError(409, 'This startup has not pitched yet.');
  if (S.finished && !S.unlocked[e + ':' + sid]) throw new JudgingError(409, 'Scores are final now.');
  const s = Array.isArray(b.s) ? b.s : [];
  const row = { when: stamp(t), judge: e, name: (C.judges.find(j => j.id === e) || {}).name || e, startup: sid, verdict: ['fund', 'pass'].includes(b.verdict) ? b.verdict : '', notes: String(b.notes || '').slice(0, 2000) };
  C.criteria.forEach((c, i) => { const v = parseInt(s[i], 10); row[c.id] = v >= 1 && v <= 5 ? String(v) : ''; });
  await write('Scores', row, C.criteria.map(c => c.id));
  return row.when;
}
// a judge rescoring a startup the control screen opened for them says they are done: it locks again
async function done(id, st, b, t) {
  const e = low(id), sid = String(b.startup || '');
  if (!st.S.unlocked[e + ':' + sid]) return;
  await write('Live', { when: stamp(t), by: (st.C.judges.find(j => j.id === e) || {}).name || e, action: 'lock', startup: sid, note: e });
}
async function control(st, b, t) {
  const { C, S } = st, op = String(b.op || ''), id = String(b.startup || '');
  if (C.closed) throw new JudgingError(409, 'Judging is closed. The results stay as they are.');
  if (b.v != null && Number(b.v) !== S.vc) throw new JudgingError(409, 'The lineup just changed. Check it and try again.');
  const known = C.startups.some(s => s.id === id), J = new Set(C.judges.map(j => j.id));
  const row = { when: stamp(t), by: 'Control', action: op, startup: '', note: '' };
  if (['next', 'up', 'back', 'noshow'].includes(op)) {
    if (op === 'next' && !id) { /* clears Up next */ } else if (!known) throw new JudgingError(404, 'That startup is not on the list.');
    row.startup = id;
  } else if (op === 'end') { if (!S.current) throw new JudgingError(409, 'Nobody is pitching.'); }
  else if (op === 'finish') { row.note = b.note === 'close' ? 'close' : 'open'; }
  else if (op === 'unlock' || op === 'lock') {
    if (!J.has(low(b.note))) throw new JudgingError(404, 'That judge is not on the list.');
    if (!pitched(S).includes(id)) throw new JudgingError(409, 'That startup has not pitched.');
    if (op === 'unlock' && !S.finished) throw new JudgingError(409, 'Judges can still change their scores until you finish.');
    row.note = low(b.note); row.startup = id;
  }
  else if (op === 'undo') { if (!S.last) throw new JudgingError(409, 'There is nothing to undo.'); }
  else if (op === 'reset') { /* Start fresh: the control link only */ }
  else throw new JudgingError(400, 'Unknown action.');
  await write('Live', row);
}

export { JudgingError, config, state, judgeView, controlView, stageView, score, done, control, results, replay };
