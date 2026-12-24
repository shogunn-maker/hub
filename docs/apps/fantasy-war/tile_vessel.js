// tile_vessel.js — 28.6km面の子「区画の器」(項目 m-face28cls・設計書 face28_class_design.md 9章・L-8 ②・L-9)。第1版 2026-12-22。
// 本線①(12-22 23:05 ユーザー「では本線を決めて…」・順番は進行役の案): 区画の器を作る。
// 器=まだ作っていない詳細の約束。番号・クラス・世界の範囲・錨・種・版・粗い配置の要約だけを持ち、中身は持たない(9章)。
// 開くのは画面に大きく映る器だけ(24画素以上で開き、16画素より小さくなったら手放す。L-8 ②)、見る窓の中の面の中だけ。
// 中身(2mの高さ・草地や砂地・家・木)はまだ作らない(本線②以降・見せ方は後)。中身を作る関数は外から渡せる口だけ用意する。
// 壊すのは保管場所の片付けの時だけ(L-7)。開いた区画は地図データの「見せた区画の一覧」に入る(L-8 ③)。ground.js は書き換えない。
import {Mono, mixSeed} from './mono.js';
import {FaceViewer} from './face_class.js';

export const TILE_M = 128;                // 区画の一辺(m)。ground.js の区画(64×64の2mマス)と同じ大きさ
export const OPEN_PX = 24, CLOSE_PX = 16; // 開く・手放す画面の大きさ(画素。L-8 ②。iPhone 実測で調整する数)

// 区画の番号: 面(行・列)+面の中の(i=南へ, j=東へ)。面の北西の角から128mずつ。世界の中で1つに決まり、見る窓に依らない
export function tileKey(r, c, i, j) { return 't:' + r + ',' + c + ':' + i + ',' + j; }
// 面の中の区画の数(東西は緯度で縮むので面ごとに違う。最後の列・行は128mより小さいことがある)
export function tileCount(map, r) { const [mx, mz] = map.faceSize(r); return [Math.ceil(mz / TILE_M), Math.ceil(mx / TILE_M)]; }

// 画面に映る大きさ(画素)= 区画の一辺 ÷ カメラからの距離 × 画面の焦点の長さ。cam: {h: 高さm, fovY: 縦の画角(度), screenH: 画面の高さ(画素)}
export function focalPx(cam) { return (cam.screenH / 2) / Math.tan((cam.fovY * Math.PI / 180) / 2); }

export class TileVessel extends Mono {
  static type = 'TileVessel';
  // m: map・r・c(親の面)・i・j。種=親の面の種と番号から(9章「子の種は親の種と子の番号」)
  constructor(map, r, c, i, j, faceSeed) {
    super(null, {map, r, c, i, j}, mixSeed(faceSeed, 'tile', i * 4096 + j));
    this.key = tileKey(r, c, i, j); this.opened = 0; this.shown = false; this.content = null; this.lastUsed = 0; this.born = null; this.life = Infinity;
  }
  get map() { return this.m.map; }
  // 世界の範囲(面の北西の角からの m)と錨(区画の真ん中)。範囲の外側は面の縁で切る
  get range() { const [mx, mz] = this.map.faceSize(this.m.r), x0 = this.m.j * TILE_M, z0 = this.m.i * TILE_M; return {x0, z0, x1: Math.min(mx, x0 + TILE_M), z1: Math.min(mz, z0 + TILE_M)}; }
  get anchor() { const R = this.range; return {r: this.m.r, c: this.m.c, x: (R.x0 + R.x1) / 2, z: (R.z0 + R.z1) / 2}; }
  // 粗い配置の要約: 親の面のメンバーから読むだけ(写さない)。親は子の器の場所・数・向きの大雑把な所までを決め、中身は決めない
  summary() { const M = this.map, r = this.m.r, c = this.m.c; return {種類: M.get('種類', r, c), 平均高: M.get('高さ', r, c), 畑: M.get('畑', r, c), 街: M.get('街', r, c)}; }
  // 開く(=コンストラクト): 見せた区画の一覧に入れ、その時の形の版を覚える。中身は渡された関数があれば作る(今は無し)
  open(fill) {
    if (!this.shown) { this.map.markShown(this.key, this.m.r, this.m.c); this.shown = true; this.shapeVer = this.map.shapeVersion(this.m.r, this.m.c); }
    if (!this.content && fill) this.content = fill(this); this.opened++; return this;
  }
  construct() { return []; }                    // 孫の器(地区・家・木など)はまだ無い。孫は閉じたまま(9章)
  // 手放す: 印だけ。壊すのは片付けの時(L-7)
  release(who) { this.needers.delete(who); }
  destruct() { super.destruct(); this.content = null; }   // 一覧(見せた区画)は地図データの側に残る(L-4)
  expired(t) { return this.born !== null && t >= this.born + this.life; }
  get bytes() { return 160 + (this.content && this.content.bytes || 0); }   // 器そのもの+中身(見積もり)
}

