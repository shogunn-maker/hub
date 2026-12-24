// face_town_show.mjs — 本線③(街と道を28.6km面に載せる)の見せ方 shows/face-town-1223.json とその絵のデータを作る。2026-12-23。
// 使い方(リポジトリの根で): node docs/apps/fantasy-war/face_town_show.mjs   (3分ほど。地図データ=shows/data/face_slice_sp36.json)
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {MapData} from './face_class.js';
import {FaceGround} from './face_ground.js';
import {placeOnFaces, facesOf} from './face_settle.js';
import {World} from './ground.js';

const H = dirname(fileURLToPath(import.meta.url)), S = JSON.parse(readFileSync(join(H, 'shows/data/face_slice_sp36.json'), 'utf8'));
const M = new MapData(S['地面'], {seed: S['世界']['種']}), g = new FaceGround(M), t0 = performance.now(), P = placeOnFaces(S, g), tPlace = performance.now() - t0;
const cap = P.ents.find(e => e.id === 't' + S['真ん中'].id), CR = Math.floor(cap.Y), CC = Math.floor(cap.X);
const CATS = [['海', '#3b6fb6'], ['川・湖', '#62a8e8'], ['平らな所(5度まで)', '#c9d89a'], ['ゆるい斜面(5〜15度)', '#9fb46a'], ['急な斜面(15度より上)', '#6f6a55'],
  ['首都の領分の平らな所(畑に向く)', '#e8c95a'], ['街の縁(市街)', '#c0392b'], ['道(代役)', '#222222'], ['村', '#8e44ad'], ['集落', '#e67e22'], ['面の境', '#ffffff']];
