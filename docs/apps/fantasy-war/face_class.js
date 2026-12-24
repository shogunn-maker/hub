// face_class.js — 28.6km面のクラスの「作る・壊す・片付け」(項目 m-face28cls・設計書 face28_class_design.md L章)。第1版 2026-12-22。
// ユーザーの指示: 12-22 05:43「データは最小。面は最初の地図データのデータをメンバとしてつくられるクラスで見るときにコントラクトされる。
//   その前は面をらしく見せるだけ」・05:51「クラスには寿命…ディストラクトは置き場所をコンデンスする時…良く変動されるクラスは
//   常にやり直しをする場所、そうではないものは保管場所…メモリ不足の度にコンデンス」・09:39 委任(L-8 の6点)・22:37「続けて」。
// 見せ方はまだ作らない(05:43「見せる方法はこれから作る」)。このファイルは面クラスの一生だけを持つ。ground.js は書き換えない。
import {Mono, mixSeed} from './mono.js';

// 最初の地図データの欄(ground.js FIELDS と同じ14欄)。面を作る時にメンバーとして写すのはこれだけ(L-2)
export const FIELDS = ['高さ', '種類', '下流', '流量', '気候', '畑', '街', '文化圏', '村', '集落', '農村人口', '柵', '危険', '魔力'];
// 地面の形に響く欄(形の版を上げる)。ほかは値の版(設計書 4-1)。道・縁・整地は地図データに入った時に足す
export const SHAPE = new Set(['高さ', '種類', '下流', '流量']);
export const MAKE_R = 5120, DROP_R = 7680;          // 面を作る距離・手放す距離(m。L-8 ②)
export const RELIEF_MIN = 8;                        // 起伏の下限(m。L-8 ①)

// ---- 地図データの口(持ち主は世界。ほかのシミュレーターはここに書く。面クラスには書かない L-5) ----
// slice: townsim.py の「地面」と同じ形({行, 列, n, 辺km, 欄ごとの配列})。今は見る所のまわりの切り出しだけを持つ
export class MapData {
  constructor(slice, {seed = 1, W = 1400, H = 700} = {}) {
    this.r0 = slice['行']; this.c0 = slice['列']; this.n = slice.n; this.km = slice['辺km']; this.W = W; this.H = H; this.seed = seed >>> 0;
    this.a = {}; for (const f of FIELDS) this.a[f] = Float64Array.from(slice[f]);
    const N = this.n * this.n; this.shapeVer = new Uint32Array(N); this.valueVer = new Uint32Array(N);
    this.shown = new Map();   // 見せた区画の一覧: 区画の鍵 → {r, c, 形の版}(L-8 ③。壊しても残す唯一の物 L-4)
    this.prev = new Map();    // 前の形: 面の鍵 → {欄: {値, 版}}。見せた区画のある面の形が変わった時だけ(L-8 ③)
  }
  idx(r, c) { const i = r - this.r0, j = ((c - this.c0) % this.W + this.W) % this.W; return i >= 0 && j >= 0 && i < this.n && j < this.n ? i * this.n + j : -1; }
  has(r, c) { return this.idx(r, c) >= 0; }
  get(f, r, c) { const k = this.idx(r, c); return k < 0 ? undefined : this.a[f][k]; }
  shapeVersion(r, c) { const k = this.idx(r, c); return k < 0 ? 0 : this.shapeVer[k]; }
  valueVersion(r, c) { const k = this.idx(r, c); return k < 0 ? 0 : this.valueVer[k]; }
  faceKey(r, c) { return r + ',' + (((c % this.W) + this.W) % this.W); }
  hasShown(r, c) { const fk = this.faceKey(r, c); for (const s of this.shown.values()) if (this.faceKey(s.r, s.c) === fk) return true; return false; }
  // ほかのシミュレーターが書く口。形の欄なら形の版、ほかは値の版が上がる。見せた区画のある面の形が変わる時だけ、前の値を1つ残す
  set(f, r, c, v) {
    const k = this.idx(r, c); if (k < 0) return false; const old = this.a[f][k]; if (old === v) return true;
    if (SHAPE.has(f)) {
      if (this.hasShown(r, c)) { const fk = this.faceKey(r, c), p = this.prev.get(fk) || {}; if (!(f in p)) p[f] = {値: old, 版: this.shapeVer[k]}; this.prev.set(fk, p); }
      this.shapeVer[k]++;
    } else this.valueVer[k]++;
    this.a[f][k] = v; return true;
  }
  // 区画を見せた印(区画の鍵は見せる側が決める。ここは番号と、その時の形の版だけを持つ)
  markShown(tileKey, r, c) { this.shown.set(tileKey, {r, c, 形の版: this.shapeVersion(r, c)}); }
  // 見せた区画を、はっきり変化として見せ直した時(12-16「近づいたら変化していた」): 前の形を捨て、一覧の版を今に上げる
  reshow(r, c) { const fk = this.faceKey(r, c); this.prev.delete(fk); for (const s of this.shown.values()) if (this.faceKey(s.r, s.c) === fk) s['形の版'] = this.shapeVersion(r, c); }
  // 面の大きさ(m)。東西は緯度で縮む(設計書 3章)。行の真ん中の緯度で測る
  faceSize(r) { const lat = (90 - (r + 0.5) * 180 / this.H) * Math.PI / 180; return [this.km * 1000 * Math.max(Math.cos(lat), 0.05), this.km * 1000]; }
  // 保存する量(バイト・見積もり)。見せた区画1つ=約16B、前の形1欄=約16B
  savedBytes() { let b = this.shown.size * 16; for (const p of this.prev.values()) b += Object.keys(p).length * 16; return b; }
}

