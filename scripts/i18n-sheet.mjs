/**
 * Bàn dịch tiếng Việt — a local page for translating the site's Vietnamese by hand.
 *
 *   npm run translate        → http://127.0.0.1:5180 opens in the browser
 *
 * Every line of src/locales/vi.js sits beside its English source. What you type is saved as you
 * go to translations/vi-review.json (nothing else is touched); Claude applies that file to vi.js
 * afterwards. CSV export/import is there for working in Excel or Google Sheets instead.
 * Local only: the server listens on 127.0.0.1 and has no dependencies.
 */
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { exec } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.I18N_OUT || join(root, 'translations', 'vi-review.json'); // I18N_OUT: for testing
const PAGE = join(root, 'scripts', 'i18n-sheet.html');
const PORT = Number(process.env.PORT || 5180);

// Where each group of text appears, so a translator knows what they are looking at.
const PLACES = {
  site: 'Tên và mô tả trang', meta: 'Tiêu đề tab và mô tả khi chia sẻ link', a11y: 'Trình đọc màn hình (không hiện trên màn hình)',
  lang: 'Nút đổi ngôn ngữ', common: 'Chữ dùng chung', nav: 'Menu chính', cta: 'Nút kêu gọi (Ứng tuyển...)', footer: 'Chân trang',
  christmas: 'Trang trí Giáng sinh', home: 'Trang chủ', home2: 'Trang chủ (các phần bên dưới)', p8: 'Các trang trong (bản cũ, vẫn dùng)',
  p9: 'Khung các trang trong', building: 'Trang đang xây', sealed: 'Trang bị khóa / niêm phong', notFound: 'Trang 404',
  login: 'Đăng nhập', apply: 'Đơn ứng tuyển', status: 'Trạng thái hồ sơ', profile: 'Hồ sơ đặc vụ', dossier: 'Thẻ hồ sơ',
  divisions: 'Các Division', org: 'Tổ chức', teams: 'Các Team', roster: 'Danh sách thành viên', kp: 'Bảng chỉ số',
  wiki: 'Wiki', viewer: 'Trình xem', devlog: 'Trang Devlog', net: 'Mạng lưới đặc vụ (ai đang online)', music: 'Trình phát nhạc',
  notices: 'Thông báo', demo: 'Chế độ thử (demo)', hub: 'Trang quản trị', adminFlow: 'Quy trình duyệt hồ sơ (quản trị)',
};

function flat(obj, pre = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = pre ? `${pre}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else if (v && typeof v === 'object') flat(v, key, out);
  }
  return out;
}

async function rows() {
  const bust = `?t=${Date.now()}`; // read the current file every time the page loads
  const [{ default: vi }, { default: en }, { G }] = await Promise.all([
    import(pathToFileURL(join(root, 'src/locales/vi.js')).href + bust),
    import(pathToFileURL(join(root, 'src/locales/en.js')).href + bust),
    import(pathToFileURL(join(root, 'src/locales/glossary.js')).href + bust),
  ]);
  const V = flat(vi), E = flat(en);
  const keys = Object.keys(V);
  // English-only keys are missing in Vietnamese, except plural "one" forms (Vietnamese has no plural)
  Object.keys(E).forEach((k) => { if (!(k in V) && !k.endsWith('.one')) keys.push(k); });
  return {
    glossary: Object.values(G),
    places: PLACES,
    rows: keys.map((key) => ({ key, group: key.split('.')[0], en: E[key] ?? '', vi: V[key] ?? '' })),
  };
}

async function saved() {
  if (!existsSync(OUT)) return { entries: {} };
  try { return JSON.parse(await readFile(OUT, 'utf8')); } catch { return { entries: {} }; }
}

const body = (req) => new Promise((ok, no) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 5e6) req.destroy(); });
  req.on('end', () => ok(s)); req.on('error', no);
});
const send = (res, code, type, data) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(data); };

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) return send(res, 200, 'text/html; charset=utf-8', await readFile(PAGE));
    if (req.method === 'GET' && req.url === '/data') return send(res, 200, 'application/json', JSON.stringify({ ...(await rows()), saved: await saved() }));
    if (req.method === 'POST' && req.url === '/save') {
      // only accept requests from this page (no other site can write the file)
      const origin = req.headers.origin;
      if (origin && origin !== `http://127.0.0.1:${PORT}` && origin !== `http://localhost:${PORT}`) return send(res, 403, 'text/plain', 'forbidden');
      const data = JSON.parse(await body(req));
      if (!data || typeof data.entries !== 'object') return send(res, 400, 'text/plain', 'bad data');
      await mkdir(dirname(OUT), { recursive: true });
      await writeFile(OUT, JSON.stringify({ updated: new Date().toISOString(), entries: data.entries }, null, 2) + '\n');
      return send(res, 200, 'application/json', '{"ok":true}');
    }
    send(res, 404, 'text/plain', 'not found');
  } catch (e) {
    console.error(e);
    send(res, 500, 'text/plain', String(e.message || e));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}`;
  console.log(`Bàn dịch tiếng Việt: ${url}\nBản dịch được lưu vào translations/vi-review.json. Ctrl+C để tắt.`);
  if (!process.argv.includes('--no-open')) exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open ${url}` : `xdg-open ${url}`);
});