const segD = (X, Y, a, b) => { const [mx, mz] = g.mPerPx(Y), ax = (a[0] - X) * mx, ay = (a[1] - Y) * mz, bx = (b[0] - X) * mx, by = (b[1] - Y) * mz, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)); return Math.hypot(ax + dx * t, ay + dy * t); };
function grid(X0, Y0, X1, Y1, cellM, {lines = false} = {}) {
  const [mx, mz] = g.mPerPx((Y0 + Y1) / 2), w = Math.round((X1 - X0) * mx / cellM), h = Math.round((Y1 - Y0) * mz / cellM), hs = new Float64Array(w * h), wa = new Uint8Array(w * h), sea = new Uint8Array(w * h);
  for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const s = g.sample(X0 + (j + 0.5) * cellM / mx, Y0 + (i + 0.5) * cellM / mz); hs[i * w + j] = s.h; wa[i * w + j] = s.water ? 1 : 0; sea[i * w + j] = s.sea ? 1 : 0; }
  const cat = new Array(w * h), near = (X, Y, rad) => P.ents.filter(e => Math.abs(e.X - X) * mx < rad + 20000 && Math.abs(e.Y - Y) * mz < rad + 20000);
  const ents = near((X0 + X1) / 2, (Y0 + Y1) / 2, Math.max(X1 - X0, Y1 - Y0) * mx), roads = P.roads.filter(r => r.pts.some(p => p[0] > X0 - 0.2 && p[0] < X1 + 0.2 && p[1] > Y0 - 0.2 && p[1] < Y1 + 0.2));
  for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
    const k = i * w + j, X = X0 + (j + 0.5) * cellM / mx, Y = Y0 + (i + 0.5) * cellM / mz;
    const hx = (hs[i * w + Math.min(w - 1, j + 1)] - hs[i * w + Math.max(0, j - 1)]) / (2 * cellM), hy = (hs[Math.min(h - 1, i + 1) * w + j] - hs[Math.max(0, i - 1) * w + j]) / (2 * cellM), sl = Math.atan(Math.hypot(hx, hy)) * 180 / Math.PI;
    let c = sl <= 5 ? 2 : sl <= 15 ? 3 : 4;
    if (c === 2 && g.distM(X, Y, cap.X, cap.Y) < cap.domain && g.distM(X, Y, cap.X, cap.Y) > cap.edge) c = 5;
    if (wa[k]) c = sea[k] ? 0 : 1;
    if (roads.some(r => r.pts.some((p, m) => m > 0 && segD(X, Y, r.pts[m - 1], p) < Math.max(cellM * 0.6, r.w)))) c = 7;
    for (const e of ents) { const d = g.distM(X, Y, e.X, e.Y); if (e.kind === '街' && d < e.edge) c = 6; else if (e.kind !== '街' && d < Math.max(cellM * 0.9, e.edge)) c = e.kind === '村' ? 8 : 9; }
    if (lines) { const fx = X - Math.floor(X), fy = Y - Math.floor(Y); if (fx * mx < cellM || fy * mz < cellM) c = 10; }
    cat[k] = c;
  }
  return {w, h, cell: cellM, unit: 'm', cat, cats: CATS, you: [(cap.X - X0) * mx / cellM, (cap.Y - Y0) * mz / cellM], youName: '首都'};
}
const t1 = performance.now();
const face = grid(CC, CR, CC + 1, CR + 1, 100); writeFileSync(join(H, 'shows/data/face_town_face.json'), JSON.stringify(face));
const nine = grid(CC - 1, CR - 1, CC + 2, CR + 2, 300, {lines: true}); writeFileSync(join(H, 'shows/data/face_town_3x3.json'), JSON.stringify(nine));
// 首都のまわり6kmの地面の形(整地が見えるか)
{ const n = 121, step = 50, [mx, mz] = g.mPerPx(cap.Y), h = [], cat = [], hs = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const s = g.sample(cap.X + (j - (n - 1) / 2) * step / mx, cap.Y + (i - (n - 1) / 2) * step / mz); hs.push(s); h.push(Math.round(s.h * 100)); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) { const s = hs[i * n + j], X = cap.X + (j + 0.5 - (n - 1) / 2) * step / mx, Y = cap.Y + (i + 0.5 - (n - 1) / 2) * step / mz, d = g.distM(X, Y, cap.X, cap.Y);
    const sl = Math.atan(Math.hypot(hs[i * n + j + 1].h - s.h, hs[(i + 1) * n + j].h - s.h) / step) * 180 / Math.PI; cat.push(s.water ? 1 : d < cap.edge ? 6 : sl <= 5 ? 2 : sl <= 15 ? 3 : 4); }
  writeFileSync(join(H, 'shows/data/face_town_surface.json'), JSON.stringify({n, step, h, cat, cats: CATS})); }
const tDraw = performance.now() - t1;
// 前と後: 見る街を変えた時、同じ場所の高さがどれだけ変わるか(前=ground.js 見る街が原点と種/後=face_ground.js 世界座標と世界の種)
const others = S['街'].filter(t => t['段階'] >= 3 && t.id !== S['真ん中'].id && Math.abs(t.y - cap.Y) < 3 && Math.abs(t.x - cap.X) < 3).slice(0, 1);
const mkOld = t => new World({...S['地面'], origin: {x: t.x, y: t.y}, seed: t['種']});
let oldMax = 0, newMax = 0;
if (others.length) { const A = mkOld(S['街'].find(t => t.id === S['真ん中'].id)), B = mkOld(others[0]), g2 = new FaceGround(new MapData(S['地面'], {seed: S['世界']['種']})); g2.flats = g.flats.slice();   // 同じ整地の輪を渡した別の地面(窓や作り直しに依らないか)
  for (let q = 0; q < 40; q++) { const X = cap.X + (q % 8 - 4) * 0.05, Y = cap.Y + (Math.floor(q / 8) - 2) * 0.05;
    oldMax = Math.max(oldMax, Math.abs(A.sample(...A.toM(X, Y)).h - B.sample(...B.toM(X, Y)).h)); newMax = Math.max(newMax, Math.abs(g.sample(X, Y).h - g2.sample(X, Y).h)); } }
