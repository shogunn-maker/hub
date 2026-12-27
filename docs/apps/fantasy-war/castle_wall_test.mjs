// castle_wall_test.mjs — 段 ④ の試験: 城壁の線(castle_mono.js の CastleWallLine)。parts_spec.html 0-16-4 の14。
// いろいろな線(閉じた輪・開いた折れ線・短い線・長い線・逆回り)× 22文化 × 種で、検査 K1〜K9、門の位置、外の向き、同じ入力で同じ答え を見る。
// 使い方(リポジトリの根から): node docs/apps/fantasy-war/castle_wall_test.mjs  (速く見る時は quick)
import fs from 'node:fs';
const HERE = new URL('./', import.meta.url);
globalThis.fetch = async u => { const p = decodeURIComponent(new URL(u, HERE).pathname); return {json: async () => JSON.parse(fs.readFileSync(p, 'utf8'))}; };
await import('./kits.js');
const cc = await import('./castle_class.js');
const {registerLegacy} = await import('./mono_legacy.js');
const {Registry} = await import('./mono.js');
const cm = await import('./castle_mono.js');
const {fromRecipe} = await import('./recipe.js');
const chk = await import('./parts_check.js');
const {partBag} = await import('./fantasy_kit1.js');
const {MATERIALS} = await import('./parts_common.js');
const J = JSON.parse(fs.readFileSync(new URL('mono_registry.json', HERE), 'utf8')), T = JSON.parse(fs.readFileSync(new URL('mono_tags.json', HERE), 'utf8'));
const R = cm.castleRegistry(J, T, registerLegacy(new Registry(), {castles: cc.CASTLE_PARTS_CLASSES}));
const quick = process.argv.includes('quick');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; if (bad <= 25) console.log('NG', m); } };

const SITES = {
  square: {pts: [[0, 0], [60, 0], [60, 40], [0, 40]], closed: true, gates: [[30, 0]], height: 8},
  square_cw: {pts: [[0, 0], [0, 40], [60, 40], [60, 0]], closed: true, gates: [[30, 40]], height: 12},
  pentagon: {pts: [[0, 0], [70, -10], [95, 35], [40, 70], [-10, 40]], closed: true, gates: [[35, -5], [67.5, 52.5]], height: 8},
  open_l: {pts: [[0, 0], [40, 0], [40, 30]], closed: false, gates: [[20, 0]], height: 8},
  open_bend: {pts: [[0, 0], [30, 0], [50, 20], [80, 20]], closed: false, gates: [], height: 4},
  short: {pts: [[0, 0], [6, 0]], closed: false, gates: [], height: 8},
  long: {pts: [[0, 0], [130, 0]], closed: false, gates: [[65, 0]], height: 16, outer: -1},
};
const cults = cm.WALL_STYLES && Object.values(J.families).flat();
const seeds = quick ? [1] : [1, 2, 3, 4];
const outward = (e, inside) => { const a = e.ry * Math.PI / 180; return Math.sin(a) * (e.at[0] - inside[0]) + Math.cos(a) * (e.at[2] - inside[1]); };
const stat = {};
for (const sk in SITES) for (const cu of cults) for (const s of seeds) {
  const site = {kind: 'line', ...SITES[sk]}, W = new cm.CastleWallLine(null, {site, cons: {culture: cu}, reg: R}, s), r = W.recipe(), tag = sk + ' ' + cu + ' 種' + s;
  ok(!r.fail && r.parts.length > 0, '組めない ' + tag + ' ' + JSON.stringify(r.fail));
  stat[W.style.id] = (stat[W.style.id] || 0) + 1;
  // 検査 K1〜K9(K8 は人の目の記録なので、ここでは ok として渡す)。
  // ① 城壁そのもの ② 塔と門の1つずつ(自分の座標) ③ 線が縦横だけの時は全体(城壁と塔・門の取り合いの隙間)
  // 斜めの線の全体を見ないのは、K2 が部品を縦横の箱で見るため、斜めに置いた建物の中で見かけの隙間が出るから(検査の限り・連絡帳 12-19)
  const bad1 = (parts, mats, seed) => chk.checkHouse(fromRecipe({parts, mats: mats || {}}, seed), partBag, {...MATERIALS}, null, {judge: {v: 'ok'}}).res.filter(q => q.lvl && q.lvl !== 'ok' && q.lvl !== 'info').map(q => q.k + ':' + (q.msg || '').slice(0, 80));
  for (const pc of W.pieces()) { const b = bad1(pc.parts, pc.mats, s); ok(!b.length, '検査 ' + pc.kind + (pc.id ? ' ' + pc.id : '') + ' ' + tag + ' ' + b.join(' | ')); }
  const axis = site.pts.every((p, i) => { const q = site.pts[(i + 1) % site.pts.length]; return !site.closed && i === site.pts.length - 1 || p[0] === q[0] || p[1] === q[1]; });
  if (axis) { const b = bad1(r.parts, r.mats, s).filter(x => !/^K4/.test(x)); ok(!b.length, '検査 全体 ' + tag + ' ' + b.join(' | ')); }
  // 同じ入力で同じ答え
  ok(JSON.stringify(r) === JSON.stringify(new cm.CastleWallLine(null, {site, cons: {culture: cu}, reg: R}, s).recipe()), '同じ答え ' + tag);
  // 門: 渡した門の位置ごとに門が1つ
  const gates = W.members.gate;
  ok(gates.length === (site.gates || []).length && site.gates.every(g => gates.some(e => Math.hypot(e.at[0] - g[0], e.at[2] - g[1]) < 0.5)), '門の位置 ' + tag);
  // 外の向き: 閉じた線は、どの一間も外(内の点から離れる向き)を向く
  if (site.closed) { const c = [site.pts.reduce((a, p) => a + p[0], 0) / site.pts.length, site.pts.reduce((a, p) => a + p[1], 0) / site.pts.length];
    ok(W.members.bay.every(e => outward(e, c) > 0), '外の向き ' + tag); }
  // 塔: 塔を持つ造りなら、閉じた線の角ごとに塔
  if (site.closed && W.style.towers !== false) ok(site.pts.every(p => W.members.tower.some(e => Math.hypot(e.at[0] - p[0], e.at[2] - p[1]) < 0.5)), '角の塔 ' + tag);
}
// 似合う文化: その文化の造りがある文化では、その造りがいちばん多く選ばれる
for (const [cu, id] of [['ru', 'ws_ru'], ['id', 'ws_id'], ['jp', 'ws_jp'], ['me', 'ws_me'], ['cn', 'ws_cn'], ['eu', 'ws_west'], ['fant', 'ws_west']]) {
  let k = 0; for (let s = 1; s <= 40; s++) { const W = new cm.CastleWallLine(null, {site: {kind: 'line', ...SITES.open_l}, cons: {culture: cu}, reg: R}, s); W.fill(); if (W.style.id === id) k++; }
  ok(k >= 24, '似合う造り ' + cu + ' → ' + id + ' ' + k + '/40');
}
console.log('造りの選ばれた数', JSON.stringify(stat));
console.log('castle_wall_test:', n, '件中', bad ? bad + ' 件が不合格' : 'すべて合格');
process.exitCode = bad ? 1 : 0;
