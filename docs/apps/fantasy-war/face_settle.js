// face_settle.js — 街・村・集落と道を28.6km面に載せる(項目 m-face28cls・本線③・設計書 2章・5-5・7-5)。第1版 2026-12-23。
// 本線(12-22 23:05 ユーザー「では本線を決めて…」・順番は進行役の案)の3番目。ユーザー 12-23 08:05「次の中心となる仕事を始めて」。
// 街・村は面とは別の実体。場所(世界の画素の錨と、縁・領分の2つの広がり)を値として持ち、面とは交わりを計算で出すだけ(設計書 2章の約束1〜3)。
// 置き場所は決めない: 街の場所=地図データ(townsim.py の towns.json)、村・集落の場所と道=街の形成の Range(town_classes.js。道は交通網ができるまでの代役 12-20)。
// ここは受け取った物を世界座標に写し、地面(face_ground.js)の上に載せ、食い違い(水の上・急斜面など)を数えるだけ。直さない。
import {Range} from './town_classes.js';

export const STAGES = ['集落', '村', '市場町', '都市', '大都市', '首都'];   // townsim.py STAGES(12-15 決定)
export const FARM_M2_PER_PERSON = 5000;   // 領分の畑の広さ=人口に比例(12-21 22:53 決定)。1人0.5ha は案(中世の畑と休耕地の目安)。数は街の形成が決める
export const FLAT_STAGE = 2;              // 市場町より上は町の中を整地する(12-15 22:33 決定)
// 縁(市街)の半径(m): Range の「街の広さの目安」と同じ式(town_classes.js reach)
export const edgeR = pop => 80 + 60 * Math.sqrt(Math.max(0, pop) / 100);
// 領分の半径(m): 縁の外に、人口×1人あたりの畑の広さの輪(設計書 7-5「畑は縁の外」)
export const domainR = pop => Math.sqrt(edgeR(pop) ** 2 + Math.max(0, pop) * FARM_M2_PER_PERSON / Math.PI);

// 実体: 街・村・集落。場所は値(錨 X,Y=世界の画素・縁と領分の半径 m)。人口は実体が1回だけ持つ
export class Settlement {
  constructor(o) { Object.assign(this, o); this.edge = edgeR(this.pop); this.domain = domainR(this.pop); }
  get anchorFace() { return [Math.floor(this.Y), Math.floor(this.X)]; }
}

// 面と円の交わり(導出。共有しない): 円が交わる面の一覧と、面の中にある円の面積の割合(16×16点で数える)
export function facesOf(g, X, Y, rM) {
  const [mx, mz] = g.mPerPx(Y), dX = rM / mx, dY = rM / mz, out = [];
  for (let r = Math.floor(Y - dY); r <= Math.floor(Y + dY); r++) for (let c = Math.floor(X - dX); c <= Math.floor(X + dX); c++) {
    let n = 0, all = 0; for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) { const px = X + ((b + 0.5) / 16 * 2 - 1) * dX, py = Y + ((a + 0.5) / 16 * 2 - 1) * dY; if (g.distM(X, Y, px, py) > rM) continue; all++; if (Math.floor(px) === c && Math.floor(py) === r) n++; }
    if (n) out.push({r, c, share: n / all});
  }
  return out;
}

// 載せる。slice=face_slice.py の出力。g=FaceGround。返す物: 実体・道・食い違い・抜け
export function placeOnFaces(slice, g) {
  const ents = [], roads = [], seen = new Set();
  for (const t of slice['街']) { ents.push(new Settlement({id: 't' + t.id, kind: '街', stage: t['段階'], stageName: STAGES[t['段階']], pop: t['人口'], X: t.x, Y: t.y, src: 'towns.json'})); seen.add(t.id); }
  // 村・集落と道: 範囲(街の形成の Range)があれば、その置き方のまま写す。範囲の原点=その街の位置(m の平面)
  for (const [tid, rr] of Object.entries(slice['範囲'] || {})) {
    const home = slice['街'].find(t => String(t.id) === tid); if (!home) continue;
    const r = Math.floor(home.y), c = Math.floor(home.x), M = g.map;
    const tv = u => ({id: u.id, dx: u.dx, dz: u.dz, stage: u['段階'], pop: Math.min(u['人口'], 60000), story: u['筋書き'], castle: u['城'], defense: u['守りの段'], garrison: u['守備兵'], wealth: u['富'], industry: u['産業'], danger: u['危険'], seed: u['種']});
    const R = new Range(null, {side: rr['辺m'], towns: rr['街'].map(tv), villages: M.get('村', r, c) | 0, hamlets: M.get('集落', r, c) | 0, villagePop: rr['村の人口'], hamletPop: rr['集落の人口'], fence: !!rr['柵'], danger: rr['危険']}, home['種'] >>> 0);
    const kids = R.construct(), [mx, mz] = g.mPerPx(home.y), toX = p => [home.x + p[0] / mx, home.y + p[1] / mz];
    for (const k of kids) { const isTown = k.constructor.name === 'Town'; if (isTown) continue;   // 街は towns.json の方を使う(同じ街を二重にしない)
      const [X, Y] = toX(k.m.pos); ents.push(new Settlement({id: (k.constructor.name === 'Village' ? 'v' : 'h') + tid + '_' + ents.length, kind: k.constructor.name === 'Village' ? '村' : '集落', stage: k.m.stage, stageName: STAGES[k.m.stage], pop: k.m.pop, X, Y, src: 'Range(' + tid + ')', home: 't' + tid})); }
    for (const rd of R.roads || []) roads.push({pts: rd.pts.map(toX), w: rd.w, kind: rd.kind, src: 'Range(' + tid + ')・代役'});
  }
  // 整地: 市場町より上の街は、縁の中を整地する(輪の大きさ=縁)
  for (const e of ents) if (e.kind === '街' && e.stage >= FLAT_STAGE) g.addFlat(e.X, e.Y, e.edge);
  // 食い違いを数える(直さない)
  const issues = [];
  for (const e of ents) { const s = g.sample(e.X, e.Y); if (s.water) issues.push({id: e.id, kind: e.kind, what: s.sea ? '海の上' : '水(川・湖)の上'}); else { const sl = g.slope(e.X, e.Y, 30); if (sl > 15) issues.push({id: e.id, kind: e.kind, what: '急斜面(' + sl.toFixed(0) + '度)'}); } }
  // 面ごとの要約: 錨のある面で数える(面を跨いでも二重にならない)。村・集落の場所が無い面=抜け
  const M = g.map, perFace = new Map(), key = (r, c) => r + ',' + c;
  for (const e of ents) { const [r, c] = e.anchorFace, k = key(r, c); if (!perFace.has(k)) perFace.set(k, {街: 0, 村: 0, 集落: 0, 人口: 0}); const p = perFace.get(k); p[e.kind]++; p['人口'] += e.pop; }
  let facesNoPlace = 0, villagesNoPlace = 0;
  for (let i = 0; i < M.n; i++) for (let j = 0; j < M.n; j++) { const r = M.r0 + i, c = M.c0 + j, want = (M.get('村', r, c) | 0) + (M.get('集落', r, c) | 0), got = perFace.get(key(r, c)); const have = got ? got['村'] + got['集落'] : 0; if (want > 0 && have === 0) { facesNoPlace++; villagesNoPlace += want; } }
  return {ents, roads, issues, perFace, gaps: {facesNoPlace, villagesNoPlace, faces: M.n * M.n}};
}
