// face_dwell.js — 人の住む所を割り出す(人口動態の役・試作 第1版 2026-12-23)。前の版 face_settle.js はそのまま残す(いつでも戻せる)。
// ユーザー 12-23: 「そもそも、人口動態シュミレーターとは人の住むところをどう割り出すかでしょ」「確か最初に軽い計算とガウスできめることと決めたはずだよ」「経済、気候、地形、それでほぼ決まるんだよ」。
// 決め方(軽い計算+ガウス。重い仕組みは足さない):
//  1. どの面に何人・村と集落が何個 = 地図データのまま(経済の「養える人の数」= 気候・地形・土から出た値。econ_base.py)。
//  2. 面の中のどこに住むか = 面の地形(face_ground.js のガウス起伏と川)を読んで、平らで・低くて・川に近い所ほど点を高くし、
//     点にガウスの揺らぎを掛けて、高い順に間隔を空けて選ぶ。同じ世界の種なら同じ場所になるので、場所は保存しない。
//  3. 1つずつの人数 = 面の農村人口を、村3・集落1の重みにガウスの揺らぎを掛けて分ける。
//  魔物などの危険は入れていない(未決)。街(市場町より上)は地図データの面の中で同じやり方で場所を選ぶ。道は交通網の仕事なので作らない。
import {Settlement, STAGES, FLAT_STAGE} from './face_settle.js';

// 数字(根拠): 15度=前の版の食い違いの線と同じ。間隔は中世の村どうしがおよそ1.5〜3km離れていた目安から取った仮の値。
// 川の近さの点(300m より近い=洪水で下げる・2km まで=最良)も仮の値。
export const STEEP = 15, GAP = {街: 3000, 村: 1200, 集落: 600}, RIVER_NEAR = 300, RIVER_GOOD = 2000, NOISE = 0.6;

const rng = (a, b, c) => { let s = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const gaussOf = R => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());

// 住みやすさの点(0〜1): 地形だけ。面の中では気候と経済は同じなので、面ごとの数(1)にもう入っている
export function liveScore(g, X, Y, hLow) {
  const s = g.sample(X, Y); if (s.water) return 0;
  const sl = g.slope(X, Y, 30); if (sl > STEEP) return 0;
  const flat = sl <= 5 ? 1 : 1 - 0.9 * (sl - 5) / (STEEP - 5);
  const low = 1 / (1 + Math.max(0, s.h - hLow) / 300);
  const d = s.riverD, wet = d < RIVER_NEAR ? 0.6 : d <= RIVER_GOOD ? 1 : Math.max(0.3, Math.exp(-(d - RIVER_GOOD) / 5000));
  return flat * low * wet;
}

export function placeDwell(slice, g) {
  const M = g.map, seed = g.seed, ents = [], unplaced = {街: 0, 村: 0, 集落: 0}, near = [];
  const tooClose = (X, Y, gap) => near.some(e => Math.abs(e.Y - Y) < 0.2 && g.distM(X, Y, e.X, e.Y) < Math.max(gap, e.edge + gap / 2));
  const faces = new Map();
  const candOf = (r, c, n) => { const k = r + ',' + c; if (faces.has(k)) return faces.get(k);
    const R = rng(seed, r, c), pts = []; let hLow = Infinity;
    for (let i = 0; i < n; i++) { const X = c + R(), Y = r + R(), s = g.sample(X, Y); pts.push({X, Y}); if (!s.water) hLow = Math.min(hLow, s.h); }
    for (const p of pts) { p.score = liveScore(g, p.X, p.Y, hLow) * Math.exp(NOISE * gaussOf(R)); }
    pts.sort((a, b) => b.score - a.score); const v = pts.filter(p => p.score > 0); faces.set(k, v); return v; };
  const want = (r, c) => (M.get('村', r, c) | 0) + (M.get('集落', r, c) | 0);
  const pick = (r, c, gap) => { const C = candOf(r, c, 4 * want(r, c) + 48);
    for (const g2 of [gap, gap / 2]) for (let i = 0; i < C.length; i++) if (!C[i].used && !tooClose(C[i].X, C[i].Y, g2)) { C[i].used = true; return C[i]; }
    return null; };
  // 街: 地図データの面の中で選ぶ(段階の高い順)
  for (const t of [...slice['街']].sort((a, b) => b['段階'] - a['段階'])) {
    const r = Math.floor(t.y), c = Math.floor(t.x); if (!M.has(r, c)) continue; const p = pick(r, c, GAP['街']);
    const e = new Settlement({id: 't' + t.id, kind: '街', stage: t['段階'], stageName: STAGES[t['段階']], pop: t['人口'], X: p ? p.X : t.x, Y: p ? p.Y : t.y, src: '人口動態(face_dwell)', from: [t.x, t.y]});
    if (!p) unplaced['街']++; ents.push(e); near.push(e);
  }
  // 村・集落: 面ごと。村を先に置く(大きい方が良い場所を取る)
  for (let i = 0; i < M.n; i++) for (let j = 0; j < M.n; j++) {
    const r = M.r0 + i, c = M.c0 + j, nv = M.get('村', r, c) | 0, nh = M.get('集落', r, c) | 0; if (!nv && !nh) continue;
    const R = rng(seed ^ 0x5bd1e995, r, c), wts = [], kinds = [];
    for (let k = 0; k < nv; k++) { kinds.push('村'); wts.push(3 * Math.exp(0.3 * gaussOf(R))); }
    for (let k = 0; k < nh; k++) { kinds.push('集落'); wts.push(Math.exp(0.3 * gaussOf(R))); }
    const tot = wts.reduce((a, b) => a + b, 0) || 1, people = +M.get('農村人口', r, c) || 0;
    kinds.forEach((kd, k) => { const p = pick(r, c, GAP[kd]); if (!p) { unplaced[kd]++; return; }
      const pop = Math.max(kd === '村' ? 80 : 10, Math.round(people * wts[k] / tot));
      const e = new Settlement({id: (kd === '村' ? 'v' : 'h') + r + '_' + c + '_' + k, kind: kd, stage: kd === '村' ? 1 : 0, stageName: kd, pop, X: p.X, Y: p.Y, src: '人口動態(face_dwell)'}); ents.push(e); near.push(e); });
  }
  for (const e of ents) if (e.kind === '街' && e.stage >= FLAT_STAGE) g.addFlat(e.X, e.Y, e.edge);
  return {ents, roads: [], unplaced};
}

// 前の版と同じ物差しで数える(face_settle.js の数え方と同じ: 水の上・30m で15度より急・場所の無い面)
export function countIssues(P, g) {
  const issues = [];
  for (const e of P.ents) { const s = g.sample(e.X, e.Y); if (s.water) issues.push({id: e.id, kind: e.kind, what: s.sea ? '海の上' : '水の上'}); else { const sl = g.slope(e.X, e.Y, 30); if (sl > STEEP) issues.push({id: e.id, kind: e.kind, what: '急斜面'}); } }
  const M = g.map, have = new Map(); for (const e of P.ents) if (e.kind !== '街') { const k = Math.floor(e.Y) + ',' + Math.floor(e.X); have.set(k, (have.get(k) || 0) + 1); }
  let facesNoPlace = 0; for (let i = 0; i < M.n; i++) for (let j = 0; j < M.n; j++) { const r = M.r0 + i, c = M.c0 + j, w = (M.get('村', r, c) | 0) + (M.get('集落', r, c) | 0); if (w > 0 && !have.get(r + ',' + c)) facesNoPlace++; }
  return {issues, facesNoPlace};
}
