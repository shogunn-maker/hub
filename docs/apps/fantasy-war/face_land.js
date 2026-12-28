// face_land.js — 街・村・畑・森・草の「場所の決まり」を1つにした物(項目 m-face28cls)。第1版 2026-12-28。
// ユーザー 12-28「ハブの決まり事と整合性が取れるなら進めて」。合わせた決定:
//  ・正確な場所は、見えた時に決める(12-16 04:09)。世界は「どのマスに何人の街」と「マスごとの村・集落の数」だけを持つ
//  ・畑は街や村の縁の外。距離は集落の縁から測り、広さは人口に比例(12-21 22:53)。割合だけで散らすのは、それまでの代役(12-21 07:34)
//  ・重なった時は 水 → 川 → (道) → 街・村 → 畑 → 森 → 草 の順で先の物が勝つ(face28_class_design.md 7-4)
//  ・どの窓・どの街から見ても、同じ場所は同じ物になる(同 3章)。くじと模様は、世界の種と世界の場所だけで決める
// 読む側: 遠い絵と近づく画面(face_far.js・face_zoom.js)、川の岸(river_reach.js)、住む所の一覧(face_dwell.js)。どれも自分では場所を決めない。
// 式は RULE に1回だけ書き、描画の板(GLSL)と JavaScript の両方をここから作る(別々に書くと、また食い違うため)。
// 決めない物: 人口・街の規模・村の数・川の線・道(まだ無い)。街や村の場所は人口動態が決め、街の形成は段階と形だけを受け持つ(12-28 08:53 ユーザー了承)。この式は人口動態の持ち分。

// ---- 気候 → [木の多さ, 乾き, 暖かさ](townsim.py KOPPEN の並び。値は案=目で合わせた物) ----
export const CLIM = [[.95,0,1],[.9,.05,1],[.4,.42,1],[.0,1,1],[.03,.9,.45],[.12,.72,.9],[.12,.66,.45],[.4,.42,.75],[.5,.3,.65],[.5,.25,.4],[.62,.18,.8],[.62,.18,.6],[.5,.2,.4],[.68,.1,.75],[.66,.06,.5],[.55,.06,.35],
  [.35,.45,.6],[.42,.36,.45],[.5,.3,.25],[.4,.3,.15],[.5,.25,.5],[.55,.22,.4],[.6,.18,.22],[.45,.2,.12],[.6,.1,.5],[.64,.08,.4],[.7,.06,.22],[.45,.12,.12],[.04,.25,.05],[0,.1,0]];
// 海の面は気候が無いので、近い陸の気候を借りる(海辺の絵が海の面にも続くため)
export function climOf(map, r, c) { let k = map.get('気候', r, c); if (!(k >= 0)) { k = -1; for (let R = 1; R <= 4 && k < 0; R++) for (let a = -R; a <= R && k < 0; a++) for (let b = -R; b <= R; b++) { const v = map.get('気候', r + a, c + b); if (v >= 0) { k = v; break; } } if (k < 0) k = 14; } return CLIM[k]; }

// 気候の境を、マスの形のまま見せない(12-29 ユーザー「タイルの切れ目を見せない手法を学んで取り入れて」):
//  ①種類の番号のままではなく、木・乾き・暖かさの重みにして、まわり3マスとなだらかに混ぜる(風景を作るソフトやゲームの「重みで混ぜる」やり方)
//  ②読む場所そのものを、170kmから5kmまでの揺らぎで約1マスぶんずらす(domain warping。まっすぐな境が、入り組んだ境になる)
// 地図データの気候の番号は書き換えない。混ぜるのは見た目(木・草・土の色と、岸の草木)だけ
export const CLIM_WARP = 1.3, LAKE_WARP = .72; const SM = new WeakMap();
export function climSmooth(map) { let o = SM.get(map); if (o) return o; const n = map.n, K = [.40, .24, .053, .004], T = [0, 1, 2].map(() => new Float64Array(n * n)), w = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = i * n + j, v = climOf(map, map.r0 + i, map.c0 + j); w[k] = map.get('気候', map.r0 + i, map.c0 + j) >= 0 ? 1 : .05; T.forEach((t, q) => { t[k] = v[q] * w[k]; }); }
  const blur = a => { for (const [di, dj] of [[0, 1], [1, 0]]) { const s = a.slice(); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let v = 0; for (let d = -3; d <= 3; d++) v += K[Math.abs(d)] * s[Math.max(0, Math.min(n - 1, i + di * d)) * n + Math.max(0, Math.min(n - 1, j + dj * d))]; a[i * n + j] = v; } } return a; };
  blur(w); T.forEach(blur); o = Array.from({length: n * n}, (_, k) => T.map(t => t[k] / w[k])); SM.set(map, o); return o; }

