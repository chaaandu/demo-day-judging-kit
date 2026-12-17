// Small helpers for the serverless functions: answers, request bodies, the clock.
const DEV = process.env.DEMO === '1' && !process.env.VERCEL;

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function html(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'no-referrer'); // the private key in the address never leaks to a linked site
  res.end(body);
}
const query = req => Object.fromEntries(new URL(req.url, 'http://x').searchParams);
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (/^\s*\{/.test(raw)) { try { return JSON.parse(raw); } catch (e) { return {}; } }
  return Object.fromEntries(new URLSearchParams(raw)); // a plain form post (the /links page)
}
// changes must come from this site's own pages
function sameOrigin(req) {
  const sfs = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (sfs && sfs !== 'same-origin' && sfs !== 'none') return false;
  const o = req.headers.origin; if (!o) return true;
  try { return new URL(o).host === (req.headers['x-forwarded-host'] || req.headers.host); } catch (e) { return false; }
}
// local demo only: an x-now header pretends it is another moment (tests). The live site always uses the real clock
function now(req) {
  if (DEV && req.headers['x-now']) { const d = new Date(req.headers['x-now']); if (!isNaN(d)) return d; }
  return new Date();
}
// row times never tie, so "which came last" is always clear
let lastStamp = 0;
const stamp = t => { lastStamp = Math.max(+t, lastStamp + 1); return new Date(lastStamp).toISOString(); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export { DEV, send, html, query, body, sameOrigin, now, stamp, esc };
