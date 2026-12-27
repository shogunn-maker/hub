// verify_face_land.mjs — 場所の決まり(face_land.js)の検査。項目 m-face28cls。
// 使い方: node docs/apps/fantasy-war/verify_face_land.mjs   (最後の「板」の検査だけ、ブラウザ(playwright)が要る)
// 見る事: ①違う切り出し・違う順番から見ても同じ場所か ②水の上・急な所に無いか ③畑の広さが地図の割合に合うか、街の中に畑や森が無いか ④描く板(GLSL)と JavaScript の答えが同じか ⑤かかる時間
import {readFileSync, existsSync} from 'node:fs'; import {createServer} from 'node:http'; import {createRequire} from 'node:module'; import {dirname, join} from 'node:path'; import {fileURLToPath} from 'node:url';
import {MapData} from './face_class.js'; import {FaceGround} from './face_ground.js'; import {landOf, placeDwell, countIssues} from './face_dwell.js'; import {openSlice} from './face_zoom.js';
const H = dirname(fileURLToPath(import.meta.url)), J = f => JSON.parse(readFileSync(join(H, 'shows/data', f), 'utf8')); let ok = 0, ng = 0;
const T = (name, pass, note = '') => { pass ? ok++ : ng++; console.log((pass ? '合格 ' : '不合格 ') + name + (note ? ' … ' + note : '')); };
const open = s => { const w = s['世界'], m = new MapData(s['地面'], {seed: w['種'], W: w.W, H: w.H}), g = new FaceGround(m); return {g, m, L: landOf(s, g)}; };
// ① 同じ場所を、小さい切り出し(25×25面)と大きい切り出し(128×128面)から。端の6面は、地面の式が外を代用するので除く
const A = open(J('far_heiya.json')), B = openSlice(J('zoom_oka.json')), a = A.m, b = B.ground.map; let n = 0, bad = 0, far = 0, faces = 0; const list = [];
for (let r = Math.max(a.r0, b.r0) + 6; r < Math.min(a.r0 + a.n, b.r0 + b.n) - 6; r++) for (let c = Math.max(a.c0, b.c0) + 6; c < Math.min(a.c0 + a.n, b.c0 + b.n) - 6; c++) list.push([r, c]);
for (const [r, c] of list) A.L.face(r, c); for (const [r, c] of [...list].reverse()) { faces++; const p = A.L.face(r, c), q = new Map(B.land.face(r, c).map(e => [e.id, e])); if (p.length !== q.size) bad++; for (const e of p) { n++; const o = q.get(e.id); if (!o) { bad++; continue; } const d = A.g.distM(e.X, e.Y, o.X, o.Y); far = Math.max(far, d); if (d > 1) bad++; } }
T('違う切り出し・違う順番から見て、街・村・集落が同じ場所', n > 200 && bad === 0, `${faces}面・${n}か所、ずれ最大 ${far.toFixed(2)}m、食い違い ${bad}`);
let dif = 0, pts = 0; for (const [r, c] of list) for (let k = 0; k < 40; k++) { const X = c + (k * .61803) % 1, Y = r + (k + .5) / 40, p = A.L.at(X, Y), q = B.land.at(X, Y); pts++; if (Math.abs(p.farm - q.farm) > .1 || Math.abs(p.forest - q.forest) > .1 || Math.abs(p.town - q.town) > .1) dif++; }
T('違う切り出しから見て、畑・森・街の塗り分けが同じ', dif / pts < .002, `${pts}点のうち違い ${dif}`);
// ② ③
let M2 = 0, G2 = 0, lack = 0; for (const f of ['face_slice_sp36g.json', 'far_heiya.json', 'far_oka.json', 'far_kawaki.json']) { const s = J(f), {g, m, L} = open(s), t0 = performance.now(), P = placeDwell(s, g, L), ms = (performance.now() - t0) / m.n / m.n, C = countIssues(P, g), at = P.ents.filter(e => e.kind === '街').length;
  T(f + ': 水の上・15度より急な所に置いていない', C.issues.length === 0, `${P.ents.length}か所(街${at})。取れなかった 街${P.unplaced['街']}・村${P.unplaced['村']}・集落${P.unplaced['集落']}。1面 ${ms.toFixed(1)}ミリ秒`);
  let inF = 0, inW = 0; for (const e of P.ents) { const o = L.at(e.X, e.Y); if (o.farm > .5 * (1 - e.kd) + .3) inF++; if (o.forest > .5 * (1 - e.kd) + .35) inW++; } T(f + ': 街・村の真ん中に畑や森が無い', inF + inW === 0, `畑${inF}・森${inW}`);
  let S = 0, Q = 0, low = 0, k = 0; for (let i = 2; i < m.n - 2; i += 3) for (let j = 2; j < m.n - 2; j += 3) { const r = m.r0 + i, c = m.c0 + j, q = m.get('畑', r, c); if (!(q > .01)) continue; let u = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const X = c + (x + .5) / 16, Y = r + (y + .5) / 16; if (!g.sample(X, Y).water) u += L.at(X, Y).farm; } u /= 256; k++; S += u; Q += q; if (u < q * .5) low++; }
  if (k) { console.log(`参考 ${f}: 畑の広さ 地図 ${(Q / k * 100).toFixed(1)}% → 塗った所 ${(S / k * 100).toFixed(1)}%(${k}面の平均)。半分に届かない面 ${low}(平らな所が無い山・人の住む所が無い面)`); M2 += Q; G2 += S; } }
