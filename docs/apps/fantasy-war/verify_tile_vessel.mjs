// verify_tile_vessel.mjs — tile_vessel.js(区画の器)の自己検査。
// 使い方(リポジトリの根で): node docs/apps/fantasy-war/verify_tile_vessel.mjs
// 地図データは種36の世界の切り出し(w3d/worldsp36_near.json の街ごとの「地面」5×5面)。
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {MapData, KeepPlace} from './face_class.js';
import {TileViewer, TileVessel, tileKey, tileCount, focalPx, TILE_M, OPEN_PX, CLOSE_PX} from './tile_vessel.js';

const here = dirname(fileURLToPath(import.meta.url));
const towns = JSON.parse(readFileSync(join(here, 'w3d/worldsp36_near.json'), 'utf8'))['街'].filter(t => t['地面']);
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, note = '') => { (cond ? pass++ : fail++); out.push((cond ? '合格 ' : '不合格 ') + name + (note ? ' — ' + note : '')); };
const S = towns[0]['地面'], mk = () => new MapData(S, {seed: 36}), cr = S['行'] + 2, cc = S['列'] + 2, px = cc + 0.5, py = cr + 0.5;
const cam = {h: 2, fovY: 60, screenH: 800}, F = focalPx(cam), dOpen = TILE_M * F / OPEN_PX;

// 1 地面に立つ人の目(高さ2m)で開く器の数と範囲
{ const M = mk(), K = new KeepPlace(), V = new TileViewer(M, K, {cam}); const t0 = performance.now(); const ts = V.update(px, py); const ms = performance.now() - t0;
  const est = Math.PI * (dOpen / TILE_M) ** 2;
  ok('1a 24画素以上に映る器だけ開く(数は円の見込みに近い)', ts.length > est * 0.8 && ts.length < est * 1.3, `開いた器 ${ts.length}・見込み ${est.toFixed(0)}・24画素の距離 ${dOpen.toFixed(0)}m`);
  ok('1b 開いた器は全部24画素以上', ts.every(t => V.px(V.dist({r: t.m.r, c: t.m.c}, px, py, t.range)) >= OPEN_PX - 1e-9));
  ok('1c 開いた器は全部「見せた区画の一覧」に入る', ts.every(t => M.shown.has(t.key)) && M.shown.size === ts.length);
  ok('1d 中身は作っていない(見せ方は後)', ts.every(t => t.content === null && t.kids && t.kids.length === 0 || t.content === null));
  ok('1e 1こま目の時間', ms < 200, `${ms.toFixed(1)}ミリ秒(この機械・node)`); }

// 2 番号と種は見る窓に依らない(違う所から見ても同じ区画は同じ番号・同じ種)
{ const A = new TileViewer(mk(), new KeepPlace(), {cam}), B = new TileViewer(mk(), new KeepPlace(), {cam});
  const a = A.update(px, py), b = B.update(px + 0.05, py + 0.03);   // 1.4km ほど離れた所から
  const ma = new Map(a.map(t => [t.key, t.seed])), both = b.filter(t => ma.has(t.key));
  ok('2 重なった器は同じ番号・同じ種', both.length > 100 && both.every(t => ma.get(t.key) === t.seed), `重なり ${both.length}`); }

// 3 高い所から見ると器は開かない(24画素に届かない)
{ const V = new TileViewer(mk(), new KeepPlace(), {cam: {...cam, h: 5000}}); ok('3 高さ5,000mでは開く器が0', V.update(px, py).length === 0); }

// 4 開く・手放すのずれ: 少しずつ行き来しても作る・手放すを繰り返さない
{ const M = mk(), V = new TileViewer(M, new KeepPlace(), {cam}); V.update(px, py); const [mx] = M.faceSize(cr);
  const s0 = {...V.stat}; for (let k = 0; k < 10; k++) { V.update(px + 20 / mx, py); V.update(px, py); }   // 東へ20m行って戻る
  const churn = (V.stat.released - s0.released);
  ok('4 20m の行き来10回で手放す器がほとんど出ない', churn <= 0.02 * V.held.size, `手放した ${churn}・開いている ${V.held.size}`); }