// ---- 置き場所2つ(L-7) ----
// やり直し場所: よく変わる物。持ち続けず、こまごとに空にする(begin)。片付けは要らない
export class RedoPlace {
  constructor() { this.m = new Map(); this.made = 0; }
  begin() { for (const o of this.m.values()) o.destruct && o.destruct(); this.m.clear(); }
  get(key, make) { let o = this.m.get(key); if (!o) { o = make(); this.m.set(key, o); this.made++; } return o; }
  get size() { return this.m.size; }
}
// 保管場所: あまり変わらない物。作ったら置いておき、また見た時はそのまま使う。
// 壊すのは片付け(condense)の時だけ。順=①寿命が尽きた物 ②だれも必要としていない物のうち最後に使ったのが古い物。必要とされている物は壊さない
export class KeepPlace {
  constructor({limit = 64 * 1024 * 1024, target = 0.8} = {}) { this.m = new Map(); this.bytes = 0; this.limit = limit; this.target = target; this.clock = 0; this.log = []; }
  tick() { return ++this.clock; }
  has(key) { return this.m.has(key); }
  get(key) { const o = this.m.get(key); if (o) o.lastUsed = this.clock; return o; }
  put(key, o) { if (this.m.has(key)) return this.m.get(key); o.keepKey = key; o.lastUsed = this.clock; this.m.set(key, o); o._kb = o.bytes || 0; this.bytes += o._kb; return o; }
  // 中身が増えた・減った時に量を数え直す(器を開いて中身を作った時など)
  resize(o) { if (!this.m.has(o.keepKey)) return; const b = o.bytes || 0; this.bytes += b - (o._kb || 0); o._kb = b; }
  get over() { return this.bytes > this.limit; }
  // 片付け: 足りなくなった時だけ呼ぶ(呼ぶ側は over を見る)。worldTime=世界の時(年)。足りる所(limit×target)まで壊して止める
  condense(worldTime = 0, {force = false} = {}) {
    if (!force && !this.over) return {freed: 0, destroyed: 0};
    const goal = force ? 0 : this.limit * this.target, before = this.bytes, out = [];
    const all = [...this.m.values()].filter(o => !o.needers || o.needers.size === 0);
    const dead = all.filter(o => o.expired && o.expired(worldTime)), idle = all.filter(o => !(o.expired && o.expired(worldTime))).sort((a, b) => a.lastUsed - b.lastUsed);
    for (const o of [...dead, ...idle]) { if (this.bytes <= goal) break; this._drop(o); out.push(o.keepKey); }
    this.log.push({clock: this.clock, freed: before - this.bytes, destroyed: out});
    return {freed: before - this.bytes, destroyed: out.length, keys: out};
  }
  _drop(o) { this.m.delete(o.keepKey); this.bytes -= o._kb || 0; o.destruct(); o.condensed = true; }
}

