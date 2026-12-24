// face_dwell_show.mjs — 住む所の割り出し(人口動態の試作 face_dwell.js)の前と後の見せ方 shows/face-dwell-1223.json を作る。2026-12-23。
// 前=今の作り(揺らぎのない人口・村と集落は大きな街のまわりの範囲だけ・face_settle.js)。後=ガウスの揺らぎのある人口の分布(pop_window.py POP_DIST=gauss)
//  から作った地図データと、面の中の住む所(face_dwell.js)。
// 使い方(リポジトリの根で): node docs/apps/fantasy-war/face_dwell_show.mjs   地図データ=shows/data/face_slice_sp36e.json(前)・face_slice_sp36g.json(後)
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {MapData} from './face_class.js';
import {FaceGround} from './face_ground.js';
import {placeOnFaces} from './face_settle.js';
import {placeDwell, countIssues} from './face_dwell.js';

const H = dirname(fileURLToPath(import.meta.url));
const CATS = [['海', '#3b6fb6'], ['川・湖', '#62a8e8'], ['平らな所(5度まで)', '#c9d89a'], ['ゆるい斜面(5〜15度)', '#9fb46a'], ['急な斜面(15度より上)', '#6f6a55'], ['街の縁(市街)', '#c0392b'], ['村', '#8e44ad'], ['集落', '#e67e22'], ['面の境', '#ffffff']];
function run(file, fn) {
  const S = JSON.parse(readFileSync(join(H, 'shows/data', file), 'utf8')), g = new FaceGround(new MapData(S['地面'], {seed: S['世界']['種']}));
  const t = performance.now(), P = fn(S, g), ms = performance.now() - t, c = countIssues(P, g), k = {}; P.ents.forEach(e => k[e.kind] = (k[e.kind] || 0) + 1);
  return {S, g, P, ms, c, k};
}
function field(R, X0, Y0, X1, Y1, cellM) {
  const {g, P} = R, [mx, mz] = g.mPerPx((Y0 + Y1) / 2), w = Math.round((X1 - X0) * mx / cellM), h = Math.round((Y1 - Y0) * mz / cellM), hs = new Float64Array(w * h), cat = new Array(w * h);
  for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const s = g.sample(X0 + (j + 0.5) * cellM / mx, Y0 + (i + 0.5) * cellM / mz); hs[i * w + j] = s.h; cat[i * w + j] = s.water ? (s.sea ? 0 : 1) : -1; }
  for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const k = i * w + j; if (cat[k] >= 0) continue;
    const hx = (hs[i * w + Math.min(w - 1, j + 1)] - hs[i * w + Math.max(0, j - 1)]) / (2 * cellM), hy = (hs[Math.min(h - 1, i + 1) * w + j] - hs[Math.max(0, i - 1) * w + j]) / (2 * cellM), sl = Math.atan(Math.hypot(hx, hy)) * 180 / Math.PI;
    cat[k] = sl <= 5 ? 2 : sl <= 15 ? 3 : 4; }
  for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const X = X0 + (j + 0.5) * cellM / mx, Y = Y0 + (i + 0.5) * cellM / mz, fx = X - Math.floor(X), fy = Y - Math.floor(Y); if (fx * mx < cellM * 0.6 || fy * mz < cellM * 0.6) cat[i * w + j] = 8; }
  for (const e of P.ents) { if (e.X < X0 - 0.2 || e.X > X1 + 0.2 || e.Y < Y0 - 0.2 || e.Y > Y1 + 0.2) continue;
    const cj = (e.X - X0) * mx / cellM, ci = (e.Y - Y0) * mz / cellM, rad = Math.max(e.kind === '街' ? e.edge : 0, cellM * 0.5) / cellM, c = e.kind === '街' ? 5 : e.kind === '村' ? 6 : 7;
    for (let i = Math.floor(ci - rad); i <= Math.ceil(ci + rad); i++) for (let j = Math.floor(cj - rad); j <= Math.ceil(cj + rad); j++) if (i >= 0 && j >= 0 && i < h && j < w && Math.hypot(i + 0.5 - ci, j + 0.5 - cj) <= rad + 0.5) cat[i * w + j] = c; }
  return {w, h, cell: cellM, unit: 'm', cat, cats: CATS};
}
const A = run('face_slice_sp36e.json', placeOnFaces), B = run('face_slice_sp36g.json', placeDwell);
const out = {};
for (const [nm, R] of [['before', A], ['after', B]]) {
  const M = R.g.map, cap = R.P.ents.find(e => e.id === 't' + R.S['真ん中'].id), CR = Math.floor(cap.Y), CC = Math.floor(cap.X);
  const all = field(R, M.c0, M.r0, M.c0 + M.n, M.r0 + M.n, 1000); writeFileSync(join(H, `shows/data/face_dwell_all_${nm}.json`), JSON.stringify(all));
  const nine = field(R, CC - 1, CR - 1, CC + 2, CR + 2, 300); nine.you = [(cap.X - CC + 1) * R.g.mPerPx(cap.Y)[0] / 300, (cap.Y - CR + 1) * R.g.mPerPx(cap.Y)[1] / 300]; nine.youName = R.S['真ん中'].id === cap.id ? '' : '真ん中の街';
  writeFileSync(join(H, `shows/data/face_dwell_3x3_${nm}.json`), JSON.stringify(nine)); out[nm] = {all: [all.w, all.h], nine: [nine.w, nine.h]};
}
const pdMs = +(process.env.POP_DIST_MS || 0);
const show = {id: 'face-dwell-1223', title: '人の住む所を、経済・気候・地形+ガウスの揺らぎで割り出した(試作・種36の世界)', date: '12-23', node: 'n-popdyn', items: [
  {name: '15×15面(約430km四方)', look: '紫=村・橙=集落が、前は大きな街のまわりにしか無く、後はどの面にも平らな所や川沿いに散らばっているか', panels: [
    {kind: 'field', label: '前', sub: '揺らぎなし・村と集落は街のまわりだけ', data: 'shows/data/face_dwell_all_before.json'}, {kind: 'field', label: '後', sub: '揺らぎあり・人口動態が住む所を出す', data: 'shows/data/face_dwell_all_after.json'}]},
  {name: '真ん中の街のまわり3×3面', look: '村(紫)と集落(橙)が急な斜面(こげ茶)や水の上を避けて、平らな所(薄緑)と川の近くに乗っているか', panels: [
    {kind: 'field', label: '前', sub: '1km升に300m升で拡大', data: 'shows/data/face_dwell_3x3_before.json'}, {kind: 'field', label: '後', data: 'shows/data/face_dwell_3x3_after.json'}]},
  {name: '数字の結果', look: '急な斜面と水の上に乗った数、村と集落の場所が無い面の数が減ったか', panels: [{kind: 'facts', rows: [
    {k: '急な斜面(15度より上)・水の上に乗った街・村・集落', before: A.c.issues.length, after: B.c.issues.length, unit: '件', ok: B.c.issues.length ? 'ng' : 'ok', note: '数え方は前と後で同じ(30m の間隔で測る傾き)'},
    {k: '村と集落の場所が無い面(225面のうち)', before: A.c.facesNoPlace, after: B.c.facesNoPlace, unit: '面', ok: B.c.facesNoPlace ? 'ng' : 'ok', note: '後は、地図データの数のぶん、どの面でも場所を出している'},
    {k: '置いた街・村・集落', before: `街${A.k['街']}・村${A.k['村'] || 0}・集落${A.k['集落'] || 0}`, after: `街${B.k['街']}・村${B.k['村']}・集落${B.k['集落']}`, unit: '', ok: 'info', note: `後で置けなかった物 村${B.P.unplaced['村']}・集落${B.P.unplaced['集落']}(平らな所が足りない面)。後の窓は1行ずれる(真ん中の街が変わったため)`},
    {k: '人口の分布を作る時間(世界全体)', after: pdMs || '—', unit: '秒', ok: 'info', note: '経済の素×なめらかなガウスの揺らぎ。陸の総人口は同じ'},
    {k: '面の中の住む所を割り出す時間(225面)', before: Math.round(A.ms), after: Math.round(B.ms), unit: 'ミリ秒', ok: 'info', note: '面の地形を数十点読むだけの軽い計算'}]}]}]};
writeFileSync(join(H, 'shows/face-dwell-1223.json'), JSON.stringify(show, null, 1));
console.log(JSON.stringify({out, before: {iss: A.c.issues.length, gap: A.c.facesNoPlace, k: A.k, ms: Math.round(A.ms)}, after: {iss: B.c.issues.length, gap: B.c.facesNoPlace, k: B.k, ms: Math.round(B.ms), un: B.P.unplaced}}));