// ---- 揺らぎの表: 名前 → [波の大きさ m, 番号, 重ねる数, ずらし, 向き(ラジアン。揺らぎの升目が東西南北にそろって、まっすぐな線に見えるのを防ぐ)] ----
export const FB = {wx: [9000, 1, 3, 0], wz: [9000, 11, 3, 0], big: [5200, 3, 4, 0], mid: [900, 9, 3, 0], fine: [160, 15, 2, 0], pat: [19000, 21, 2, 0], b1: [90, 25, 2, 3], b2: [90, 27, 2, 9], l1: [8000, 91, 5, 0], l2: [8000, 97, 5, 0], cx: [170000, 111, 6, 0, .55], cz: [170000, 121, 6, 0, 1.15], k1: [110000, 131, 7, 0, .4], k2: [110000, 141, 7, 0, 1.0]};
let nLat = 0; export const AT = {}; for (const k in FB) { AT[k] = nLat; nLat += FB[k][2]; } export const LATS = nLat + 1, CROP = nLat;   // 最後の1つ=畑の区画の升
const CROP_M = [.94, .34, -.34, .94], CROP_L = [330, 210];
// 模様の場所(m)。決まりの版では、世界の列・行×28.6km(緯度で縮めない。高緯度では模様が東西に縮む=限界)
export const WORLD_M = 28625;
// 基準の場所 (x,z) での、段ごとの升の番号と端数(倍精度で求め、板には小さい数だけ渡す)
export function lattice(x, z, I = new Int32Array(LATS * 2), F = Array.from({length: LATS}, () => ({x: 0, y: 0}))) {
  const put = (i, a, b) => { const p = Math.floor(a), q = Math.floor(b); I[i * 2] = p; I[i * 2 + 1] = q; F[i].x = a - p; F[i].y = b - q; };
  for (const k in FB) { const [L, , n, add, ro = 0] = FB[k], co = Math.cos(ro), si = Math.sin(ro); let a = (co * x - si * z) / L + add, b = (si * x + co * z) / L + add; for (let i = 0; i < n; i++) { put(AT[k] + i, a, b); const t = 1.6 * a - 1.2 * b + 7.3; b = 1.2 * a + 1.6 * b + 7.3; a = t; } }
  put(CROP, (CROP_M[0] * x + CROP_M[2] * z) / CROP_L[0], (CROP_M[1] * x + CROP_M[3] * z) / CROP_L[1]); return {I, F}; }

