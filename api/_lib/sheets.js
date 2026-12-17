// Google Sheets through a service account (no packages needed).
// GOOGLE_SA_EMAIL  the service account's email (…@….iam.gserviceaccount.com)
// GOOGLE_SA_KEY    its private key, or the whole JSON key file pasted as it is
// SHEET_ID         the long id in the sheet's address: docs.google.com/spreadsheets/d/<SHEET_ID>/edit
import crypto from 'crypto';

const b64u = s => Buffer.from(s).toString('base64url');
function creds() {
  let key = String(process.env.GOOGLE_SA_KEY || '').trim(), email = String(process.env.GOOGLE_SA_EMAIL || '').trim();
  if (key.startsWith('{')) { try { const j = JSON.parse(key); key = j.private_key || ''; email = email || j.client_email || ''; } catch (e) { throw new Error('GOOGLE_SA_KEY looks like JSON but does not parse'); } }
  key = key.replace(/^["']+|["',]+$/g, '').replace(/\\n/g, '\n').replace(/\r/g, '');
  return { email, key };
}
let tok = null;
async function token() {
  if (tok && tok.exp > Date.now() + 60e3) return tok.value;
  const { email, key } = creds();
  if (!email || !key) throw new Error('GOOGLE_SA_EMAIL and GOOGLE_SA_KEY are not set');
  const iat = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }));
  let sig; try { sig = crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(key).toString('base64url'); }
  catch (e) { throw new Error('GOOGLE_SA_KEY is not a valid private key'); }
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }) });
  const j = await r.json();
  if (!r.ok) throw new Error('Google sign-in for the service account failed: ' + ([j.error, j.error_description].filter(Boolean).join(': ') || r.status));
  tok = { value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return tok.value;
}
async function call(path, opts = {}) {
  const id = process.env.SHEET_ID;
  if (!id) throw new Error('SHEET_ID is not set');
  const wait = a => new Promise(ok => setTimeout(ok, Math.min(5000, 500 * 2 ** a) * (0.7 + Math.random() * 0.6)));
  for (let a = 0; a < 5; a++) {
    let r;
    try { r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}${path}`, { ...opts, headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' } }); }
    catch (e) { if (a === 4 || (opts.method && opts.method !== 'GET')) throw e; await wait(a); continue; } // a write may have landed: never repeat it blind
    if (r.status === 429 || r.status >= 500) { if (a < 4) await wait(a); continue; }
    const j = await r.json();
    if (!r.ok) throw new Error('Google Sheets ' + r.status + ': ' + (j.error && j.error.message));
    return j;
  }
  throw new Error('Google Sheets is busy. Try again in a minute.');
}
const q = s => encodeURIComponent(s);
const tabs = () => call('?fields=sheets.properties(sheetId,title)').then(j => (j.sheets || []).map(s => s.properties.title));
const batchGet = ranges => call('/values:batchGet?' + ranges.map(r => 'ranges=' + q(r)).join('&')).then(j => (j.valueRanges || []).map(v => v.values || []));
const update = (range, values) => call(`/values/${q(range)}?valueInputOption=RAW`, { method: 'PUT', body: JSON.stringify({ values }) });
const append = (range, values) => call(`/values/${q(range)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: 'POST', body: JSON.stringify({ values }) });
const addTab = title => call(':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ addSheet: { properties: { title } } }] }) });
const saEmail = () => { try { return creds().email; } catch (e) { return ''; } };

export { tabs, batchGet, update, append, addTab, saEmail };
