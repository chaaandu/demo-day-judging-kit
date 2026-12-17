// GET /api/state/?key=…   what this screen shows now (every screen asks every 2 seconds). See _lib/access.js for who sees what.
import { send, query, now } from './_lib/http.js';
import * as F from './_lib/judging.js';
import { access } from './_lib/access.js';

const view = (a, st, t) => a.kind === 'stage' ? F.stageView(st) : a.kind === 'judge' ? F.judgeView(a.id, st, { preview: !!a.preview }) : F.controlView(st, { canControl: a.canControl, t });

export default async (req, res) => {
  const t = now(req);
  let st;
  try { st = await F.state(); }
  catch (e) { console.error('state failed', e.message); return send(res, 503, { error: 'Could not load. Trying again.' }); }
  const a = access(st.C, query(req), t);
  if (!a) return send(res, 401, { error: 'This link does not work. Ask the organisers for a new one.' });
  if (st.C.closed && a.kind === 'judge') return send(res, 410, { error: 'Judging is over.' });
  send(res, 200, view(a, st, t));
};
export { view };