// ---- 決まりの式(GLSL でも JavaScript でもそのまま読める書き方だけを使う) ----
// 入る値: tree・dry・warm=気候 / h=高さ sl=傾き(縦÷横) fl=谷すじ(−1〜1) d・w=川までの距離と川幅(m) / big・mid・fine・pat=揺らぎ
//         dr=集落の縁からの距離÷畑の輪の幅(縁の外で0〜) de=中心からの距離÷縁の半径 kd=集落の種類の濃さ
export const RULE = [
  ['river', 'w>0.?st(max(w*2.,30.)+690.,w,d):0.'],                                 // 川の近さ(谷の幅の中だけ。川までの距離の絵が届く所まで)
  ['flat_', 'st(.16,.03,sl)'],                                                    // 畑を置ける傾き(約2度まで満点、9度で無し)
  ['tl', 'mix(900.,4000.,warm)+250.*big'],                                         // 木の限界の高さ
  ['rk', 'max(st(.68,1.05,sl+.09*mid+.06*fine+.30*st(.4,.9,dry)),st(-250.,450.,h-tl)*st(.16,.50,sl+.10*mid))'],
  ['shore', 'st(.5,3.,h)'],                                                        // 波打ちぎわの砂には、畑も森も無い
  ['town', 'st(1.12,.80,de+.20*mid+.10*fine)*kd'],                                 // 街・村の中
  ['farm', 'st(-.07,.07,1.-dr+.22*big+.16*mid+.16*fine+.30*river)*flat_*shore*st(1.75,1.40,dr)*(1.-st(1.12,.80,de+.20*mid+.10*fine))'],
  ['fs', 'tree+.55*st(.35,.9,fl+.25*mid)*st(.5,.8,dry)*st(1.02,.8,dry+.1*pat)+.17*big+.13*mid+.05*fine+.20*fl*(.35+dry)+.12*st(.08,.3,sl)*(1.-dry)+.30*river*st(.25,.8,dry)*st(900.,60.,d)-.9*st(-150.,350.,h-tl)'],
  ['wood', 'st(.44,.56,fs)*(1.-.85*rk)'],                                           // 畑と街で切る前の森
  ['forest', 'wood*shore*(1.-farm*.92)*(1.-town)'],
  ['con', 'min(1.,max(0.,(.62-warm)*2.2+(h-900.-warm*1400.)/900.))'],               // 針葉樹の割合
  ['bank', 'min(1.,wood+.60*st(.98,.45,dry)*st(0.,.2,tree))*(1.-town)*shore'],      // 川の岸で木が育つ割合(乾いた土地でも水ぎわは少し残る)
  ['reed', 'st(1.02,.75,dry)*st(0.,.15,warm)*(1.-town)'],                           // 岸の草
];
export const glsl = names => RULE.filter(r => names.includes(r[0])).map(([k, e]) => `float ${k}=${e};`).join(' '), exprOf = k => RULE.find(r => r[0] === k)[1];
const evalRule = new Function('v', 'st', 'mix', 'min', 'max', 'const {tree,dry,warm,h,sl,fl,d,w,big,mid,fine,pat,dr,de,kd}=v;' + RULE.map(([k, e]) => `const ${k}=${e};`).join('') + 'return {' + RULE.map(r => r[0]).join(',') + '}');
const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mixf = (a, b, t) => a + (b - a) * t;

// ---- 集落の広がり ----
export const STAGES = ['集落', '村', '市場町', '都市', '大都市', '首都'];   // 12-15 決定
export const edgeR = pop => 80 + 60 * Math.sqrt(Math.max(0, pop) / 100);     // 縁(市街)の半径 m。街の形成の「街の広さの目安」と同じ
export const STEEP = 15, GAP = {街: 3000, 村: 1200, 集落: 600}, RIVER_NEAR = 300, RIVER_GOOD = 2000, NOISE = 0.6;   // 12-23「ひとまずこれで進めて」の値(仮)
const KD = {街: 1, 村: .8, 集落: .65};

export const rng = (a, b, c) => { let s = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const gaussOf = R => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());
// 住みやすさの点(0〜1)=平らさ×低さ×水の近さ
export const SEA_MIN = 2;   // 海面から2mより低い陸は、波のかかる砂浜として絵にするので、住む所にしない(仮)
const wetScore = (s, hLow) => { if (s.h < SEA_MIN) return 0; const low = 1 / (1 + Math.max(0, s.h - hLow) / 300), d = s.riverD, wet = d < RIVER_NEAR ? 0.6 : d <= RIVER_GOOD ? 1 : Math.max(0.3, Math.exp(-(d - RIVER_GOOD) / 5000)); return low * wet; };
const flatScore = sl => sl > STEEP ? 0 : sl <= 5 ? 1 : 1 - 0.9 * (sl - 5) / (STEEP - 5);
export function liveScore(g, X, Y, hLow) { const s = g.sample(X, Y); return s.water ? 0 : flatScore(g.slope(X, Y, 30)) * wetScore(s, hLow); }

