// face_ground.js — 28.6km面の地面の高さを「世界座標」で決める(項目 m-face28cls・設計書 3章・7-1・13-1 の1と2)。第1版 2026-12-23。
// 本線③(街と道を面に載せる)の前に要る直し。今の ground.js は「見る街の位置」を原点・「街の種」を種にして地形を作るので、
// 違う街から同じ場所を見ると別の地形・別の川になる(設計書 13-1 の2)。ここでは、地図データ(MapData)と世界の種だけで決める。
// 座標: 世界の画素(X=列方向の小数・Y=行方向の小数。1画素=世界のマス1つ)。揺らぎは星の球の上の立体の位置で読む(継ぎ目も窓の原点も無い)。
// ground.js は書き換えない(作り方は ground.js と同じ考え: 平均=世界のマスの高さ、起伏=標準偏差×ガウス揺らぎ、川の谷、マスの平均の補正)。
import {RELIEF_MIN} from './face_class.js';

const PLANET_M = 40075e3, R_M = PLANET_M / (2 * Math.PI);
export const OCTAVES = 12, TOP_L = 14000, OFF_ITER = 5;   // 14km から半分ずつ12段で7mまで(設計書 7-1・13-1 の12)

function hash3(a, b, c, k) { let t = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177) + Math.imul(k, 2147483647)) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296 * 2 - 1; }
const sm = t => t * t * (3 - 2 * t);