T('畑の広さの合計が、地図の割合の8割〜12割', G2 / M2 > .8 && G2 / M2 < 1.2, `${(G2 / M2 * 100).toFixed(0)}%`);
// ④ 板の絵を1枚焼いて読み戻し、同じ高さ・傾き・谷すじ・川の値で JavaScript に答えさせて比べる
{ const {chromium} = createRequire('/opt/')('playwright'), D = join(H, '../..'), ty = {html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json'};
  const page = `<!doctype html><meta charset=utf-8><script type="importmap">{"imports":{"three":"/apps/sekai-hex/design/vendor/three.module.min.js"}}</script><script type=module>
import * as THREE from 'three'; import {FaceZoom, openSlice} from '/apps/fantasy-war/face_zoom.js';
window.go = async (f, r, c, k) => { const s = await (await fetch('/apps/fantasy-war/shows/data/' + f)).json(), {ground, towns, land} = openSlice(s), R = window.R ||= new THREE.WebGLRenderer(), F = new FaceZoom(THREE, R, ground, towns, {rule: land}), u = F.u, S = 128;
  F.seat(r, c, k); u.tH.value = F.high(r, c, k, S, 4, 'H').texture; F.ready(r, c, k, S, 4); u.uMask.value = 1; const m = F.scratch('M', S); F.pass(F.mC, m); const K = F.read(m, S), Hh = F.read(F.scr.get('H' + (S + 8)), S + 8), Dd = F.read(F.scr.get('D' + (S + 8)), S + 8), N = S + 8, un = (x, y) => FaceZoom.un(Hh, (y * N + x) * 4), px = F.mx * k / S, pz = F.mz * k / S;
  let mx = [0, 0, 0], bad = [0, 0, 0], sum = [0, 0, 0], n = 0; for (let y = 0; y < S; y += 3) for (let x = 0; x < S; x += 3) { const I = x + 4, Q = y + 4, h = un(I, Q), sl = Math.hypot((un(I + 1, Q) - un(I - 1, Q)) / 2 / px, (un(I, Q + 1) - un(I, Q - 1)) / 2 / pz), i = (Q * N + I) * 4, fl = Hh[i + 3] / 255 * 2 - 1, w = Dd[i + 2] / 255 * 200, d = w ? (Dd[i] + (Dd[i + 1] + Dd[i + 3] / 255) / 255) / 255 * 8000 : 8000;
    const o = land.at(c + (x + .5) / S * k, r + (y + .5) / S * k, {fl, h, sl, d, w}), j = (y * S + x) * 4; n++; [o.forest, o.town, o.farm].forEach((v, q) => { const e = Math.abs(v - K[j + q] / 255); mx[q] = Math.max(mx[q], e); sum[q] += K[j + q] / 255; if (e > .2) bad[q]++; }); } return {n, bad, mx, avg: sum.map(v => +(v / n).toFixed(3))}; }; window.ok = 1;
</script>`;
  const sv = createServer((q, p) => { const u = decodeURIComponent(q.url.split('?')[0]), f = join(D, u); if (u === '/') { p.writeHead(200, {'content-type': ty.html}); return p.end(page); } if (!existsSync(f)) { p.writeHead(404); return p.end(); } p.writeHead(200, {'content-type': ty[f.split('.').pop()] || 'application/octet-stream'}); p.end(readFileSync(f)); }); await new Promise(f => sv.listen(0, f));
  const br = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']}), pg = await br.newPage(); pg.on('pageerror', e => console.log(e.message)); await pg.goto(`http://127.0.0.1:${sv.address().port}/`); await pg.waitForFunction('window.ok');
  for (const [f, r, c, k] of [['zoom_yama.json', 410, 430, 1], ['zoom_yama.json', 410.75, 431.5, .25], ['zoom_oka.json', 465, 579, 1], ['zoom_oka.json', 465.4375, 579.625, .0625]]) { const o = await pg.evaluate(a => go(...a), [f, r, c, k]); T(`板と JavaScript の答えが同じ(${f} 行${r} 列${c} 1面の${k}倍)`, Math.max(...o.bad) / o.n < .03, `${o.n}点のうち違い 森${o.bad[0]}・街${o.bad[1]}・畑${o.bad[2]}(最大の差 畑${o.mx[2].toFixed(2)}、平均 森${o.avg[0]}・街${o.avg[1]}・畑${o.avg[2]})`); }
  await br.close(); sv.close(); }
console.log(`合計 合格 ${ok} / 不合格 ${ng}`); process.exit(ng ? 1 : 0);
