// zoom_globe.mjs — 世界全体の地表の絵(face_far.js と同じ塗り方)を1枚に焼く。face_zoom.js が、切り出しの外と遠い距離で使う。2026-12-27。
// 使い方: node zoom_globe.mjs <左.json> <中.json> <右.json> <出力.webp>
//   切り出しは重ねて3枚(つなぎ目で気候の混ぜ方が変わらないように、端の150面は使わない): python3 -I mapstyle/tools/face_slice.py <世界フォルダ> <出力> --n 700 --at 0,0 (中は --at 0,350、右は --at 0,700)
// 1面を8画素で焼いて2画素に縮める(2800×1400)。透明度=水のしるし(0.5=水・1=陸)。面の平均の補正と、流量200より細い川は省く(この縮尺では見えない)。
import {createServer} from 'node:http';
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join, extname} from 'node:path';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright');
const DOCS = join(dirname(fileURLToPath(import.meta.url)), '../..'), [w0, w1, w2, out] = process.argv.slice(2);
const PAGE = `<!doctype html><meta charset=utf-8><script type="importmap">{"imports":{"three":"/apps/sekai-hex/design/vendor/three.module.min.js"}}</script><canvas id=o width=1400 height=1400></canvas><script type=module>
import * as THREE from 'three'; import {MapData} from '/apps/fantasy-war/face_class.js'; import {FaceGround} from '/apps/fantasy-war/face_ground.js'; import {FaceFar} from '/apps/fantasy-war/face_far.js'; import {FaceLand} from '/apps/fantasy-war/face_land.js';
window.go = async h => { const s = await (await fetch('/half' + h)).json(), G = s['地面'], w = s['世界']; G['流量'] = G['流量'].map(v => v < 200 ? 0 : v); const g = new FaceGround(new MapData(G, {seed: w['種'], W: w.W, H: w.H})); g.nodeOff = () => 0;
  const R = new THREE.WebGLRenderer({preserveDrawingBuffer: true}), F = new FaceFar(THREE, R, g, [], {land: new FaceLand(g, [])}), K = 50, S = 400, cv = document.getElementById('o'), c2 = cv.getContext('2d', {willReadFrequently: true}), im = c2.createImageData(100, 100), all = new Uint8ClampedArray(1400 * 1400 * 4);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const f = F.bake(i * K, h * 350 + j * K, S, 4, K, 'x'), a = new Uint8Array(S * S * 4); R.readRenderTargetPixels(f.crt, 0, 0, S, S, a);
    for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) { const v = [0, 0, 0, 0]; for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) { const k = ((y * 4 + p) * S + x * 4 + q) * 4; for (let z = 0; z < 3; z++) v[z] += a[k + z] ** 2; v[3] += a[k + 3]; } const k = ((i * 100 + y) * 1400 + j * 100 + x) * 4; for (let z = 0; z < 3; z++) all[k + z] = Math.sqrt(v[z] / 16); all[k + 3] = v[3] / 16; } }
  let b = ''; for (let i = 0; i < all.length; i += 32768) b += String.fromCharCode(...all.subarray(i, i + 32768)); return btoa(b); }; window.ok = 1;</script>`;
const T = {'.js': 'text/javascript'}, srv = createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/') { r.writeHead(200, {'content-type': 'text/html'}); return r.end(PAGE); } const f = u === '/half0' ? w0 : u === '/half1' ? w1 : u === '/half2' ? w2 : join(DOCS, u); if (!existsSync(f) || u.includes('..')) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': T[extname(f)] || 'application/json'}); r.end(readFileSync(f)); });
await new Promise(f => srv.listen(0, '127.0.0.1', f));
const br = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const half = await Promise.all([0, 1, 2].map(async h => { const p = await br.newPage(); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 600))); p.on('pageerror', e => console.log(e.message)); await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForFunction('window.ok'); return Buffer.from(await p.evaluate(h => go(h), h), 'base64'); }));
await br.close(); srv.close();
const all = Buffer.alloc(2800 * 1400 * 4); for (let y = 0; y < 1400; y++) for (const [h, a, b] of [[0, 0, 500], [1, 500, 850], [2, 850, 1400]]) half[h].copy(all, (y * 2800 + a * 2) * 4, (y * 1400 + (a - h * 350) * 2) * 4, (y * 1400 + (b - h * 350) * 2) * 4);
for (let i = 3; i < all.length; i += 4) all[i] = 128 + (all[i] >> 1);
writeFileSync(out + '.rgba', all); console.log(out + '.rgba 2800x1400(生の画素。webp には PIL で詰める: Image.frombytes("RGBA",(2800,1400),…).save(出力,quality=82,exact=True))');