export class FaceGround {
  // map: face_class.js の MapData。flats: 整地の輪 [{X, Y, rM, h}](街の形成が渡す。ここでは決めない)
  constructor(map) { this.map = map; this.seed = map.seed | 0; this.flats = []; this._off = new Map(); this._node = new Map(); this._rel = new Map(); this._sd = null; this._rv = null; }
  // ---- 座標 ----
  sphere(X, Y) { const lon = X / this.map.W * 2 * Math.PI, lat = Math.PI / 2 - Y / this.map.H * Math.PI; return [R_M * Math.cos(lat) * Math.cos(lon), R_M * Math.cos(lat) * Math.sin(lon), R_M * Math.sin(lat)]; }
  mPerPx(Y) { const lat = (90 - Y * 180 / this.map.H) * Math.PI / 180; return [this.map.km * 1000 * Math.max(Math.cos(lat), 0.05), this.map.km * 1000]; }
  // 2点の間の距離(m)。近い所だけで使う(東西は2点の真ん中の緯度で縮める)
  distM(X1, Y1, X2, Y2) { const W = this.map.W; let dX = X2 - X1; dX = ((dX % W) + W) % W; if (dX > W / 2) dX -= W; const [mx, mz] = this.mPerPx((Y1 + Y2) / 2); return Math.hypot(dX * mx, (Y2 - Y1) * mz); }
  // ---- ガウス揺らぎ(平均0・標準偏差1)。球の上の立体の位置の値のノイズを、14kmから7mまで12段重ねる(大きい波ほど強く H=0.8、ground.js と同じ) ----
  gauss(X, Y) {
    const [px, py, pz] = this.sphere(X, Y); let v = 0;
    for (let k = 0, L = TOP_L; k < OCTAVES; k++, L /= 2) {
      const u = px / L + k * 0.37, w = py / L + k * 0.71, q = pz / L + k * 0.13, a = Math.floor(u), b = Math.floor(w), c = Math.floor(q), fu = sm(u - a), fw = sm(w - b), fq = sm(q - c), kk = k + this.seed;
      const l = (i, j, m) => hash3(a + i, b + j, c + m, kk), x00 = l(0, 0, 0) + (l(1, 0, 0) - l(0, 0, 0)) * fu, x10 = l(0, 1, 0) + (l(1, 1, 0) - l(0, 1, 0)) * fu, x01 = l(0, 0, 1) + (l(1, 0, 1) - l(0, 0, 1)) * fu, x11 = l(0, 1, 1) + (l(1, 1, 1) - l(0, 1, 1)) * fu;
      v += Math.pow(0.5, 0.8 * k) * ((x00 + (x10 - x00) * fw) * (1 - fq) + (x01 + (x11 - x01) * fw) * fq);
    }
    if (!this._sd) { let s2 = 0; this._sd = 1; for (let i = 0; i < 2000; i++) { const g = this.gauss((i * 0.6180339) % this.map.W, 50 + (i * 0.4142135) % 600); s2 += g * g; } this._sd = Math.sqrt(s2 / 2000); }
    return v / this._sd;
  }
  // ---- 世界のマスの値をなめらかにつなぐ ----
  _h(r, c) { const v = this.map.get('高さ', r, c); return v === undefined ? this._edge(r, c) : v; }
  _edge(r, c) { const M = this.map, i = Math.max(M.r0, Math.min(M.r0 + M.n - 1, r)), d = ((c - M.c0) % M.W + M.W) % M.W, j = M.c0 + (d < M.n ? d : (d - M.n < (M.W - M.n) / 2 ? M.n - 1 : 0)); return M.get('高さ', i, j); }   // 切り出しの外は縁の値で代用(限界)
  base(X, Y) { const fi = Y - 0.5, fj = X - 0.5, i0 = Math.floor(fi), j0 = Math.floor(fj), ti = fi - i0, tj = fj - j0;
    const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    const row = di => cr(this._h(i0 + di, j0 - 1), this._h(i0 + di, j0), this._h(i0 + di, j0 + 1), this._h(i0 + di, j0 + 2), tj);
    return cr(row(-1), row(0), row(1), row(2), ti); }
  // 面の起伏=周り9面の高さのばらつき(face_class.js の Face と同じ。L-8 ①)。面の真ん中どうしを直線でつなぐ
  reliefOf(r, c) { const k = r + ',' + c; let v = this._rel.get(k); if (v !== undefined) return v; const a = []; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) a.push(this._h(r + p, c + q));
    const m = a.reduce((s, x) => s + x, 0) / 9; v = Math.max(RELIEF_MIN, Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / 9)); this._rel.set(k, v); return v; }
  sd(X, Y) { const fi = Y - 0.5, fj = X - 0.5, i0 = Math.floor(fi), j0 = Math.floor(fj), ti = fi - i0, tj = fj - j0;
    return (this.reliefOf(i0, j0) * (1 - tj) + this.reliefOf(i0, j0 + 1) * tj) * (1 - ti) + (this.reliefOf(i0 + 1, j0) * (1 - tj) + this.reliefOf(i0 + 1, j0 + 1) * tj) * ti; }
  // ---- 川の線: 地図データの「下流」と「流量」から。通る点も曲がりも、世界の種と世界のマス・世界の画素だけで決める(窓に依らない) ----
  rivers() {
    if (this._rv) return this._rv; const M = this.map, L = [], seed = this.seed;
    const pt = (r, c) => { const h = k => hash3(r, c, k, seed) * 0.25; return [c + 0.5 + h(1), r + 0.5 + h(2)]; };
    for (let i = 0; i < M.n; i++) for (let j = 0; j < M.n; j++) {
      const r = M.r0 + i, c = M.c0 + j, q = M.get('流量', r, c), d = M.get('下流', r, c), kind = M.get('種類', r, c);
      if (!(q > 1) || d < 0 || (kind !== 0 && kind !== 4)) continue;
      const r2 = r + Math.floor(d / 3) - 1, c2 = c + (d % 3) - 1; if (!M.has(r2, c2)) continue;
      let pts = [pt(r, c), pt(r2, c2)];
      for (let it = 0; it < 6; it++) { const o = [pts[0]]; for (let m = 1; m < pts.length; m++) { const a = pts[m - 1], b = pts[m], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-9;
        const rr = hash3(Math.round(a[0] * 4096), Math.round(a[1] * 4096), it, seed) * 0.5; o.push([(a[0] + b[0]) / 2 - dy / l * rr * l * 0.35, (a[1] + b[1]) / 2 + dx / l * rr * l * 0.35], b); } pts = o; }
      L.push({pts, w: 3 * Math.sqrt(q), q, r, c});
    }
    const key = (X, Y) => Math.floor(X * 20) + ',' + Math.floor(Y * 20);   // 入れ物は1/20マス(約1.4km)
    // 場所から川を引く表は、面1つぶんずつ、要る時(riverAt など)に作る(中身は全部を一度に作った時と同じ)
    const by = new Map(), done = new Map(); L.forEach((ln, li) => { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of ln.pts) { a0 = Math.min(a0, p[0]); a1 = Math.max(a1, p[0]); b0 = Math.min(b0, p[1]); b1 = Math.max(b1, p[1]); }
      for (let r = Math.floor(b0 - .05); r <= Math.floor(b1 + .05); r++) for (let c = Math.floor(a0 - .05); c <= Math.floor(a1 + .05); c++) { const k = r + ',' + c; if (!by.has(k)) by.set(k, []); by.get(k).push(li); } });
    const build = (r, c) => { const G = new Map(), k = r + ',' + c; done.set(k, G); for (const li of by.get(k) || []) { const ln = L[li]; for (let m = 1; m < ln.pts.length; m++) { const a = ln.pts[m - 1], b = ln.pts[m]; for (let t = 0; t <= 1; t += 0.25) { const x = Math.floor((a[0] + (b[0] - a[0]) * t) * 20), y = Math.floor((a[1] + (b[1] - a[1]) * t) * 20);
      for (let p = -1; p <= 1; p++) for (let s = -1; s <= 1; s++) { if (Math.floor((x + p) / 20) !== c || Math.floor((y + s) / 20) !== r) continue; const kk = (x + p) + ',' + (y + s); if (!G.has(kk)) G.set(kk, new Set()); G.get(kk).add(li * 1000 + m); } } } } return G; };
    const grid = {get(kk) { const [x, y] = kk.split(','), r = Math.floor(y / 20), c = Math.floor(x / 20); return (done.get(r + ',' + c) || build(r, c)).get(kk); }};
    return (this._rv = {lines: L, grid, key});
  }
  riverAt(X, Y) { const R = this.rivers(), set = R.grid.get(R.key(X, Y)); let best = 1e9, w = 0; if (!set) return [best, w]; const [mx, mz] = this.mPerPx(Y);
    for (const id of set) { const ln = R.lines[Math.floor(id / 1000)], m = id % 1000, a = ln.pts[m - 1], b = ln.pts[m], ax = (a[0] - X) * mx, ay = (a[1] - Y) * mz, bx = (b[0] - X) * mx, by = (b[1] - Y) * mz, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)), d = Math.hypot(ax + dx * t, ay + dy * t); if (d < best) { best = d; w = ln.w; } }
    return [best, w]; }
  // 揺らぎ(川の谷を入れた後・平均の補正の前)。谷の形は ground.js と同じ(谷底の幅と谷の斜面が戻る距離は ground.js の案のまま)
  rawG(X, Y) { const sd = this.sd(X, Y); let g = this.gauss(X, Y); const [d, w] = this.riverAt(X, Y);
    if (w > 0) { const floor = Math.max(w * 2, 30), V = floor + 600 + 4 * sd, t = Math.min(1, Math.max(0, (d - floor) / (V - floor))); g = Math.min(g, -2 + 4 * t * t * (3 - 2 * t)); }
    return [g, d, w, sd]; }
  // 面ごとの補正: 面の中の揺らぎの平均(16×16点)を、面の真ん中どうしでなめらかにつないで引く。寄せ(川)を入れた後に引く(設計書 7-1 の4・5)
  offOf(r, c) { const k = r + ',' + c; let v = this._off.get(k); if (v !== undefined) return v; let s = 0; for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) s += this.rawG(c + (b + 0.5) / 16, r + (a + 0.5) / 16)[0]; v = s / 256; this._off.set(k, v); return v; }
  // 面の真ん中の補正の値。真ん中どうしを直線でつなぐと、面の中の平均は「自分3/4・隣1/8ずつ」(縦横それぞれ)に混ざってずれる。
  // そこで、つないだ後の面の平均が、その面の揺らぎの平均にちょうど合うように、真ん中の値を5回の繰り返しで解く(ずれは約2%に縮む)
  nodeOff(r, c, it = OFF_ITER) { const k = it + ':' + r + ',' + c; let v = this._node.get(k); if (v !== undefined) return v; const m = this.offOf(r, c);
    if (it === 0) v = m; else { const p = (a, b) => this.nodeOff(r + a, c + b, it - 1), W1 = [0.125, 0.75, 0.125]; let mix = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) mix += W1[a + 1] * W1[b + 1] * p(a, b); v = p(0, 0) + (m - mix); }
    this._node.set(k, v); return v; }
  off(X, Y) { const fi = Y - 0.5, fj = X - 0.5, i0 = Math.floor(fi), j0 = Math.floor(fj), ti = fi - i0, tj = fj - j0, o = (r, c) => this.nodeOff(r, c);
    return (o(i0, j0) * (1 - tj) + o(i0, j0 + 1) * tj) * (1 - ti) + (o(i0 + 1, j0) * (1 - tj) + o(i0 + 1, j0 + 1) * tj) * ti; }
  // その場所の地面。整地(街の形成が渡す輪)は平均の補正の外(設計書 7-1 の6)
  sample(X, Y) {
    const [g0, d, w, sd] = this.rawG(X, Y), water = w > 0 && d < w / 2; let h = this.base(X, Y) + sd * (g0 - this.off(X, Y));
    if (water) h -= 1 + Math.sqrt(w) * 0.5;
    for (const f of this.flats) { const dd = this.distM(X, Y, f.X, f.Y); if (dd < f.rM * 1.6) { const k = Math.min(1, Math.max(0, (dd - f.rM) / (f.rM * 0.6))), s = k * k * (3 - 2 * k); h = f.h * (1 - s) + h * s; } }
    const kind = this.map.get('種類', Math.floor(Y), Math.floor(X)); return {h, water: water || kind === 1 || kind === 2 || kind === 3, sea: kind === 1, riverD: d, riverW: w};
  }
  // 傾き(度)。stepM の間隔で前後左右を引く
  slope(X, Y, stepM = 30) { const [mx, mz] = this.mPerPx(Y), dx = stepM / mx, dy = stepM / mz, hx = this.sample(X + dx, Y).h - this.sample(X - dx, Y).h, hy = this.sample(X, Y + dy).h - this.sample(X, Y - dy).h;
    return Math.atan(Math.hypot(hx, hy) / (2 * stepM)) * 180 / Math.PI; }
  // 整地の輪を足す。輪の高さ=輪の真ん中の、整地する前の高さ
  addFlat(X, Y, rM) { const f0 = this.flats; this.flats = []; const h = this.sample(X, Y).h; this.flats = f0; this.flats.push({X, Y, rM, h}); }
}