let meanWorst = 0; { const cy = Math.floor(cap.Y), cx = Math.floor(cap.X); for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) { let t = 0; for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) { const X = cx + dc + (b + 0.5) / 24, Y = cy + dr + (a + 0.5) / 24; t += g.rawG(X, Y)[0] - g.off(X, Y); } meanWorst = Math.max(meanWorst, Math.abs(t / 576)); } }
const k = {}; P.ents.forEach(e => k[e.kind] = (k[e.kind] || 0) + 1);
const crossEdge = P.ents.filter(e => facesOf(g, e.X, e.Y, e.edge).length > 1).length, crossDom = P.ents.filter(e => e.kind === '街' && facesOf(g, e.X, e.Y, e.domain).length > 1).length;
const capFaces = facesOf(g, cap.X, cap.Y, cap.domain);
const show = {id: 'face-town-1223', title: '街と道を28.6km面に載せた(本線③ 第1版・種36の世界)', date: '12-23', node: 'm-face28cls', items: [
  {name: '首都のある28.6km面', look: '赤=街の縁、黄色=首都の領分の平らな所、黒い線=道(代役)、紫・橙=村と集落が、地形(水・斜面)の上にどう載ったか', panels: [{kind: 'field', label: '28.6km面1枚(100m升)', data: 'shows/data/face_town_face.json'}]},
  {name: '面を跨ぐ街', look: '白い線=面の境。首都の領分(黄色)が境を越えても1つの街のまま広がっているか', panels: [{kind: 'field', label: 'まわり3×3面(300m升)', data: 'shows/data/face_town_3x3.json'}]},
  {name: '首都のまわり6kmの地面', look: '赤=市街の中が平らにならされ、外へなだらかにつながっているか', panels: [{kind: 'surface', label: '6km四方', data: 'shows/data/face_town_surface.json', exag: 3}]},
  {name: '数字の結果', look: '見る街を変えても地形が変わらなくなったか・載せた数・食い違いと抜け', panels: [{kind: 'facts', rows: [
    {k: '見る街を変えた時の同じ場所の高さの違い(最大)', before: Math.round(oldMax), after: Math.round(newMax), unit: 'm', ok: newMax < 1e-6 ? 'ok' : 'ng', note: '前=今の ground.js(見る街が原点と種)・後=face_ground.js(世界座標と世界の種)'},
    {k: '面の中の揺らぎの平均のずれ(最大・49面)', before: 48, after: +(meanWorst * 100).toFixed(1), unit: '%', ok: meanWorst < 0.05 ? 'ok' : 'ng', note: '標準偏差に対する割合。面の平均の高さを崩さない(設計書 7-1)。前=真ん中どうしをつなぐだけ'},
    {k: '載せた街・村・集落(15×15面)', after: `街${k['街'] || 0}・村${k['村'] || 0}・集落${k['集落'] || 0}`, unit: '', ok: 'info', note: `道(代役)${P.roads.length}本。首都の領分は${capFaces.length}面に跨るが、実体は1つ`},
    {k: '食い違い(水の上・急斜面に置かれた物)', after: P.issues.length, unit: '件', ok: P.issues.length ? 'ng' : 'ok', note: '直していない。置き場所は街の形成の持ち分なので、そちらに伝える'},
    {k: '村・集落の場所が無い面', after: `${P.gaps.facesNoPlace}面(村と集落 ${P.gaps.villagesNoPlace}個分)`, unit: '', ok: 'ng', note: '地図データに数はあるが、街の形成が場所を出しているのは大きな街のまわりの範囲だけ'}]}]}]};
writeFileSync(join(H, 'shows/face-town-1223.json'), JSON.stringify(show, null, 1));
console.log(JSON.stringify({place_ms: Math.round(tPlace), draw_s: +(tDraw / 1000).toFixed(1), ents: k, roads: P.roads.length, issues: P.issues.length, gaps: P.gaps, crossEdge, crossDom, capFaces: capFaces.length, oldMax: Math.round(oldMax), newMax, face: [face.w, face.h], nine: [nine.w, nine.h]}));
