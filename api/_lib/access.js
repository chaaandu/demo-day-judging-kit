// Who is looking, from the private key in the address (links.js):
//   judge    their own scores; after Finish, every startup's average
//   control  runs the lineup and sees everything; can preview a judge's screen with &as=judge:<id> (nothing is saved)
//   team     the control screen without buttons; after Finish, only the final order
//   stage    the big screen: the wallpaper only
import { byKey } from './links.js';

function access(C, q, t) {
  const k = byKey(C, q.key, t);
  if (!k) return null;
  if (k.kind === 'judge') { const j = C.judges.find(x => x.id === k.id); return j ? { kind: 'judge', id: j.id, name: j.name } : null; }
  if (k.kind === 'control') {
    const as = String(q.as || '');
    if (as.startsWith('judge:')) { const j = C.judges.find(x => x.id === as.slice(6)); if (j) return { kind: 'judge', id: j.id, name: j.name, preview: true }; }
    return { kind: 'control', canControl: true };
  }
  if (k.kind === 'team') return { kind: 'control', canControl: false };
  return { kind: 'stage' };
}
export { access };
