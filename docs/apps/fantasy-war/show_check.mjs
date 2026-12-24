// show_check.mjs — 報告で渡す前の検査(項目 m-show)。iPhone の大きさで開き、確かめる物が最初の画面に本当に映るかを測って、絵に残す。
// 使い方: node show_check.mjs <id> [--out 絵の置き場所] [--public(公開ハブの URL で開く)]
// 不合格が1つでもあれば終了コード1。合格した時だけ、報告に貼るリンクを出す。
// 見る事: 札(title・date・node・look)がそろう / 読み込みの失敗0 / どのパネルも画面の中に全部入る / 絵が一色でない / 3Dの物が切れず、小さすぎない / 印(赤い枠)が見える
import {createServer} from 'node:http';
import {readFileSync, existsSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join, extname, normalize} from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const {chromium} = createRequire(import.meta.url)('playwright');
const H = dirname(fileURLToPath(import.meta.url)), DOCS = join(H, '../..'), A = process.argv.slice(2), id = A.find((x, i) => !x.startsWith('--') && A[i - 1] !== '--out');
const OUT = A.includes('--out') ? A[A.indexOf('--out') + 1] : '/tmp/show_check', pub = A.includes('--public');
// 公開ハブの番地は、Git の接続先から求める(所有者名をファイルに書かない)
const PUB = execFileSync('python3', [join(DOCS, '../tools/hub_url.py')], {encoding: 'utf8'}).trim();
if (!id || !existsSync(join(H, 'shows', id + '.json'))) { console.log('使い方: node show_check.mjs <id>(shows/<id>.json が要る)'); process.exit(2); }
mkdirSync(OUT, {recursive: true});
const o = JSON.parse(readFileSync(join(H, 'shows', id + '.json'), 'utf8')), nodes = new Set(JSON.parse(readFileSync(join(H, 'items.json'), 'utf8')).items.map(i => i.id));
let bad = 0; const ng = m => { bad++; console.log('  不合格 ' + m); };
for (const k of ['title', 'date', 'node']) if (!o[k]) ng('札に ' + k + ' が無い');
if (o.id !== id) ng('札の id がファイル名と違う: ' + o.id); if (!nodes.has(o.node)) ng('仕事の地図に無い項目: ' + o.node);
let srv = null, base = PUB;
if (!pub) {
  const T = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css'};
  srv = createServer((q, r) => { const f = normalize(join(DOCS, decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(normalize(DOCS)) || !existsSync(f) || !extname(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': T[extname(f)] || 'application/octet-stream'}); r.end(readFileSync(f)); });
  await new Promise(f => srv.listen(0, '127.0.0.1', f)); base = 'http://127.0.0.1:' + srv.address().port + '/';
}
const url = (b, i) => b + 'apps/fantasy-war/parts_bench.html#show/' + id + (i ? '/' + (i + 1) : '');
const br = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
for (let i = 0; i < o.items.length; i++) {
  const it = o.items[i]; console.log((i + 1) + ' ' + it.name); if (!it.look) ng('見る所(look)が無い'); if (!it.panels || it.panels.length < 1 || it.panels.length > 3) ng('パネルは1〜3枚');
  // iPhone の Safari で、上下の帯を除いた大きさ(390×664)
  const cx = await br.newContext({viewport: {width: 390, height: 664}, deviceScaleFactor: 2, isMobile: true, hasTouch: true}), pg = await cx.newPage(), err = [];
  pg.on('pageerror', e => err.push(e.message)); pg.on('response', r => { if (r.status() < 400 || r.url().endsWith('favicon.ico')) return; if (r.frame() === pg.mainFrame()) err.push(r.status() + ' ' + r.url()); else console.log('  注意 中の画面の読み込み: ' + r.status() + ' ' + r.url()); });
  const t0 = Date.now(); await pg.goto(url(base, i)); let up = true;
  try { await pg.waitForFunction(() => window.__show && window.__show.ready || window.__err, null, {timeout: 90000}); } catch (e) { up = false; ng('90秒待っても映らない'); }
  const sec = ((Date.now() - t0) / 1000).toFixed(1); await pg.waitForTimeout(300);
  await pg.screenshot({path: join(OUT, id + '-' + (i + 1) + '.png')});
  if (up) {
    const r = await pg.evaluate(() => { const S = window.__show; if (!S) return {errors: [window.__err], pa: [], v: [], far: []}; const W = innerWidth, HH = innerHeight; S.drawNow();
      const pa = [...document.querySelectorAll('.pa')].map(e => { const b = e.getBoundingClientRect(), f = e.querySelector('.fa'); return {in: b.left >= 0 && b.top >= 0 && b.right <= W + .5 && b.bottom <= HH + .5, h: b.height, w: b.width, over: f ? f.scrollHeight - f.clientHeight : 0}; });
      const look = document.querySelector('.sh p').getBoundingClientRect();
      const v = S.views().map(v => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of S.pts()) { const q = p.clone().project(v.cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
        const c = v.cv, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, set = new Set(); let red = 0; for (let k = 0; k < d.length; k += 4) { if (d[k] > 190 && d[k + 1] < 60 && d[k + 2] < 60) red++; if (k % 164 === 0) set.add((d[k] >> 4) << 8 | (d[k + 1] >> 4) << 4 | d[k + 2] >> 4); }
        return {in: x0 >= -1 && x1 <= 1 && y0 >= -1 && y1 <= 1, big: Math.max(x1 - x0, y1 - y0) / 2, colors: set.size, red, mark: !!c.parentNode.querySelector('.pl i')}; });
      const far = S.fars().map(v => { const c = v.cv, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, set = new Set(); for (let k = 0; k < d.length; k += 164) set.add((d[k] >> 4) << 8 | (d[k + 1] >> 4) << 4 | d[k + 2] >> 4); return {left: v.left, colors: set.size, ...v.F.info()}; });
      return {errors: S.errors, pa, v, far, look: look.top >= 0 && look.bottom <= HH, scroll: document.scrollingElement.scrollHeight > HH + 1}; });
    r.errors.forEach(e => ng(e)); if (!r.look) ng('見る所の1行が画面の外'); if (r.scroll) ng('スクロールしないと見えない所がある');
    r.pa.forEach((p, k) => { if (!p.in) ng('パネル' + (k + 1) + 'が画面の外'); if (p.h < 150 || p.w < 150) ng('パネル' + (k + 1) + 'が小さい'); if (p.over > 1) ng('パネル' + (k + 1) + 'の数字が入りきらない'); });
    r.v.forEach((v, k) => { if (!v.in) ng('3D' + (k + 1) + ': 物が切れている'); if (v.big < .7) ng('3D' + (k + 1) + ': 物が小さい'); if (v.colors < 8) ng('3D' + (k + 1) + ': 一色に近い(映っていない)'); if (v.mark && v.red < 60) ng('3D' + (k + 1) + ': 印が見えない'); });
    (r.far || []).forEach((v, k) => { if (v.left) ng('風景' + (k + 1) + ': 焼けていない面が残っている'); if (v.colors < 20) ng('風景' + (k + 1) + ': 一色に近い(映っていない)'); console.log('  風景' + (k + 1) + ': 色' + v.colors + '・見えた面' + v.faces + '枚・絵' + Math.round(v.mb) + 'MB'); });
    console.log('  ' + sec + '秒・パネル' + r.pa.length + '枚' + r.v.map(v => '・3Dの幅か高さ' + Math.round(v.big * 100) + '%・色' + v.colors + (v.mark ? '・印' + v.red + '画素' : '')).join(''));
  }
  err.forEach(e => ng('読み込み: ' + e)); await cx.close();
}
await br.close(); if (srv) srv.close();
console.log('絵: ' + OUT + '/' + id + '-<番目>.png(目でも見ること)'); console.log(bad ? '不合格 ' + bad + '件。直してから渡す' : '合格。報告に貼るリンク:\n' + url(PUB, 0)); process.exit(bad ? 1 : 0);