export class FaceLand {
  // ground=FaceGround、towns=[{id, X, Y, 人口, 段階, 置いた}](X,Y の整数の所=街のあるマス。置いた=true なら場所はもう決まりどおり)
  constructor(ground, towns) { this.g = ground; this.map = ground.map; this.seed = ground.seed; this._f = new Map(); this.unplaced = {街: 0, 村: 0, 集落: 0}; this.byFace = new Map();
    for (const t of towns) { const k = Math.floor(t.Y) + ',' + Math.floor(t.X); if (!this.byFace.has(k)) this.byFace.set(k, []); this.byFace.get(k).push(t); } for (const a of this.byFace.values()) a.sort((p, q) => q['人口'] - p['人口'] || (p.id < q.id ? -1 : 1)); }
  // 1つの面の住む所。面の中だけで決まる(隣の面・切り出しの広さ・見る順番に左右されない)。縁に寄りすぎないよう、面の端から間隔の半分は空ける
  face(r, c) { const key = r + ',' + c; let out = this._f.get(key); if (out) return out; this._f.set(key, out = []); const M = this.map, g = this.g; if (!M.has(r, c)) return out;
    const T = this.byFace.get(key) || [], nv = M.get('村', r, c) | 0, nh = M.get('集落', r, c) | 0; if (!T.length && !nv && !nh) return out;
    const flats = g.flats; g.flats = [];   // 整地する前の地面で選ぶ(先に見た街の整地に左右されない)
    const [mx, mz] = g.mPerPx(r + .5), R = rng(this.seed, r, c), pts = []; let hLow = Infinity, pool = null; const sorted = [], rn = [];
    // 候補の点は、要る時に初めて調べる。傾き(5倍の手間)は、順番が回ってきた点だけ測る
    const open = () => { if (pool) return; for (let i = 0; i < 4 * (nv + nh) + 48; i++) { const X = c + R(), Y = r + R(), s = g.sample(X, Y); if (!s.water && this.lake(X, Y) > .05) s.water = true; pts.push({X, Y, s}); if (!s.water) hLow = Math.min(hLow, s.h); } for (const p of pts) p.ub = p.s.water ? 0 : wetScore(p.s, hLow) * Math.exp(NOISE * gaussOf(R)); pool = pts.filter(p => p.ub > 0).sort((a, b) => a.ub - b.ub); };
    const cand = i => { open(); while (sorted.length <= i && pool.length) { const p = pool.pop(); if (p.ok) { sorted.push(p); continue; } p.ub *= flatScore(g.slope(p.X, p.Y, 30)); p.ok = true; if (p.ub <= 0) continue; let a = 0, b = pool.length; while (a < b) { const m = (a + b) >> 1; if (pool[m].ub <= p.ub) a = m + 1; else b = m; } pool.splice(a, 0, p); } return sorted[i]; };
    const close = (p, gap) => out.some(e => Math.hypot((p.X - e.X) * mx, (p.Y - e.Y) * mz) < Math.max(gap, e.edge + gap / 2));
    const pick = (gap, inset) => { const ax = inset / mx, az = inset / mz; for (const q of [gap, gap / 2]) for (let i = 0, p; (p = cand(i)); i++) if (!p.used && p.X - c > ax && c + 1 - p.X > ax && p.Y - r > az && r + 1 - p.Y > az && !close(p, q)) { p.used = true; return p; } return null; };
    const add = (id, kind, stage, pop, X, Y, o = {}) => out.push({id, kind, stage, pop, X, Y, edge: edgeR(pop), kd: KD[kind], ...o});
    for (const t of T) { if (t['置いた']) { add('t' + t.id, '街', t['段階'], t['人口'], t.X, t.Y, {t}); continue; } const p = pick(GAP['街'], edgeR(t['人口']) + 600); if (!p) this.unplaced['街']++; add('t' + t.id, '街', t['段階'], t['人口'], p ? p.X : t.X, p ? p.Y : t.Y, {t}); }
    const Q = rng(this.seed ^ 0x5bd1e995, r, c), kinds = [], wts = []; for (let k = 0; k < nv; k++) { kinds.push('村'); wts.push(3 * Math.exp(.3 * gaussOf(Q))); } for (let k = 0; k < nh; k++) { kinds.push('集落'); wts.push(Math.exp(.3 * gaussOf(Q))); }
    const tot = wts.reduce((a, b) => a + b, 0) || 1, people = +M.get('農村人口', r, c) || 0;
    kinds.forEach((kd, k) => { const p = pick(GAP[kd], GAP[kd] / 2); if (!p) { this.unplaced[kd]++; return; } add((kd === '村' ? 'v' : 'h') + r + '_' + c + '_' + k, kd, kd === '村' ? 1 : 0, Math.max(kd === '村' ? 80 : 10, Math.round(people * wts[k] / tot)), p.X, p.Y); });
    g.flats = flats;
    // 畑の輪: 面の畑の広さ(地図データの割合)を、人口に比例して分ける。置けない急な所のぶん、輪を広げる
    const per = this.farmPer(r, c); for (const e of out) e.domain = Math.sqrt(e.edge * e.edge + e.pop * per / Math.PI); return out; }
  // 1人あたりの畑の広さ(㎡)。面の畑の広さ ÷ 面の人口(農村人口+街の人口)。急で置けない所のぶんは、輪を広げて取り返す
  farmPer(r, c) { const M = this.map, [mx, mz] = this.g.mPerPx(r + .5), P = (+M.get('農村人口', r, c) || 0) + (this.byFace.get(r + ',' + c) || []).reduce((s, t) => s + t['人口'], 0); if (!(P > 0)) return 0; return (+M.get('畑', r, c) || 0) * mx * mz / P * this.spread(r, c); }
  // 面の中の、畑を置ける平らな所の割合(24点で見る)から。ほとんど平らな所が無い面では7倍で打ち切る(地図の割合に足りなくなる=限界)
  spread(r, c) { const g = this.g, fl = g.flats; g.flats = []; let u = 0; for (let k = 0; k < 24; k++) { const X = c + (k * .61803) % 1, Y = r + (k + .5) / 24; const s = g.sample(X, Y); if (!s.water) u += st(.5, 3, s.h) * st(.16, .03, Math.tan(g.slope(X, Y, 30) * Math.PI / 180)); } g.flats = fl; return 1 / (1.04 * Math.max(.14, u / 24)); }
  // 四角(世界の画素)に掛かる住む所(畑の輪まで)
  within(X0, Y0, X1, Y1) { const out = []; for (let r = Math.floor(Y0) - 1; r <= Math.floor(Y1) + 1; r++) for (let c = Math.floor(X0) - 1; c <= Math.floor(X1) + 1; c++) { const [mx, mz] = this.g.mPerPx(r + .5); for (const e of this.face(r, c)) { const R = e.edge * 1.3 + (e.domain - e.edge) * 1.8 + 60; if (e.X + R / mx > X0 && e.X - R / mx < X1 && e.Y + R / mz > Y0 && e.Y - R / mz < Y1) out.push(e); } } return out; }

