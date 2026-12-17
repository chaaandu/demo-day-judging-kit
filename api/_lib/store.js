// Where everything is kept: one Google Sheet.
//   You fill:    Settings, Judges, Rubric, Startups   (see docs/2-FILL-THE-SHEET.md)
//   The app adds: Live    the control log (who is pitching, no shows, finish…), one row per action, never edited
//                 Scores  one row per save by a judge; the latest row per judge and startup counts
// Both app tabs are append-only: nothing is ever overwritten, so nothing is lost if two iPads save at once.
//
// Local demo (DEMO=1, no Google): the setup comes from demo/setup.json and the two app tabs go to .data/demo-store.json.
import fs from 'fs';
import path from 'path';
import * as G from './sheets.js';
import { DEV } from './http.js';

const SETUP_TABS = ['Settings', 'Judges', 'Rubric', 'Startups'];
const HEAD = {
  Live: ['When', 'By', 'Action', 'Startup ID', 'Note'],
  Scores: ['When', 'Judge ID', 'Judge', 'Startup ID', 'Verdict', 'Notes'], // then one column per rubric ID
};
const KEY = { When: 'when', By: 'by', Action: 'action', 'Startup ID': 'startup', Note: 'note', 'Judge ID': 'judge', Judge: 'name', Verdict: 'verdict', Notes: 'notes' };

const DEMO_SETUP = process.env.DEMO_SETUP || path.resolve('demo/setup.json');
const DEMO_STORE = process.env.DEMO_STORE || path.resolve('.data/demo-store.json');
const demoRead = () => { try { return JSON.parse(fs.readFileSync(DEMO_STORE, 'utf8')); } catch (e) { return {}; } };
const demoWrite = j => { fs.mkdirSync(path.dirname(DEMO_STORE), { recursive: true }); fs.writeFileSync(DEMO_STORE, JSON.stringify(j, null, 1)); };

let have = null; // the tabs this sheet has (asked once per warm instance)
const heads = {}; // the header row of each app tab, as it is in the sheet
async function ensure() {
  if (have) return;
  const t = await G.tabs();
  const miss = SETUP_TABS.filter(x => !t.includes(x));
  if (miss.length) throw new Error('The sheet has no ' + miss.join(', ') + ' tab. Start from the template in template/ (docs/1-SETUP.md).');
  for (const tab of ['Live', 'Scores']) if (!t.includes(tab)) { await G.addTab(tab); await G.update(`'${tab}'!A1`, [HEAD[tab]]); }
  have = true;
}
const toObjs = (rows, tab) => {
  const [head = [], ...rest] = rows;
  heads[tab] = head.map(String);
  return rest.filter(r => r.some(v => String(v || '').trim())).map(r => Object.fromEntries(head.map((h, j) => [KEY[h] || String(h).trim(), r[j] == null ? '' : String(r[j])])));
};

// everything in one read: the four setup tabs as rows (config.js reads them), the two app tabs as objects
async function readAll() {
  if (DEV) {
    const setup = JSON.parse(fs.readFileSync(DEMO_SETUP, 'utf8')), d = demoRead();
    return { setup, Live: d.Live || [], Scores: d.Scores || [] };
  }
  await ensure();
  const ranges = [...SETUP_TABS.map(t => `'${t}'!A1:Z`), `'Live'!A1:Z`, `'Scores'!A1:AZ`];
  let v;
  try { v = await G.batchGet(ranges); }
  catch (e) { if (!/parse range/i.test(e.message)) throw e; have = null; await ensure(); v = await G.batchGet(ranges); } // a tab was deleted while running: make it again
  return { setup: Object.fromEntries(SETUP_TABS.map((t, i) => [t, v[i] || []])), Live: toObjs(v[4] || [], 'Live'), Scores: toObjs(v[5] || [], 'Scores') };
}

// one new row at the bottom of Live or Scores. extra: rubric IDs the Scores header must have (added at the end if missing)
async function add(tab, obj, extra = []) {
  if (DEV) { const d = demoRead(); (d[tab] = d[tab] || []).push(obj); demoWrite(d); return; }
  await ensure();
  let head = heads[tab];
  if (!head || !head.length) { const [r] = await G.batchGet([`'${tab}'!A1:AZ1`]); head = heads[tab] = (r && r[0] || []).map(String); }
  const want = [...HEAD[tab], ...extra].filter(h => !head.includes(h));
  if (want.length) { head = heads[tab] = [...head, ...want]; await G.update(`'${tab}'!A1`, [head]); }
  const rev = Object.fromEntries(Object.entries(KEY).map(([h, k]) => [k, h]));
  const row = head.map(h => { const k = KEY[h] || h; return obj[k] != null ? String(obj[k]) : obj[rev[h]] != null ? String(obj[rev[h]]) : ''; });
  await G.append(`'${tab}'!A1`, [row]);
}

export { readAll, add };