// 5 遠ざかると手放すが壊さない/戻ると使い回し、中身は作り直さない
{ const M = mk(), K = new KeepPlace(); let fills = 0; const V = new TileViewer(M, K, {cam, fill: t => (fills++, {bytes: 1000})});
  const first = V.update(px, py).length; const f0 = fills; const [mx] = M.faceSize(cr);
  V.update(px + 8000 / mx, py);   // 東へ8km
  const k0 = tileKey(cr, cc, Math.floor((py - cr) * 28625 / TILE_M), Math.floor((px - cc) * mx / TILE_M)), t0 = K.get(k0);
  ok('5a 遠ざかると手放す(必要とする者が0)', t0 && t0.needers.size === 0);
  ok('5b 手放しても壊さない(中身が残る)', t0 && t0.content && t0.content.bytes === 1000);
  V.update(px, py); ok('5c 戻ると使い回し、中身の関数は二度呼ばない', fills === f0 + (V.stat.made - first) && t0.needers.size === 1, `中身を作った回数 ${fills}・使い回し ${V.stat.reused}`);
  ok('5d 保管場所の量に中身の大きさが入る', K.bytes >= fills * 1000); }

// 6 片付け: 手放した器から古い順に壊す。開いている器は壊さない。壊しても「見せた区画の一覧」は残る
{ const M = mk(), K = new KeepPlace(); const V = new TileViewer(M, K, {cam}); const [mx] = M.faceSize(cr);
  V.update(px, py); V.update(px + 8000 / mx, py); const openNow = [...V.held.keys()], shown0 = M.shown.size;
  K.limit = K.bytes - 1; K.target = 0.5; const r = K.condense(0);
  ok('6a 足りない時に壊す', r.destroyed > 0, `壊した ${r.destroyed}`);
  ok('6b 開いている器は壊さない', openNow.every(k => K.has(k)));
  ok('6c 壊しても見せた区画の一覧は残る', M.shown.size === shown0); }

// 7 見せた後に面の形が変わっても、開いた器は勝手に作り直さない(版はそのまま)。前の形が残る
{ const M = mk(), K = new KeepPlace(), V = new TileViewer(M, K, {cam}); const ts = V.update(px, py), t = ts[0], v0 = t.shapeVer;
  M.set('高さ', cr, cc, M.get('高さ', cr, cc) + 30); V.update(px, py);
  ok('7a 器の版は見せた時のまま', t.shapeVer === v0 && M.shapeVersion(cr, cc) === v0 + 1);
  ok('7b 地図データに前の形が1つ残る', !!M.prev.get(M.faceKey(cr, cc))); }

// 8 区画の数と縁: 面の東西は緯度で縮み、最後の列は128mより小さい
{ const M = mk(), [ni, nj] = tileCount(M, cr), [mx, mz] = M.faceSize(cr), last = new TileVessel(M, cr, cc, ni - 1, nj - 1, 1).range;
  ok('8 区画の数=面の大きさ÷128m(切り上げ)・最後は面の縁で切る', ni === Math.ceil(mz / 128) && nj === Math.ceil(mx / 128) && Math.abs(last.x1 - mx) < 1e-6 && Math.abs(last.z1 - mz) < 1e-6,
    `${ni}×${nj}=${ni * nj}区画・最後の列の幅 ${(last.x1 - last.x0).toFixed(1)}m`); }

// 9 40街の切り出しで動く
{ let bad = 0, n = 0; for (const t of towns) { const s = t['地面'], M = new MapData(s, {seed: 36}), V = new TileViewer(M, new KeepPlace(), {cam}); const ts = V.update(s['列'] + 2.5, s['行'] + 2.5); n += ts.length; if (!ts.length) bad++; }
  ok('9 40街の切り出しで器を開ける', bad === 0, `開いた器 合計 ${n}`); }

// 10 歩いている時のこまの時間(器を使い回す)
{ const M = mk(), V = new TileViewer(M, new KeepPlace(), {cam}); const [mx] = M.faceSize(cr); V.update(px, py); const t0 = performance.now();
  for (let k = 1; k <= 60; k++) V.update(px + k * 1.4 / mx, py);   // 1こま1.4m(人の歩き 秒速1.4m)
  const ms = (performance.now() - t0) / 60; ok('10 歩く時の1こまの時間', ms < 30, `${ms.toFixed(2)}ミリ秒(この機械・node)`); }

console.log(out.join('\n')); console.log(`\n合計 合格 ${pass} / 不合格 ${fail}`); process.exit(fail ? 1 : 0);