  // ---- 1点の答え(板の絵と同じ式)。谷すじ fl は板だけが持つので、既定は0(川のそばでは谷すじは消えているので同じになる) ----
  noise(X, Y, names = ['big', 'mid', 'fine', 'pat', 'cx', 'cz']) { const {I, F} = lattice(X * WORLD_M, Y * WORLD_M, this._I ||= new Int32Array(LATS * 2), this._F ||= Array.from({length: LATS}, () => ({x: 0, y: 0}))), o = {}, sd = this.seed + 77;
    const h3 = (a, b, k) => { let t = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(k, 1274126177) + Math.imul(sd, 2147483647)) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296 * 2 - 1; }, q5 = f => f * f * f * (f * (f * 6 - 15) + 10);
    for (const k of names) { const [, no, n] = FB[k]; let a = 1, s = 0, w = 0; for (let i = 0; i < n; i++) { const j = AT[k] + i, p = I[j * 2], q = I[j * 2 + 1], u = q5(F[j].x), v = q5(F[j].y); s += a * mixf(mixf(h3(p, q, no + i), h3(p + 1, q, no + i), u), mixf(h3(p, q + 1, no + i), h3(p + 1, q + 1, no + i), u), v); w += a * a; a *= .55; } o[k] = s / Math.sqrt(w) * 1.9; } return o; }
  // 木の束などで使う、その場所の気候(絵と同じずらし方)
  climAt(X, Y) { const N = this.noise(X, Y, ['cx', 'cz']); return this.clim(X + N.cx * CLIM_WARP, Y + N.cz * CLIM_WARP); }
  // 湖の濃さ(0〜1)。絵と同じ式。湖の岸は、マスの四角ではなく揺らぎでずらした形なので、住む所はこれで避ける
  lake(X, Y) { const M = this.map, f = (r, c) => [2, 3].includes(M.get('種類', r, c)) ? 1 : 0, r = Math.floor(Y), c = Math.floor(X); let any = 0; for (let a = -2; a <= 2 && !any; a++) for (let b = -2; b <= 2; b++) if (f(r + a, c + b)) { any = 1; break; } if (!any) return 0;
    const N = this.noise(X, Y, ['k1', 'k2']), x = X + N.k1 * LAKE_WARP - .5, y = Y + N.k2 * LAKE_WARP - .5, j = Math.floor(x), i = Math.floor(y), u = x - j, v = y - i; return st(.44, .56, mixf(mixf(f(i, j), f(i, j + 1), u), mixf(f(i + 1, j), f(i + 1, j + 1), u), v)); }
  clim(X, Y) { const M = this.map, G = climSmooth(M), f = (r, c) => G[Math.max(0, Math.min(M.n - 1, r - M.r0)) * M.n + Math.max(0, Math.min(M.n - 1, c - M.c0))], x = X - .5, y = Y - .5, c = Math.floor(x), r = Math.floor(y), u = x - c, v = y - r, A = f(r, c), B = f(r, c + 1), C = f(r + 1, c), D = f(r + 1, c + 1); return A.map((a, i) => mixf(mixf(a, B[i], u), mixf(C[i], D[i], u), v)); }
  at(X, Y, {fl = 0, h, sl, d, w} = {}) { const g = this.g, N = this.noise(X, Y); if (h === undefined) { const s = g.sample(X, Y); h = s.h; d = s.riverD; w = s.riverW; } if (sl === undefined) sl = Math.tan(g.slope(X, Y, 30) * Math.PI / 180);
    const [tree, dry, warm] = this.clim(X + N.cx * CLIM_WARP, Y + N.cz * CLIM_WARP); let dr = 9, de = 9, kd = 0; for (const e of this.within(X, Y, X, Y)) { const q = g.distM(X, Y, e.X, e.Y); dr = Math.min(dr, Math.max(0, q - e.edge) / Math.max(1, e.domain - e.edge)); if (q / e.edge < 2) kd = Math.max(kd, e.kd); de = Math.min(de, q / e.edge); }
    return {tree, dry, warm, h, sl, ...evalRule({tree, dry, warm, h, sl, fl, d, w, dr, de, kd, ...N}, st, mixf, Math.min, Math.max)}; }
}
