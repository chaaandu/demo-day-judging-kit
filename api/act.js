// POST /api/act/?key=…
//   a judge:    { op: 'score', startup, s: [one number per rubric, 0 = not picked], verdict: 'fund' | 'pass' | '', notes }
//               until Finish, then only a startup the control screen opened for them; { op: 'done', startup } locks it again
//   control:    { op: 'next' | 'up' | 'back' | 'noshow', startup, v }   v: how many control rows the screen was showing
//               { op: 'end' | 'undo', v }, { op: 'finish', note: 'open' | 'close', v }, { op: 'unlock' | 'lock', startup, note: judge id, v }
//               { op: 'reset', v }   Start fresh, after the dry run
// Answers with the same view as GET /api/state/.
import { send, body, now, sameOrigin, query } from './_lib/http.js';
import * as F from './_lib/judging.js';
import { access } from './_lib/access.js';
import { view } from './state.js';

export default async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  if (!sameOrigin(req)) return send(res, 405, { error: 'Not allowed.' });
  const t = now(req), b = await body(req), op = String(b.op || '');
  try {
    let st = await F.state(true);
    const a = access(st.C, query(req), t);
    if (!a) return send(res, 401, { error: 'This link does not work. Ask the organisers for a new one.' });
    if (st.C.closed && a.kind === 'judge') return send(res, 410, { error: 'Judging is over.' });
    let saved = null;
    if (a.kind === 'stage') return send(res, 403, { error: 'The big screen only shows.' });
    if (a.kind === 'judge') {
      if (a.preview) return send(res, 403, { error: 'Preview: nothing is saved.' });
      if (op === 'score') saved = await F.score(a.id, st, b, t);
      else if (op === 'done') await F.done(a.id, st, b, t);
      else return send(res, 403, { error: 'Only the control screen can do that.' });
    } else {
      if (!a.canControl) return send(res, 403, { error: 'This link is view only.' });
      await F.control(st, b, t);
    }
    st = await F.state();
    send(res, 200, { ...view(a, st, t), saved });
  } catch (e) {
    if (e instanceof F.JudgingError) return send(res, e.code, { error: e.message });
    console.error('act failed', e.message);
    send(res, 503, { error: 'Not saved. Check the connection and try again.' });
  }
};
