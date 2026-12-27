// castle_ward_test.mjs — 城の囲い(castle_mono.js の CastleWard)の試験。parts_spec.html 0-16-6。
// いろいろな郭の線(四角・逆回り・五角形・細長い・小さい・L字のへこみ)× 22文化 × 種で、
// 組めるか/天守と郭の中の建物が線の内に収まり、互いと城壁の塔・門・門の通り道に重ならないか/検査 K1〜K9(建物ごと)/同じ入力で同じ答え/族の外の建物が入らないか を見る。
// 使い方(リポジトリの根から): node docs/apps/fantasy-war/castle_ward_test.mjs  (速く見る時は quick)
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
  square: {pts: [[-45, -35], [45, -35], [45, 35], [-45, 35]], gates: [[0, 35]], height: 8},
  square_cw: {pts: [[-45, -35], [-45, 35], [45, 35], [45, -35]], gates: [[0, -35]], height: 12},
  pentagon: {pts: [[0, 0], [90, -10], [115, 45], [50, 90], [-15, 50]], gates: [[45, -5], [82.5, 67.5]], height: 8},
  long: {pts: [[-80, -20], [80, -20], [80, 20], [-80, 20]], gates: [[0, 20]], height: 8},
  small: {pts: [[-20, -16], [20, -16], [20, 16], [-20, 16]], gates: [[0, 16]], height: 8},
  notch: {pts: [[0, 0], [100, 0], [100, 50], [50, 50], [50, 90], [0, 90]], gates: [[50, 0]], height: 10},
};
const cults = Object.values(J.families).flat(), seeds = quick ? [1] : [1, 2, 3];
const KIND = {}; for (const k in cm.CASTLE_KIND) for (const id of cm.CASTLE_KIND[k]) KIND[id] = k;
const famOf = cu => Object.keys(J.families).find(f => J.families[f].includes(cu));
const stat = {keep: {}, inner: 0, wards: 0};
const bad1 = (parts, mats, seed) => chk.checkHouse(fromRecipe({parts, mats: mats || {}}, seed), partBag, {...MATERIALS}, null, {judge: {v: 'ok'}}).res.filter(q => q.lvl && q.lvl !== 'ok' && q.lvl !== 'info').map(q => q.k + ':' + (q.msg || '').slice(0, 80));
const inPoly = (P, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > P[1]) !== (b[1] > P[1]) && P[0] < (b[0] - a[0]) * (P[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
for (const sk in SITES) for (const cu of cults) for (const s of seeds) {
  const site = {kind: 'ward', ...SITES[sk]}, Wd = new cm.CastleWard(null, {site, cons: {culture: cu}, reg: R}, s), r = Wd.recipe(), tag = sk + ' ' + cu + ' 種' + s;
  ok(!r.fail && r.parts.length > 0, '組めない ' + tag + ' ' + JSON.stringify(r.fail)); stat.wards++;
  const placed = [...Wd.members.keep, ...Wd.members.inner];
  for (const e of Wd.members.keep) stat.keep[e.id] = (stat.keep[e.id] || 0) + 1; stat.inner += Wd.members.inner.length;
  // 種類: 天守の席には keep、郭の中には inner だけ
  ok(Wd.members.keep.every(e => KIND[e.id] === 'keep') && Wd.members.inner.every(e => KIND[e.id] === 'inner'), '席の種類 ' + tag);
  // 族の外へ緩めない: 西の塗れる建物か、その文化に似合う建物だけ
  ok(placed.every(e => { const f = cm.castleFit(e.id); return f.paint ? famOf(cu) === 'west' || ['fant', 'dark', 'wood'].includes(cu) || f.family === famOf(cu) : f.cultures.includes(cu); }), '族の外 ' + tag + ' ' + placed.map(e => e.id).join(','));
  // 収まり: 建物の足もとの四角の角が郭の線の内、置いた四角どうしが重ならない(fill が使った四角で見る)
  const rects = Wd.used.filter(u => u.what === '天守' || u.what === '郭の中');
  ok(rects.length === placed.length, '置いた数 ' + tag);
  const corners = u => { const a = u.ry * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [u.c[0] + i * u.hx * c + j * u.hz * sn, u.c[1] - i * u.hx * sn + j * u.hz * c]); };
  ok(rects.every(u => corners(u).every(p => inPoly(p, site.pts))), '線の内 ' + tag);
  // 建物ごとの検査(自分の座標)と城壁の分け方の検査
  // 城壁の辺は、辺の向きを縦横へ回し戻してから見る(K2 は部品を縦横の箱で見るので、斜めの辺のままだと見かけの隙間が出る)
  const unrot = parts => { const ry = (parts.find(q => q.ry != null) || {ry: 0}).ry, a = -ry * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    return parts.map(q => ({...q, at: [q.at[0] * c + q.at[2] * sn, q.at[1], -q.at[0] * sn + q.at[2] * c], ...(q.ry != null || ry ? {ry: (q.ry || 0) - ry} : {})})); };
  for (const pc of Wd.pieces()) { const b = bad1(pc.kind === 'wall' ? unrot(pc.parts) : pc.parts, pc.mats, s); ok(!b.length, '検査 ' + pc.kind + ' ' + (pc.id || '') + ' ' + tag + ' ' + b.join(' | ')); }
  ok(JSON.stringify(r) === JSON.stringify(new cm.CastleWard(null, {site, cons: {culture: cu}, reg: R}, s).recipe()), '同じ答え ' + tag);
}
// 広い郭で、天守がある文化(西・日本・ゴンダール)は天守が立つ
for (const cu of ['eu', 'jp', 'af', 'fant', 'cn', 'kr', 'me', 'mea', 'in', 'tb', 'bt', 'id']) { let k = 0; for (let s = 1; s <= 10; s++) { const Wd = new cm.CastleWard(null, {site: {kind: 'ward', ...SITES.square}, cons: {culture: cu}, reg: R}, s); Wd.fill(); if (Wd.members.keep.length) k++; } ok(k >= 9, '天守が立つ ' + cu + ' ' + k + '/10'); }
// 12-22 第7便: 天守と郭の中の建物を足した文化では、広い郭にその文化の郭の中の建物が立つ
for (const cu of ['cn', 'kr', 'me', 'mea', 'in', 'tb', 'id']) { let k = 0; for (let s = 1; s <= 10; s++) { const Wd = new cm.CastleWard(null, {site: {kind: 'ward', ...SITES.square}, cons: {culture: cu}, reg: R}, s); Wd.fill(); if (Wd.members.inner.length >= 1) k++; } ok(k >= 9, '郭の中の建物 ' + cu + ' ' + k + '/10'); }
// 西の広い郭には郭の中の建物が2つ以上
{ let k = 0; for (let s = 1; s <= 10; s++) { const Wd = new cm.CastleWard(null, {site: {kind: 'ward', ...SITES.square}, cons: {culture: 'eu'}, reg: R}, s); Wd.fill(); if (Wd.members.inner.length >= 2) k++; } ok(k >= 8, '郭の中の建物 eu ' + k + '/10'); }
console.log('天守の選ばれた数', JSON.stringify(stat.keep), '郭の中の建物', stat.inner, '/ 郭', stat.wards);
console.log('castle_ward_test:', n, '件中', bad ? bad + ' 件が不合格' : 'すべて合格');
process.exitCode = bad ? 1 : 0;
