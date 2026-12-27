// face_dwell.js — 人の住む所を割り出す(人口動態の役・試作 第1版 2026-12-23)。前の版 face_settle.js はそのまま残す(いつでも戻せる)。
// ユーザー 12-23: 「そもそも、人口動態シュミレーターとは人の住むところをどう割り出すかでしょ」「確か最初に軽い計算とガウスできめることと決めたはずだよ」「経済、気候、地形、それでほぼ決まるんだよ」。
// 決め方(軽い計算+ガウス。重い仕組みは足さない):
//  1. どの面に何人・村と集落が何個 = 地図データのまま(経済の「養える人の数」= 気候・地形・土から出た値。econ_base.py)。
//  2. 面の中のどこに住むか = 面の地形(face_ground.js のガウス起伏と川)を読んで、平らで・低くて・川に近い所ほど点を高くし、
//     点にガウスの揺らぎを掛けて、高い順に間隔を空けて選ぶ。同じ世界の種なら同じ場所になるので、場所は保存しない。
//  3. 1つずつの人数 = 面の農村人口を、村3・集落1の重みにガウスの揺らぎを掛けて分ける。
//  魔物などの危険は入れていない(未決)。街(市場町より上)は地図データの面の中で同じやり方で場所を選ぶ。道は交通網の仕事なので作らない。
import {Settlement, STAGES, FLAT_STAGE} from './face_settle.js';

// 12-28 から、場所を選ぶ決まりの本体は face_land.js(遠い絵・近づく画面・川の岸と同じ物)。ここは切り出し全体の一覧にして返すだけ。
export {STEEP, GAP, RIVER_NEAR, RIVER_GOOD, NOISE, liveScore} from './face_land.js';
import {FaceLand, STEEP} from './face_land.js';

export const landOf = (slice, g) => new FaceLand(g, slice['街'].map(t => ({id: t.id, X: t.x, Y: t.y, 人口: t['人口'], 段階: t['段階'], src: t})));
export function placeDwell(slice, g, land = landOf(slice, g)) {
  const M = g.map, ents = []; for (let i = 0; i < M.n; i++) for (let j = 0; j < M.n; j++) for (const e of land.face(M.r0 + i, M.c0 + j)) { const o = {id: e.id, kind: e.kind, stage: e.stage, stageName: e.kind === '街' ? STAGES[e.stage] : e.kind, pop: e.pop, X: e.X, Y: e.Y, src: '場所の決まり(face_land)'}; if (e.t) o.from = [e.t.src.x, e.t.src.y]; const s = new Settlement(o); s.domain = e.domain; ents.push(s); }
  ents.sort((a, b) => (b.kind === '街') - (a.kind === '街') || b.stage - a.stage);
  for (const e of ents) if (e.kind === '街' && e.stage >= FLAT_STAGE) g.addFlat(e.X, e.Y, e.edge);
  return {ents, roads: [], unplaced: {...land.unplaced}, land};
}

// 前の版と同じ物差しで数える(face_settle.js の数え方と同じ: 水の上・30m で15度より急・場所の無い面)
export function countIssues(P, g) {
  const issues = [];
  for (const e of P.ents) { const s = g.sample(e.X, e.Y); if (s.water) issues.push({id: e.id, kind: e.kind, what: s.sea ? '海の上' : '水の上'}); else { const sl = g.slope(e.X, e.Y, 30); if (sl > STEEP) issues.push({id: e.id, kind: e.kind, what: '急斜面'}); } }
  const M = g.map, have = new Map(); for (const e of P.ents) if (e.kind !== '街') { const k = Math.floor(e.Y) + ',' + Math.floor(e.X); have.set(k, (have.get(k) || 0) + 1); }
  let facesNoPlace = 0; for (let i = 0; i < M.n; i++) for (let j = 0; j < M.n; j++) { const r = M.r0 + i, c = M.c0 + j, w = (M.get('村', r, c) | 0) + (M.get('集落', r, c) | 0); if (w > 0 && !have.get(r + ',' + c)) facesNoPlace++; }
  return {issues, facesNoPlace};
}
