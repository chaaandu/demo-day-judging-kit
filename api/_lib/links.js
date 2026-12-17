// The private links. Nobody signs in: whoever opens a link is that person.
//   /?key=…  one per judge, one for the control screen (whoever runs the event), one view-only link for the team,
//            one for the big screen.
// A key is made from LINK_SECRET (a long random text you set once in Vercel) and the sheet's "Links version".
// Change Links version in Settings to retire every link at once (for example, if a link was shared by mistake).
// Links stop working at the end of the day after the event (Event date + 1, in the sheet's time zone).
import crypto from 'crypto';

const secret = () => String(process.env.LINK_SECRET || '');
const keyFor = (C, who) => crypto.createHmac('sha256', secret()).update(`judging:${C.linksVersion}:${who}`).digest('base64url').slice(0, 24);
const until = C => new Date(new Date(`${C.date}T23:59:59${C.tz}`).getTime() + 864e5);
const open = (C, t) => secret().length >= 16 && !!C.date && t < until(C);
const who = C => [...C.judges.map(j => 'judge:' + j.id), 'control', 'team', 'stage'];

// who a key belongs to: { kind: 'judge', id } | { kind: 'control' } | { kind: 'team' } | { kind: 'stage' } | null
function byKey(C, k, t = new Date()) {
  k = String(k || '');
  if (k.length !== 24 || !open(C, t)) return null;
  for (const w of who(C)) {
    if (crypto.timingSafeEqual(Buffer.from(k), Buffer.from(keyFor(C, w)))) return w.startsWith('judge:') ? { kind: 'judge', id: w.slice(6) } : { kind: w };
  }
  return null;
}
// every link, as paths (the page adds its own address)
function links(C, t = new Date()) {
  if (!open(C, t)) return null;
  const p = w => '/?key=' + keyFor(C, w);
  return { control: p('control'), team: p('team'), stage: p('stage'), judges: C.judges.map(j => ({ id: j.id, name: j.name, path: p('judge:' + j.id) })), until: until(C).toISOString() };
}
export { byKey, links, until };