// ---- 面クラス ----
// m: map(地図データ)・r・c。作る時に地図データのその面の14欄をメンバーとして写す(L-2)。種は世界の種と行・列から出す
export class Face extends Mono {
  static type = 'Face';
  constructor(map, r, c) { const C = ((c % map.W) + map.W) % map.W; super(null, {map, r, c: C}, mixSeed(map.seed, 'face', r * 100003 + C)); this.born = null; this.life = Infinity; this.lastUsed = 0; this.built = 0; }
  get map() { return this.m.map; }
  get r() { return this.m.r; }
  get c() { return this.m.c; }
  // 作る(コンストラクト): 子(区画の器)はまだ無い(見せ方は後)。メンバーを写して版を覚える
  construct() { this._copy(); this.built++; return []; }
  _copy() {
    const M = this.map, o = {}; for (const f of FIELDS) o[f] = M.get(f, this.r, this.c);
    o['起伏'] = this._relief(); this.members = o; this.shapeVer = M.shapeVersion(this.r, this.c); this.valueVer = M.valueVersion(this.r, this.c);
  }
  // 起伏=その面と周り8面の高さのばらつき(標準偏差)。下限8m。地図データに新しい欄は足さない(L-8 ①)。地図データの外の隣は数えない
  _relief() { const M = this.map, v = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const h = M.get('高さ', this.r + a, this.c + b); if (h !== undefined) v.push(h); }
    const mean = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length); return Math.max(RELIEF_MIN, sd); }
  // 手放す: 印を付けるだけで壊さない(L-7。壊すのは保管場所の片付けの時)
  release(who) { this.needers.delete(who); if (this.kids) for (const k of this.kids) k.release(who); }
  need(who, depth = 99) { super.need(who, depth); if (!this.members) this.members = (this._copy(), this.members); this.refresh(); return this; }
  // 生きている間に地図データが変わった時(L-5): 値の版だけ違えばメンバーを写し直す。形の版が違えば、まだ見せていない子だけ作り直す(子はまだ無い)
  refresh() {
    if (!this.members) return 'none'; const M = this.map, sv = M.shapeVersion(this.r, this.c), vv = M.valueVersion(this.r, this.c);
    if (sv !== this.shapeVer) { this._copy(); if (this.kids) for (const k of this.kids) if (!k.shown) k.destruct && k.destruct(); return 'shape'; }
    if (vv !== this.valueVer) { for (const f of FIELDS) if (!SHAPE.has(f)) this.members[f] = M.get(f, this.r, this.c); this.valueVer = vv; return 'value'; }
    return 'same';
  }
  expired(t) { return this.born !== null && t >= this.born + this.life; }   // 面は世界と同じ寿命(既定は尽きない)
  get bytes() { return FIELDS.length * 8 + 8 + 64; }                          // 写したメンバー+起伏+入れ物(見積もり)
}

// ---- 見る窓: 面を必要とする者(L-3) ----
// update(px, py): 世界の画素(小数)での窓の真ん中。作る距離に入った面を need、手放す距離より遠い面を release。
// 面は保管場所から探し、無ければ作って入れる。片付けは保管場所が足りない時だけ
export class FaceViewer {
  constructor(map, keep, {makeR = MAKE_R, dropR = DROP_R, name = 'view'} = {}) { this.map = map; this.keep = keep; this.makeR = makeR; this.dropR = dropR; this.name = name; this.held = new Map(); this.stat = {made: 0, reused: 0, released: 0}; }
  // 窓の真ん中から面(長方形)までの最短の距離(m)。東西は一周でつながる
  dist(px, py, r, c) {
    const [mx, mz] = this.map.faceSize(Math.floor(py)), W = this.map.W;
    let dc = 0; { const x = ((px % W) + W) % W; let a = c - x, b = x - (c + 1); a = ((a % W) + W) % W; b = ((b % W) + W) % W; dc = (x >= c && x < c + 1) ? 0 : Math.min(a, b); }
    const dr = py < r ? r - py : py > r + 1 ? py - r - 1 : 0; return Math.hypot(dc * mx, dr * mz);
  }
  update(px, py, worldTime = 0) {
    this.keep.tick(); const [mx, mz] = this.map.faceSize(Math.floor(py)), sx = Math.ceil(this.makeR / mx) + 1, sy = Math.ceil(this.makeR / mz) + 1;
    for (let r = Math.floor(py) - sy; r <= Math.floor(py) + sy; r++) for (let c = Math.floor(px) - sx; c <= Math.floor(px) + sx; c++) {
      if (!this.map.has(r, c)) continue; const key = this.map.faceKey(r, c); if (this.held.has(key)) continue;
      if (this.dist(px, py, r, ((c % this.map.W) + this.map.W) % this.map.W) > this.makeR) continue;
      let f = this.keep.get('face:' + key);
      if (f) this.stat.reused++; else { f = new Face(this.map, r, c); f.born = worldTime; this.keep.put('face:' + key, f); this.stat.made++; }
      f.need(this.name, 1); this.held.set(key, f);
    }
    for (const [key, f] of this.held) { if (this.dist(px, py, f.r, f.c) > this.dropR) { f.release(this.name); this.held.delete(key); this.stat.released++; } else f.lastUsed = this.keep.clock; }
    if (this.keep.over) this.keep.condense(worldTime);
    return [...this.held.values()];
  }
}
