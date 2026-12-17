// Runs the app on your laptop: http://localhost:3000
//   npm run demo   no Google needed: demo/setup.json is the sheet, scores go to .data/demo-store.json
//   npm run dev    your real Google Sheet, with the keys from .env.local (see .env.example)
import http from 'http';
import fs from 'fs';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
process.chdir(root);
if (fs.existsSync('.env.local')) for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
}
if (!process.env.SHEET_ID) process.env.DEMO = '1';
if (process.env.DEMO === '1') { process.env.LINK_SECRET ||= 'demo-secret-for-laptop-only'; process.env.ADMIN_PASSWORD ||= 'demo-password'; }
const PORT = Number(process.env.PORT || 3000);
const H = {
  '/': 'index', '/links': 'links', '/api/state': 'state', '/api/state/': 'state', '/api/act': 'act', '/api/act/': 'act',
};
const TYPES = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css', '.js': 'text/javascript', '.ico': 'image/x-icon' };
const mods = {};
http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  try {
    if (H[p]) { const f = H[p]; mods[f] ||= (await import(path.join(root, 'api', f + '.js'))).default; return await mods[f](req, res); }
    const file = path.join(root, 'public', path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
    if (file.startsWith(path.join(root, 'public')) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'); return fs.createReadStream(file).pipe(res);
    }
    res.statusCode = 404; res.end('Not found');
  } catch (e) { console.error(e); res.statusCode = 500; res.end('Error: ' + e.message); }
}).listen(PORT, () => {
  console.log(`\n  ${process.env.DEMO === '1' ? 'Demo (no Google)' : 'Your Google Sheet'} · http://localhost:${PORT}`);
  console.log(`  Links: http://localhost:${PORT}/links  (password: ${process.env.DEMO === '1' ? process.env.ADMIN_PASSWORD : 'your ADMIN_PASSWORD'})\n`);
});
