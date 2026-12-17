// GET /  (with ?key=…)   The judging app. A judge's link opens the judging screen; the control and team links open the control
// screen; the big screen link opens the wallpaper. With no key, or a key that no longer works: a short note.
import fs from 'fs';
import { html, query, now, esc, DEV } from './_lib/http.js';
import * as F from './_lib/judging.js';
import { access } from './_lib/access.js';

const APP = new URL('./_app.html', import.meta.url);
const note = (title, msg) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)}</title><link rel="icon" href="/icon.png" type="image/png">
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#FBF8FF;color:#1B1030;font:16px/1.5 system-ui,sans-serif}
main{max-width:420px;display:grid;gap:12px}img{width:96px}h1{margin:0;font-size:26px;line-height:1.15}p{margin:0;color:#6B5D86}</style>
</head><body><main><img src="/icon.png" alt=""><h1>${esc(title)}</h1><p>${msg}</p></main></body></html>`;

export default async (req, res) => {
  const q = query(req), t = now(req);
  let C;
  try { C = await F.config(); }
  catch (e) {
    console.error('setup failed', e.message);
    return html(res, 503, note('Not set up yet', `The app could not read the Google Sheet: ${esc(e.message)}. See docs/1-SETUP.md.`));
  }
  if (!process.env.LINK_SECRET || process.env.LINK_SECRET.length < 16) return html(res, 503, note('Not set up yet', 'LINK_SECRET is missing or too short. See docs/1-SETUP.md, step 4.'));
  const a = access(C, q, t);
  if (!a) return html(res, q.key ? 403 : 200, note(C.title, q.key ? 'This link does not work any more. Ask the organisers for a new one.' : 'Open the link the organisers gave you.'));
  // judging closed (Settings: Closed = Yes): a judge's iPad shows an empty page and forgets what it kept
  if (C.closed && a.kind === 'judge') return html(res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(C.title)}</title></head><body style="margin:0;background:#fff"><script>try{Object.keys(localStorage).filter(k=>k.indexOf('finals:')===0).forEach(k=>localStorage.removeItem(k));sessionStorage.clear();}catch(e){}</script></body></html>`);
  const kind = a.kind === 'control' ? 'control' : a.kind;
  const me = JSON.stringify({ email: a.id || kind, name: a.name || '', key: q.key, kind, shared: false, preview: !!a.preview, as: q.as || '', embed: false, dev: DEV }).replace(/</g, '\\u003c');
  html(res, 200, fs.readFileSync(APP, 'utf8').replace('/*__ME__*/null', me).replace('<title>Demo Day Finals</title>', `<title>${esc(C.title)}</title>`));
};