// ---- 見る窓: 面と区画の器を必要とする者 ----
// update(px, py, worldTime): 面は FaceViewer のとおり(5,120mで作り7,680mで手放す)。
// その面の中で、画面に24画素以上に映る区画の器を開き、16画素より小さくなった器を手放す。器は保管場所に置き、戻れば使い回す
export class TileViewer {
  constructor(map, keep, {cam = {h: 2, fovY: 60, screenH: 800}, fill = null, name = 'view'} = {}) {
    this.map = map; this.keep = keep; this.cam = cam; this.fill = fill; this.name = name;
    this.faces = new FaceViewer(map, keep, {name}); this.held = new Map(); this.stat = {made: 0, reused: 0, released: 0};
  }
  // カメラから区画までの最短の距離(m。高さも入れる)
  dist(face, px, py, R) {
    const [mx, mz] = this.map.faceSize(face.r), W = this.map.W; let dc = px - face.c; dc = ((dc % W) + W) % W; if (dc > W / 2) dc -= W;
    const x = dc * mx, z = (py - face.r) * mz, dx = x < R.x0 ? R.x0 - x : x > R.x1 ? x - R.x1 : 0, dz = z < R.z0 ? R.z0 - z : z > R.z1 ? z - R.z1 : 0;
    return Math.hypot(dx, dz, this.cam.h);
  }
  px(d) { return TILE_M / Math.max(d, 1e-3) * focalPx(this.cam); }
  update(px, py, worldTime = 0) {
    const faces = this.faces.update(px, py, worldTime), F = focalPx(this.cam), dOpen = TILE_M * F / OPEN_PX;   // 24画素になる距離
    const live = new Set();
    for (const f of faces) {
      const [ni, nj] = tileCount(this.map, f.r), [mx, mz] = this.map.faceSize(f.r), W = this.map.W;
      let dc = px - f.c; dc = ((dc % W) + W) % W; if (dc > W / 2) dc -= W; const x = dc * mx, z = (py - f.r) * mz;
      const i0 = Math.max(0, Math.floor((z - dOpen) / TILE_M)), i1 = Math.min(ni - 1, Math.floor((z + dOpen) / TILE_M));
      const j0 = Math.max(0, Math.floor((x - dOpen) / TILE_M)), j1 = Math.min(nj - 1, Math.floor((x + dOpen) / TILE_M));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const key = tileKey(f.r, f.c, i, j); if (this.held.has(key)) { live.add(key); continue; }
        let t = this.keep.get(key); const R = t ? t.range : {x0: j * TILE_M, z0: i * TILE_M, x1: Math.min(mx, (j + 1) * TILE_M), z1: Math.min(mz, (i + 1) * TILE_M)};
        if (this.px(this.dist(f, px, py, R)) < OPEN_PX) continue;
        if (t) this.stat.reused++; else { t = new TileVessel(this.map, f.r, f.c, i, j, f.seed); t.born = worldTime; this.keep.put(key, t); this.stat.made++; }
        t.needers.add(this.name); t.open(this.fill); this.keep.resize(t); this.held.set(key, t); live.add(key);
      }
    }
    for (const [key, t] of this.held) {
      const f = {r: t.m.r, c: t.m.c}, small = this.px(this.dist(f, px, py, t.range)) < CLOSE_PX, faceGone = !faces.some(x => x.r === f.r && x.c === f.c);
      if (small || faceGone) { t.release(this.name); this.held.delete(key); this.stat.released++; } else t.lastUsed = this.keep.clock;
    }
    if (this.keep.over) this.keep.condense(worldTime);
    return [...this.held.values()];
  }
}
