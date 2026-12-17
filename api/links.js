// /links   The organiser's page with every private link. Asks for ADMIN_PASSWORD (set in Vercel) and nothing else.
// The control screen shows the judges' and big screen links too, once you are in.
import crypto from 'crypto';
import { html, body, now, esc, sameOrigin } from './_lib/http.js';
import * as F from './_lib/judging.js';
import { links } from './_lib/links.js';

const page = inner => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Links</title><link rel="icon" href="/icon.png" type="image/png">
<style>*{box-sizing:border-box}body{margin:0;background:#FBF8FF;color:#1B1030;font:16px/1.5 system-ui,sans-serif;padding:clamp(20px,5vw,56px)}
main{max-width:760px;margin:0 auto;display:grid;gap:18px}h1{margin:0;font-size:30px;line-height:1.1}h2{margin:10px 0 0;font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:#6B5D86}
p{margin:0;color:#6B5D86}.card{background:#fff;border:1px solid rgba(27,16,48,.09);border-radius:16px;padding:14px 16px;display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center}
.card b{font-size:16px}.card code{grid-column:1;font:13px ui-monospace,monospace;color:#6B5D86;word-break:break-all}.card button{grid-row:1/3;grid-column:2}
button{font:inherit;font-weight:700;padding:10px 16px;border-radius:999px;border:0;background:#1B1030;color:#fff;cursor:pointer}
input{font:inherit;padding:12px 14px;border-radius:12px;border:1px solid rgba(27,16,48,.16);width:100%;max-width:320px}form{display:flex;gap:10px;flex-wrap:wrap}
.warn{background:#FFF3DC;color:#7A4B00;border-radius:12px;padding:12px 14px}</style></head><body><main>${inner}</main>
<script>document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{navigator.clipboard.writeText(b.dataset.copy).then(()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1500);});});</script></body></html>`;
const ask = (msg = '') => page(`<h1>Links</h1><p>Enter the admin password you set in Vercel.</p>${msg ? `<p class="warn">${esc(msg)}</p>` : ''}
<form method="post"><input type="password" name="password" autocomplete="current-password" placeholder="Admin password" required autofocus><button>Show links</button></form>`);
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export default async (req, res) => {
  const pw = process.env.ADMIN_PASSWORD || '';
  if (pw.length < 8) return html(res, 503, page('<h1>Links</h1><p class="warn">ADMIN_PASSWORD is not set (8 characters or more). See docs/1-SETUP.md, step 4.</p>'));
  if (req.method !== 'POST') return html(res, 200, ask());
  if (!sameOrigin(req)) return html(res, 405, ask('Not allowed.'));
  const b = await body(req);
  if (!same(b.password || '', pw)) { await new Promise(r => setTimeout(r, 800)); return html(res, 401, ask('That password is not right.')); }
  let C; try { C = await F.config(); } catch (e) { return html(res, 503, page(`<h1>Links</h1><p class="warn">Could not read the Google Sheet: ${esc(e.message)}</p>`)); }
  const L = links(C, now(req));
  if (!L) return html(res, 200, page(`<h1>Links</h1><p class="warn">No links right now. Either LINK_SECRET is missing (16 characters or more), the Event date in Settings is empty, or the event is over (links stop at the end of the day after the Event date).</p>`));
  const host = `https://${req.headers['x-forwarded-host'] || req.headers.host}`.replace('https://localhost', 'http://localhost');
  const card = (t, sub, p) => `<div class="card"><b>${esc(t)}</b><code>${esc(host + p)}</code><button type="button" data-copy="${esc(host + p)}">Copy</button>${sub ? `<p style="grid-column:1">${esc(sub)}</p>` : ''}</div>`;
  const probs = C.problems.length ? `<div class="warn"><b>Fix these in the sheet:</b><br>${C.problems.map(esc).join('<br>')}</div>` : '';
  html(res, 200, page(`<h1>${esc(C.title)} · Links</h1><p>Anyone with a link is that person, with no sign-in. Share each one only with its owner. They work until ${esc(new Date(L.until).toUTCString().slice(0, 16))}.</p>${probs}
<h2>For you</h2>${card('Control screen', 'Run the lineup, see every score, Finish, results. Keep this one to yourself.', L.control)}
${card('Team (view only)', 'The lineup live; after Finish, the final order only. No scores.', L.team)}
${card('Big screen', 'The wallpaper for the projector. Shows no names or scores.', L.stage)}
<h2>Judges · one iPad each</h2>${L.judges.map(j => card(j.name, '', j.path)).join('')}`));
};
