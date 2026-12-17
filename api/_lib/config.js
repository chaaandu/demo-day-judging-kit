// Turns the four setup tabs into what the screens show. Read again on every refresh, so a fixed typo in the sheet shows
// within a few seconds. Column names are matched loosely (case and extra spaces don't matter).
//
// Settings  two columns: Setting | Value
// Judges    ID | Name | Photo
// Rubric    ID | Name | Short name | What is judged | What a 5 looks like
// Startups  ID | Name | One-liner | Founder 1 | Founder 1 photo | Founder 1 LinkedIn | Founder 2 … | Founder 3 … | Deck | One pager
//           (rows in the running order)
const low = s => String(s == null ? '' : s).toLowerCase().trim();
const norm = s => low(s).replace(/[^a-z0-9]+/g, ' ').trim();
const idOf = s => low(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// a photo cell: a web address, a Google Drive share link (the file shared as Anyone with the link), or a file name in public/photos
function photoUrl(v) {
  v = String(v || '').trim();
  if (!v) return '';
  const m = v.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/) || v.match(/docs\.google\.com\/uc\?.*id=([\w-]{20,})/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1200`;
  if (/^https?:\/\//i.test(v)) return v;
  return '/photos/' + v.replace(/^\/?(public\/)?photos\//, '');
}
// rows with a header row: [{ 'name': …, 'founder 1 photo': … }]
function table(rows) {
  const [head = [], ...rest] = rows || [];
  const h = head.map(norm);
  return rest.filter(r => r && r.some(v => String(v || '').trim())).map(r => Object.fromEntries(h.map((k, i) => [k, String(r[i] == null ? '' : r[i]).trim()])));
}
const yes = v => ['yes', 'y', 'true', '1', 'on'].includes(low(v));
function timing(v) { // "Pitch 7, Buffer 3, Q&A 5"
  const t = String(v || '').split(',').map(x => x.trim().match(/^(.*?)\s*(\d+(?:\.\d+)?)\s*(?:min(?:ute)?s?)?$/i)).filter(Boolean).map(m => [m[1].trim() || 'Time', Number(m[2])]);
  return t.length ? t : [['Pitch', 7], ['Buffer', 3], ['Q&A', 5]];
}

// the Event date as 2027-02-14, however Google Sheets shows it: 2027-02-14, 14/02/2027 (day first), 14 Feb 2027, Feb 14, 2027
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function dateOf(v) {
  v = String(v || '').trim();
  const pad = n => String(n).padStart(2, '0'), ok = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(d)}` : '';
  let m;
  if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return ok(m[1], +m[2], +m[3]);
  if ((m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) return ok(m[3], +m[2], +m[1]);
  if ((m = v.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*,?\s+(\d{4})$/i)) && MON.includes(m[2].toLowerCase())) return ok(m[3], MON.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  if ((m = v.match(/^([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})$/i)) && MON.includes(m[1].toLowerCase())) return ok(m[3], MON.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  return v;
}

function parse(setup) {
  const S = Object.fromEntries((setup.Settings || []).slice(1).filter(r => r && r[0]).map(r => [norm(r[0]), String(r[1] == null ? '' : r[1]).trim()]));
  const get = (...k) => { for (const x of k) if (S[norm(x)]) return S[norm(x)]; return ''; };
  const problems = [];

  const judges = table(setup.Judges).map(r => ({ id: idOf(r.id || r.name), name: r.name, photo: photoUrl(r.photo) })).filter(j => j.id && j.name);
  const criteria = table(setup.Rubric).map((r, i) => ({ id: idOf(r.id) || 's' + (i + 1), name: r.name, short: r['short name'] || r.name, about: r['what is judged'] || '', hint: r['what a 5 looks like'] || '' })).filter(c => c.name);
  const startups = table(setup.Startups).map(r => {
    const founders = [1, 2, 3].map(n => ({ name: r[`founder ${n}`] || '', photo: photoUrl(r[`founder ${n} photo`]), linkedin: r[`founder ${n} linkedin`] || '' })).filter(f => f.name);
    const links = [['Deck', r.deck], ['One pager', r['one pager']]].filter(l => l[1]);
    return { id: idOf(r.id || r.name), name: r.name, line: r['one liner'] || '', founders, links };
  }).filter(s => s.id && s.name);

  const dup = (a, what) => { const seen = new Set(); a.forEach(x => { if (seen.has(x.id)) problems.push(`Two ${what} have the ID "${x.id}". Every ID must be different.`); seen.add(x.id); }); };
  dup(judges, 'judges'); dup(criteria, 'rubric rows'); dup(startups, 'startups');
  if (!judges.length) problems.push('The Judges tab has no judges.');
  if (!criteria.length) problems.push('The Rubric tab has no rows.');
  if (!startups.length) problems.push('The Startups tab has no startups.');
  const date = dateOf(get('Event date'));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) problems.push('Settings: Event date must look like 2027-02-14 (year-month-day).');
  const tz = get('Time zone offset') || '+05:30';

  return {
    title: get('Event title') || 'Demo Day',
    headline: get('Big screen headline') || 'Demo Day',
    welcome: get('Big screen welcome') || 'Welcome to',
    date, tz: /^[+-]\d{2}:\d{2}$/.test(tz) ? tz : '+05:30',
    organiser: get('Organiser name') || 'The organisers',
    linksVersion: get('Links version') || '1',
    closed: yes(get('Closed')),
    cutouts: /cut/i.test(get('Photo style')), // "Cut-out": transparent PNGs that stand on the stage; anything else: round photos
    announced: get('Announced').split(',').map(idOf).filter(Boolean),
    timing: timing(get('Stage clock')),
    judges, criteria, startups, problems,
  };
}

export { parse, photoUrl, idOf, low, dateOf };
