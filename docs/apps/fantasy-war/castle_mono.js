// castle_mono.js — 城の派生(親の基準クラス「物」mono.js の派生)。持ち主: 城の側(c-castle)。仕様 parts_spec.html 0-16-3・0-16-4 の12(段 ④)。
// ここにあるのは「城壁の線」(CastleWallLine): 街の側が渡す線(点の並び)に沿って、文化の城壁の一間・端・塔・門を並べる。
// 線をどこに引くかは街の側(連絡帳 12-17 06:50)。城の側は渡された線を埋める。
//
// 置き場所 site = {kind:'line', pts:[[x,z],…], closed:true/false, gates:[[x,z],…], height:高さの目安(m・西の造りの段の数), inside:[x,z](閉じた線の内の点・無ければ重心), outer:1|-1(開いた線の外の向き)}
// 開いた線の外の向き: 線の向きを (dx,dz) とすると、outer=1 の外は (-dz,dx) の側(+x へ向かう線なら外は +z)。
// 制約 cons = {culture: 文化キー, …}。造り・塔・門は、似合う文化の重みとサイコロで選ぶ(どの文化にも塗れる西の造りもある)。
import {Mono, Registry, addParts, candidates, narrow, pick, dice, mixSeed} from './mono.js';
import {CULTURES as CCUL} from './castle_style.js';

const R2D = 180 / Math.PI;
// ---- 城壁の造り・塔・門の表(城の側が持つ。人が直せる) ----
// bay: 一間の部品の積み方 [[部品, 高さ]…](長さ4m)。'tiers' は西の石積み(4mの段を高さに合わせて重ね、上に文化の歯の歩廊と胸壁)
// end: 端の部品。towers:false の造りは塔を置かない(角は両側の一間を角で止める。外の面が線の上にあるので外の角は閉じ、内の角は重なる)
export const WALL_STYLES = [
  {id: 'ws_west', family: 'west', paint: true, bay: 'tiers', fam: 'west', also: ['fant', 'dark', 'wood']},
  {id: 'ws_ru', cultures: ['ru'], family: 'west', bay: [['ck_ru_wall', 0]], end: [['ck_ru_wall_end', 0]], weight: 3},
  {id: 'ws_af', cultures: ['af'], family: 'west', bay: [['ck_af_wall', 0]], end: [['ck_af_wall_end', 0]], weight: 3},
  {id: 'ws_me', cultures: ['me'], family: 'middle', bay: [['ck_me_wall', 0]], end: [['ck_me_wall_end', 0]], weight: 3},
  {id: 'ws_mea', cultures: ['mea'], family: 'middle', bay: [['ck_mea_wall', 0]], end: [['ck_mea_wall_end', 0]], weight: 3},
  {id: 'ws_in', cultures: ['in'], family: 'middle', bay: [['ck_in_wall', 0]], end: [['ck_in_wall_end', 0]], weight: 3},
  {id: 'ws_hm', cultures: ['tb', 'bt'], family: 'middle', bay: [['ck_hm_wall', 0]], end: [['ck_hm_wall_end', 0]], towers: false, weight: 3},
  {id: 'ws_cn', cultures: ['cn'], family: 'east', bay: [['ck_cn_wall', 0]], end: [['ck_cn_wall_end', 0]], towers: false, weight: 3},
  {id: 'ws_kr', cultures: ['kr'], family: 'east', bay: [['ck_kr_wall', 0]], end: [['ck_kr_wall_end', 0]], towers: false, weight: 3},
  {id: 'ws_id', cultures: ['id'], family: 'east', bay: [['ck_id_wall', 0]], end: [['ck_id_wall_end', 0]], towers: false, weight: 3},   // 12-28 インドネシア(王宮の赤煉瓦の塀。塔は置かない)
  {id: 'ws_jp', cultures: ['jp'], family: 'east', bay: [['ck_jp_ishi', 0], ['ck_jp_dobei', 6]], end: [['ck_jp_ishi_end', 0]], weight: 3},
];
// 塔: legacy=今の城の建物(種で形が変わる)/stack=部品の積み方。trim=城壁を塔の足もとの半分の幅の何割の所で止めるか(既定0.6。上ですぼまる塔は小さく・石垣の台を持つ櫓は1=台の縁)
export const WALL_TOWERS = [
  {id: 'wt_round', legacy: 'cb_tower_round', family: 'west', paint: true, fam: 'west', trim: 0.45, also: ['fant', 'dark', 'wood']},
  {id: 'wt_square', legacy: 'cb_tower_square', family: 'west', paint: true, fam: 'west', trim: 0.45, also: ['fant', 'dark', 'wood']},
  {id: 'wt_oct', legacy: 'cb_tower_oct', family: 'west', paint: true, fam: 'west', trim: 0.45, weight: 0.5, also: ['fant', 'dark', 'wood']},
  {id: 'wt_ru', cultures: ['ru'], family: 'west', stack: [['ck_ru_tower', 0], ['ck_ru_tier', 16], ['ck_ru_tent_low', 22]], weight: 3},
  {id: 'wt_af_dome', cultures: ['af'], family: 'west', stack: [['ck_af_tower_dome', 0]], weight: 3},
  {id: 'wt_af_sq', cultures: ['af'], family: 'west', stack: [['ck_af_tower_sq', 0]], weight: 1.5},
  {id: 'wt_me', cultures: ['me'], family: 'middle', stack: [['ck_me_tower', 0]], weight: 3},
  {id: 'wt_mea', cultures: ['mea'], family: 'middle', stack: [['ck_mea_tower', 0]], weight: 3},
  {id: 'wt_mea_sq', cultures: ['mea'], family: 'middle', stack: [['ck_mea_tower_sq', 0]], weight: 1.5},
  {id: 'wt_in', cultures: ['in'], family: 'middle', stack: [['ck_in_burj', 0]], weight: 3},
  {id: 'wt_cn', cultures: ['cn', 'kr'], family: 'east', stack: [['ck_cn_mamian', 0]], weight: 3},
  {id: 'wt_jp', cultures: ['jp'], family: 'east', legacy: 'cb_jp_yagura', trim: 1, weight: 3},
];
// inWall: 壁を切らずに、壁に付ける門(戸口の張り出しなど)
export const WALL_GATES = [
  {id: 'wg_west', legacy: 'cb_gatehouse', family: 'west', paint: true, fam: 'west', also: ['fant', 'dark', 'wood']},
  {id: 'wg_ru', cultures: ['ru'], family: 'west', stack: [['ck_ru_tower_gate', 0], ['ck_ru_tier', 16], ['ck_ru_tent_low', 22]], weight: 3},
  {id: 'wg_af', cultures: ['af'], family: 'west', stack: [['ck_af_gate', 0]], weight: 3},
  {id: 'wg_me', cultures: ['me'], family: 'middle', stack: [['ck_me_gate', 0]], weight: 3},
  {id: 'wg_mea', cultures: ['mea'], family: 'middle', stack: [['ck_mea_gate', 0]], weight: 3},
  {id: 'wg_in', cultures: ['in'], family: 'middle', stack: [['ck_in_pol', 0]], weight: 3},
  {id: 'wg_cn', cultures: ['cn'], family: 'east', stack: [['ck_cn_gate_base', 0], ['ck_cn_pav_lower', 12, -5.5], ['ck_cn_pav_skirt', 17.6, -5.5], ['ck_cn_pav_upper', 17.6, -5.5], ['ck_cn_pav_roof', 22.4, -5.5]], weight: 3},
  {id: 'wg_kr', cultures: ['kr'], family: 'east', stack: [['ck_kr_gate_base', 0], ['ck_kr_pav', 6, -2.5], ['ck_kr_pav_roof', 10.65, -2.5]], weight: 3},
  {id: 'wg_id', cultures: ['id'], family: 'east', stack: [['ck_id_bentar', 0, -0.45]], weight: 3},   // 割れ門
  {id: 'wg_id2', cultures: ['id'], family: 'east', stack: [['ck_id_paduraksa', 0, -2]], weight: 1.5},   // 屋根門
  {id: 'wg_jp', cultures: ['jp'], family: 'east', stack: [['ck_jp_koraimon', 0]], weight: 3},
  {id: 'wg_hm', cultures: ['tb', 'bt'], family: 'middle', stack: [['ck_hm_porch', 0, 1.8]], inWall: true, weight: 3},   // 壁を切らず、壁の外の面に戸口の張り出しを付ける
];


// ---- 城の建物44種の種類(12-20)。どの席の候補になるか ----
// keep=天守(郭の主の建物)・tower=塔・gate=門・wall=城壁の区間(橋を含む)・inner=郭の中の建物・whole=城全体(それだけで1つの城)
export const CASTLE_KIND = {
  keep: ['cb_keep', 'cb_jp_tenshu', 'cb_af_castle', 'cb_cn_keep', 'cb_kr_keep', 'cb_me_keep', 'cb_mea_keep', 'cb_in_keep', 'cb_hm_keep', 'cb_id_keep'],
  tower: ['cb_tower_round', 'cb_tower_square', 'cb_tower_oct', 'cb_corner', 'cb_tower_d', 'cb_jp_yagura'],
  gate: ['cb_gatehouse', 'cb_barbican', 'cb_cn_gate', 'cb_kr_gate', 'cb_me_gate', 'cb_mea_gate', 'cb_in_pol', 'cb_ru_tower', 'cb_id_gate'],
  wall: ['cb_wall_run', 'cb_wall_slope', 'cb_cn_wall', 'cb_ru_wall', 'cb_hm_wall', 'cb_bridge', 'cb_id_wall'],
  inner: ['cb_hall', 'cb_chapel', 'cb_kitchen', 'cb_stable', 'cb_barracks', 'cb_smithy', 'cb_siege_yard', 'cb_wing', 'cb_gallery', 'cb_cn_side', 'cb_kr_side', 'cb_me_court', 'cb_me_qubba', 'cb_mea_store', 'cb_in_baradari', 'cb_hm_lhakhang', 'cb_id_meru', 'cb_id_bale'],
  whole: ['cb_castle', 'cb_castle2', 'cb_moat_castle', 'cb_motte', 'cb_jp_castle', 'cb_ru_kremlin', 'cb_me_alcazaba', 'cb_in_fort', 'cb_mea_fort', 'cb_hm_dzong', 'cb_hm_potala', 'cb_af_ghebbi'],
};
// 似合う文化と族: 名前の頭で決める(頭の無い cb_* は西の石の城で、どの文化にも塗れる。異世界も西を塗って使う)
const FIT_BY_HEAD = {jp: {cultures: ['jp'], family: 'east'}, id: {cultures: ['id'], family: 'east'}, cn: {cultures: ['cn'], family: 'east'}, kr: {cultures: ['kr'], family: 'east'}, ru: {cultures: ['ru'], family: 'west'},
  me: {cultures: ['me'], family: 'middle'}, mea: {cultures: ['mea'], family: 'middle'}, in: {cultures: ['in'], family: 'middle'}, hm: {cultures: ['tb', 'bt'], family: 'middle'}, af: {cultures: ['af'], family: 'west'}};
export function castleFit(id) { const h = id.split('_')[1]; return FIT_BY_HEAD[h] ? {...FIT_BY_HEAD[h], weight: 3} : {family: 'west', paint: true, fam: 'west', also: ['fant', 'dark', 'wood']}; }
// 城の台帳: 部品(mono_registry.json)+合わない組+造り・塔・門。legacy = mono_legacy.js の registerLegacy の結果(id → 派生クラス)
export function castleRegistry(registryJson, tags, legacy, families) {
  const R = addParts(new Registry(), registryJson, tags), F = families || registryJson.families || {};
  const cult = e => e.cultures || (e.fam ? [...(F[e.fam] || []), ...(e.also || [])] : null);   // also: 族の外でも似合う文化(異世界は西の石の城を塗って使う)
  for (const e of WALL_STYLES) R.add({kind: 'style', role: 'wall_style', ...e, cultures: cult(e)});
  for (const [list, role] of [[WALL_TOWERS, 'wall_tower'], [WALL_GATES, 'wall_gate']]) for (const e of list) {
    const c = {role, ...e, cultures: cult(e)};
    if (e.legacy) { if (!legacy[e.legacy]) continue; c.kind = 'mono'; c.cls = legacy[e.legacy]; } else c.kind = 'stack';
    R.add(c);
  }
  // 城の建物44種を種類の席(天守・塔・門・城壁・郭の中・城全体)の候補として足す(12-20)
  for (const kind in CASTLE_KIND) for (const id of CASTLE_KIND[kind]) { if (!legacy[id]) continue; const f = castleFit(id);
    R.add({kind: 'mono', cls: legacy[id], id, role: 'castle_' + kind, ...f, cultures: cult(f)}); }
  R._fam = F;
  return R;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = a => Math.hypot(a[0], a[1]);
// 部品の並び(組み合わせ表の parts)の足もとの半分の幅(線に沿う向き・外の向き)。台帳の外形を箱として足す(地面から3mより下の物だけ)
function footOf(parts, reg) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const q of parts) { if (q.at[1] > 3) continue; const e = reg.get(Array.isArray(q.p) ? q.p[0] : q.p); if (!e || !e.w) continue;
    const a = (q.ry || 0) / R2D, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hw = (e.w[1] * c + e.d[1] * s) / 2, hd = (e.w[1] * s + e.d[1] * c) / 2;
    x0 = Math.min(x0, q.at[0] - hw); x1 = Math.max(x1, q.at[0] + hw); z0 = Math.min(z0, q.at[2] - hd); z1 = Math.max(z1, q.at[2] + hd); }
  return x0 > x1 ? {hx: 3, hz: 3} : {hx: Math.max(-x0, x1), hz: Math.max(-z0, z1)};
}

export class CastleWallLine extends Mono {
  static type = 'castle_wall_line';
  static declare() { return {role: 'castle_wall_line', site: 'line'}; }
  static get seats() { return []; }   // 並べ方を自分で書く(fill)。選ぶのは choose(造り・塔・門・胸壁)で、親と同じ制約・重み・サイコロ・緩め方
  fill() {
    const S = this.site, reg = this.registry(), pts = S.pts || [], closed = !!S.closed && pts.length > 2;
    const culture = this.cons.culture || 'eu', fam = Object.keys(reg._fam || {}).find(f => reg._fam[f].includes(culture));
    const cons = {...this.cons, culture, family: this.cons.family || fam || 'west', familyDefault: 'west'};
    const members = {bay: [], top: [], end: [], tower: [], gate: []}, kids = [];
    const style = this.choose('style', {role: 'wall_style'}, 0, cons);
    if (!style || pts.length < 2) { this.fail = {fail: true, seat: 'style', why: '城壁の造りが選べない'}; this.members = members; return {fail: this.fail, kids: []}; }
    const sc = {...cons, family: style.family};
    // 西の石積み: 段の数と歯の形(文化の歯。台帳の胸壁の中から文化の印で選ぶ)
    let tiers = 0, par = null, H = 0;
    if (style.bay === 'tiers') {
      tiers = Math.max(1, Math.min(4, Math.round((S.height || 8) / 4)));
      const m = (CCUL[culture] && CCUL[culture].merlon) || 'square', want = m === 'none' ? 'plain' : m;
      par = reg.get('ck_w_par_' + want) ? 'ck_w_par_' + want : (this.choose('top', {role: 'wall:parapet'}, 0, sc) || {}).id;
      H = tiers * 4;
    } else H = Math.max(...style.bay.map(([p, y]) => y + ((reg.get(p) || {h: [0, 0]}).h[1])));
    // 塔と門(1本の城壁はみな同じ塔・同じ門にそろえる=そろえる組)
    const towerC = style.towers === false ? null : this.choose('tower', {role: 'wall_tower'}, 0, sc);
    const gateC = (S.gates || []).length ? this.choose('gate', {role: 'wall_gate'}, 0, sc) : null;
    const build = (c, i, slot) => {           // 塔や門を1つ作る: 組み合わせ表の parts(自分の座標)と、物なら子
      if (!c) return null;
      if (c.kind === 'mono') { const ch = new c.cls(this, {culture, cons: sc}, (this.seed ^ (i * 2654435761)) >>> 0); const r = ch.recipe(); return {c, child: ch, parts: r.parts}; }
      return {c, parts: c.stack.map(([p, y, z]) => ({p, at: [0, y, z || 0]}))};
    };
    const proto = {tower: build(towerC, 0), gate: build(gateC, 0)};
    const foot = k => proto[k] ? footOf(proto[k].parts, reg) : {hx: 0, hz: 0};
    const tTrim = towerC && towerC.trim != null ? towerC.trim : 0.6, tw = foot('tower'), gw = foot('gate'), bayD = style.bay === 'tiers' ? 2 : Math.max(...style.bay.map(([p]) => (reg.get(p) || {d: [2, 2]}).d[1]));
    // 外の向き
    const segs = []; for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) segs.push([pts[i], pts[(i + 1) % pts.length]]);
    const inside = S.inside || [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
    let ti = 0;
    const putTower = (P, ry) => { const b = ti === 0 ? proto.tower : build(towerC, 0); ti++;   // 1本の城壁の塔はみな同じ形(そろえる組。足もとの幅も同じなので、壁を止める所が合う)
      const e = {id: towerC.id, kind: towerC.kind, at: [P[0], 0, P[1]], ry}; if (b.child) { e.mono = b.child; b.child.m.at = e.at; b.child.m.ry = ry; kids.push(b.child); } else e.leaves = b.parts; members.tower.push(e); };
    // 頂点の塔: 閉じた線は全部の頂点、開いた線は15度より曲がる頂点
    const towerAt = new Set();
    if (towerC) pts.forEach((p, i) => { if (!closed && (i === 0 || i === pts.length - 1)) return; const a = sub(p, pts[(i - 1 + pts.length) % pts.length]), b = sub(pts[(i + 1) % pts.length], p);
      const ang = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / (len(a) * len(b) || 1)))); if (closed || ang > 15 / R2D) towerAt.add(i); });
    segs.forEach(([A, B], si) => {
      const v = sub(B, A), L = len(v); if (L < 0.5) return; let d = [v[0] / L, v[1] / L];
      let flip = false; if (closed) { const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], n = [-d[1], d[0]]; flip = (n[0] * (mid[0] - inside[0]) + n[1] * (mid[1] - inside[1])) < 0; } else flip = (S.outer || 1) < 0;
      const ry = Math.atan2(-d[1], d[0]) * R2D + (flip ? 180 : 0);
      const i0 = si, i1 = (si + 1) % pts.length;
      // 線の上で、塔と門が使う所(壁を置かない区間)
      const busy = [];
      if (towerAt.has(i0)) busy.push([-1e9, tw.hx * tTrim]);
      if (towerAt.has(i1)) busy.push([L - tw.hx * tTrim, 1e9]);
      const gateTs = (S.gates || []).map(g => { const w = sub(g, A); return [w[0] * d[0] + w[1] * d[1], Math.abs(w[0] * -d[1] + w[1] * d[0])]; }).filter(([t, o]) => t >= 0 && t <= L && o <= 3).map(([t]) => t);
      if (towerC && L > 56) { const k = Math.floor(L / 40); for (let j = 1; j <= k; j++) { const t = L * j / (k + 1); if (gateC && gateTs.some(g => Math.abs(g - t) < gw.hx + tw.hx + 4)) continue; busy.push([t - tw.hx * tTrim, t + tw.hx * tTrim]); putTower([A[0] + d[0] * t, A[1] + d[1] * t], ry); } }
      for (const g of (S.gates || [])) { const w = sub(g, A), t = w[0] * d[0] + w[1] * d[1], off = Math.abs(w[0] * -d[1] + w[1] * d[0]);
        if (t < 0 || t > L || off > 3 || !gateC) continue; if (!gateC.inWall) busy.push([t - gw.hx * 0.8, t + gw.hx * 0.8]);
        const b = members.gate.length ? build(gateC, 0) : proto.gate, e = {id: gateC.id, kind: gateC.kind, at: [A[0] + d[0] * t, 0, A[1] + d[1] * t], ry};
        if (b.child) { e.mono = b.child; b.child.m.at = e.at; b.child.m.ry = ry; kids.push(b.child); } else e.leaves = b.parts; members.gate.push(e); }
      busy.sort((a, b) => a[0] - b[0]);
      // 壁を置く区間 = [0,L] から使う所を除いた残り
      const free = []; let s = 0; for (const [a, b] of busy) { if (a > s) free.push([s, Math.min(a, L)]); s = Math.max(s, b); } if (s < L) free.push([s, L]);
      // 塔の無い角: 文化の城壁は外の面が線の上にあるので、角で止めれば外の角は閉じる(内の角は重なる)。真ん中に線がある造りだけ cornerExt だけ延ばす
      const corner = i => closed || (i > 0 && i < pts.length - 1);
      if (!towerC && free.length) { if (corner(i0) && free[0][0] <= 1e-6) free[0][0] = -(style.cornerExt || 0); if (corner(i1) && free[free.length - 1][1] >= L - 1e-6) free[free.length - 1][1] = L + (style.cornerExt || 0); }
      for (const [a, b] of free) {
        const l = b - a; if (l < 0.3) continue;
        const n = Math.max(1, Math.ceil(l / 4)), step = n > 1 ? (l - 4) / (n - 1) : 0;
        for (let j = 0; j < n; j++) {
          const t = n > 1 ? a + 2 + step * j : (a + b) / 2, P = [A[0] + d[0] * t, A[1] + d[1] * t];
          if (style.bay === 'tiers') { for (let k = 0; k < tiers; k++) members.bay.push({id: 'ck_w_seg', kind: 'part', at: [P[0], 4 * k, P[1]], ry, seg: si}); if (par) members.top.push({id: par, kind: 'part', at: [P[0], 4 * tiers, P[1]], ry, seg: si}); }
          else for (const [p, y, z] of style.bay) members.bay.push({id: p, kind: 'part', at: [P[0], y, P[1]], ry, seg: si});
        }
        // 端: 塔にも門にも接しない切れ目(開いた線の両端)だけ
        const ends = []; if (a <= 1e-6 && a >= -1e-6 && !towerAt.has(i0) && !closed && si === 0) ends.push(a); if (b >= L - 1e-6 && b <= L + 1e-6 && !towerAt.has(i1) && !closed && si === segs.length - 1) ends.push(b);
        for (const t of ends) { const P = [A[0] + d[0] * t, A[1] + d[1] * t];
          if (style.bay === 'tiers') { for (let k = 0; k < tiers; k++) members.end.push({id: 'ck_w_end', kind: 'part', at: [P[0], 4 * k, P[1]], ry, seg: si}); if (reg.get('ck_w_end_top')) members.end.push({id: 'ck_w_end_top', kind: 'part', at: [P[0], 4 * tiers, P[1]], ry, seg: si}); }
          else for (const [p, y] of style.end) members.end.push({id: p, kind: 'part', at: [P[0], y, P[1]], ry, seg: si}); }
      }
    });
    // 頂点の塔(向きは出ていく辺の外向き)
    for (const i of [...towerAt].sort((a, b) => a - b)) { const p = pts[i], q = pts[(i + 1) % pts.length], v = sub(q, p), L = len(v) || 1, d = [v[0] / L, v[1] / L];
      let flip = false; if (closed) { const n = [-d[1], d[0]]; flip = (n[0] * (p[0] - inside[0]) + n[1] * (p[1] - inside[1])) < 0; } else flip = (S.outer || 1) < 0;
      putTower(p, Math.atan2(-d[1], d[0]) * R2D + (flip ? 180 : 0)); }
    this.style = style; this.height = H; this.fail = null; this.members = members; this._k = kids;
    return {fail: null, kids};
  }
  // 検査のための分け方: 城壁そのもの(一間・歩廊・端)と、塔や門の1つずつ(自分の座標)。塔や門は今の城の建物や部品で、それぞれの検査がある
  pieces() {
    if (!this.members) this.fill();
    const segs = {};                       // 城壁は辺ごと(角では塔が間に入るので、辺どうしは別に見る)
    for (const k of ['bay', 'top', 'end']) for (const e of this.members[k]) (segs[e.seg] ||= []).push({p: e.id, at: e.at, ...(e.ry ? {ry: e.ry} : {})});
    const out = Object.keys(segs).map(k => ({kind: 'wall', id: '辺' + k, parts: segs[k]}));
    for (const k of ['tower', 'gate']) for (const e of this.members[k]) out.push({kind: k, id: e.id, parts: e.mono ? e.mono.recipe().parts : e.leaves, mats: e.mono ? e.mono.recipe().mats : {}});
    return out;
  }
  // 塔や門の部品の並び(stack)は、置いた位置と向きに直して書き出す
  parts(at = [0, 0, 0], ry = 0) {
    if (!this.members) this.fill();
    const out = super.parts(at, ry).filter(q => !/^w[tg]_/.test(q.p));
    const rad = ry / R2D, cs = Math.cos(rad), sn = Math.sin(rad), T = p => [at[0] + p[0] * cs + p[2] * sn, at[1] + p[1], at[2] - p[0] * sn + p[2] * cs];
    for (const k of ['tower', 'gate']) for (const e of this.members[k]) if (e.leaves) {
      const a = e.ry / R2D, c = Math.cos(a), s = Math.sin(a);
      for (const q of e.leaves) { const x = q.at[0], z = q.at[2], p = T([e.at[0] + x * c + z * s, q.at[1], e.at[2] - x * s + z * c]), r = ry + e.ry;
        out.push({p: q.p, at: p.map(v => Math.round(v * 1000) / 1000), ...(r ? {ry: Math.round(r * 1000) / 1000} : {})}); }
    }
    return out;
  }
}

// ==================== 城の囲い(12-20・段 ④ の続き) ====================
// 閉じた線(郭の縁)を街の側から受け取り、席を順に埋める: ① 城壁(城壁の線の子)→ ② 天守(1つ・無くてよい)→ ③ 郭の中の建物(広さで0〜4)。
// 置き場所 site = {kind:'ward', pts:[[x,z],…](閉じた線), gates:[[x,z],…], height, keep:[x,z](天守を置きたい所・無ければ門から一番奥)}
// 天守と郭の中の建物は、城の建物44種のうち種類が keep・inner の物(castleRegistry が席の候補として足す)。今の組み方の建物を子として組み、足もとの四角で置ける所を探す。
// 置けない時は同じ席の次の候補(組めない→次)。似合う文化に候補が無い時は、族の外へは緩めない(中国の城に日本の天守、日本の城に西の礼拝堂を置かない)。
export const WARD = {edge: 6, gap: 2.5, gateDepth: 16, gateHalf: 6, perArea: 1800, maxInner: 4};   // edge=線から建物までの空き(城壁と歩廊の分)・gap=建物どうしの空き・門の通り道の深さと半分の幅・広さ何㎡で建物1つ
const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];
function inPoly(P, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > P[1]) !== (b[1] > P[1]) && P[0] < (b[0] - a[0]) * (P[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function segDist(P, A, B) { const v = sub(B, A), w = sub(P, A), L2 = v[0] * v[0] + v[1] * v[1] || 1, t = Math.max(0, Math.min(1, (w[0] * v[0] + w[1] * v[1]) / L2)); return Math.hypot(w[0] - v[0] * t, w[1] - v[1] * t); }
// 向きつきの四角(中心 c・半分の幅 hx・hz・向き ry 度)の4つの角
function corners(r) { const a = r.ry / R2D, cs = Math.cos(a), sn = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const x = i * r.hx, z = j * r.hz; return [r.c[0] + x * cs + z * sn, r.c[1] - x * sn + z * cs]; }); }
// 2つの向きつきの四角が、すき間 g より近いか(分ける軸の試し)
function rectHit(A, B, g = 0) { const CA = corners(A), CB = corners(B);
  for (const C of [CA, CB]) for (let i = 0; i < 4; i++) { const e = sub(C[(i + 1) % 4], C[i]), L = len(e) || 1, n = [-e[1] / L, e[0] / L];
    const pa = CA.map(p => p[0] * n[0] + p[1] * n[1]), pb = CB.map(p => p[0] * n[0] + p[1] * n[1]);
    if (Math.max(...pa) + g <= Math.min(...pb) || Math.max(...pb) + g <= Math.min(...pa)) return false; }
  return true; }
export class CastleWard extends Mono {
  static type = 'castle_ward';
  static declare() { return {role: 'castle_ward', site: 'ward'}; }
  static get seats() { return [{name: '城壁', role: 'castle_wall_line'}, {name: '天守', role: 'castle_keep', optional: true, relax: 1}, {name: '郭の中', role: 'castle_inner', optional: true, relax: 1}]; }
  fill() {
    const S = this.site, reg = this.registry(), pts = S.pts || [], culture = this.cons.culture || 'eu', F = reg._fam || {};
    const fam0 = Object.keys(F).find(f => F[f].includes(culture)) || 'west', fam = fam0 === 'fantasy' ? 'west' : fam0;   // 異世界の文化は西の石の城を塗って使う(城の建物に異世界の族は無い)
    const cons = {...this.cons, culture, family: this.cons.family || fam, familyDefault: 'west'};
    const members = {wall: [], keep: [], inner: []}, kids = [];
    if (pts.length < 3) { this.fail = {fail: true, seat: '城壁', why: '閉じた線が要る'}; this.members = members; return {fail: this.fail, kids}; }
    // ① 城壁: 城壁の線の子に、同じ線と門を渡す
    const W = new CastleWallLine(this, {site: {kind: 'line', pts, closed: true, gates: S.gates || [], height: S.height || 10, inside: S.inside}, cons: {culture}}, mixSeed(this.seed, '城壁', 0));
    const wf = W.fill(); if (wf.fail) { this.fail = wf.fail; this.members = members; return {fail: this.fail, kids}; }
    W.kids = wf.kids; members.wall.push({id: 'castle_wall_line', kind: 'mono', at: [0, 0, 0], ry: 0, mono: W}); kids.push(W);
    // ふさがった所: 城壁の塔と門の足もと、門から郭の中へ入る通り道
    const used = [];
    for (const k of ['tower', 'gate']) for (const e of W.members[k]) { const f = footOf(e.mono ? e.mono.recipe().parts : e.leaves, reg); used.push({c: [e.at[0], e.at[2]], hx: f.hx, hz: f.hz, ry: e.ry || 0, what: k}); }
    const C = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length], inside = S.inside || C;
    for (const g of (S.gates || [])) { const d = sub(inside, g), L = len(d) || 1, u = [d[0] / L, d[1] / L], c = [g[0] + u[0] * WARD.gateDepth / 2, g[1] + u[1] * WARD.gateDepth / 2];
      used.push({c, hx: WARD.gateHalf, hz: WARD.gateDepth / 2, ry: Math.atan2(u[0], u[1]) * R2D, what: 'way'}); }
    const fits = r => { const K = corners(r); if (K.some(p => !inPoly(p, pts))) return false;
      for (const p of K) for (let i = 0; i < pts.length; i++) if (segDist(p, pts[i], pts[(i + 1) % pts.length]) < WARD.edge) return false;
      if (pts.some(p => inPoly(p, K))) return false; return !used.some(u => rectHit(r, u, WARD.gap)); };
    // 席の候補を順に試す(同じ席の次の候補は、同じ種の次の目)
    const tryKind = (name, i, role, relax, place, extra = {}) => {
      const sc = narrow(cons, extra), {list} = candidates(reg, {name, role, relax}, sc), roll = dice(mixSeed(this.seed, name, i)), skip = new Set();
      for (let n = 0; n < list.length; n++) { const c = pick(list, sc, roll, skip); if (!c) break; skip.add(c.id);
        for (let t = 0; t < 3; t++) {          // 同じ建物を種を変えて3回まで(種で大きさが変わる建物は、小さい形なら入ることがある)
          const ch = new c.cls(this, {culture, cons: {...sc, family: c.family}}, mixSeed(this.seed, name + ':' + c.id, i * 7 + t)), parts = ch.recipe().parts, f = footOf(parts, reg);
          const r = place(f); if (!r) continue;
          const e = {id: c.id, kind: 'mono', at: [r.c[0], 0, r.c[1]], ry: r.ry, mono: ch}; ch.m.at = e.at; ch.m.ry = r.ry; used.push({...r, what: name}); kids.push(ch); return e; } }
      return null; };
    // ② 天守: 門の側から一番奥(keep があればそこ)。表(+Z)は門の方を向く
    const gm = (S.gates || []).length ? [S.gates.reduce((s, p) => s + p[0], 0) / S.gates.length, S.gates.reduce((s, p) => s + p[1], 0) / S.gates.length] : [C[0], C[1] + 1];
    const R = Math.max(...pts.map(p => len(sub(p, C)))), back = (() => { const d = sub(C, gm), L = len(d) || 1; return [d[0] / L, d[1] / L]; })();
    // 向きは郭の一番長い辺にそろえ(90度ずつ回した4つのうち)、表が門に一番近く向く物(斜めに建てない。本物の天守は城壁の線にそろう)
    const LE = pts.map((p, i) => sub(pts[(i + 1) % pts.length], p)).sort((a, b) => len(b) - len(a))[0], a0 = Math.atan2(LE[0], LE[1]) * R2D, want = Math.atan2(-back[0], -back[1]) * R2D;
    const keepRy = [0, 90, 180, 270].map(k => a0 + k).sort((x, y) => Math.abs(((x - want) % 360 + 540) % 360 - 180) - Math.abs(((y - want) % 360 + 540) % 360 - 180))[0];
    const keepE = tryKind('天守', 0, 'castle_keep', 1, f => { const ry = Math.round(keepRy * 1000) / 1000;
      // 探す順: 中心から門と反対の向きの線の上を奥から → 無ければ郭の中の格子の点を門から遠い順(へこんだ郭でも奥の広い所を探す)
      let tries = S.keep ? [S.keep] : [...Array(Math.ceil(R)).keys()].map(k => [C[0] + back[0] * (R - k * 1.5), C[1] + back[1] * (R - k * 1.5)]);
      if (!S.keep) { const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), G = [];
        for (let x = Math.min(...xs); x <= Math.max(...xs); x += 3) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 3) if (inPoly([x, z], pts)) G.push([x, z]);
        G.sort((a, b) => len(sub(b, gm)) - len(sub(a, gm)) || a[0] - b[0] || a[1] - b[1]); tries = tries.concat(G); }
      for (const c of tries) { const r = {c, hx: f.hx, hz: f.hz, ry}; if (fits(r)) return r; } return null; });
    if (keepE) members.keep.push(keepE);
    // ③ 郭の中: 広さで数を決め、辺の内側に沿って置く(長い辺から。表は郭の中を向く)。隣どうし同じ建物にしない
    let area = 0; for (let i = 0; i < pts.length; i++) area += cross2(pts[i], pts[(i + 1) % pts.length]); area = Math.abs(area) / 2;
    const nIn = Math.max(0, Math.min(WARD.maxInner, Math.round(area / WARD.perArea) - (keepE ? 1 : 0)));
    const edges = pts.map((p, i) => [p, pts[(i + 1) % pts.length]]).map(([A, B]) => { const v = sub(B, A), L = len(v), d = [v[0] / L, v[1] / L]; let n = [-d[1], d[0]];
      const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; if (n[0] * (inside[0] - mid[0]) + n[1] * (inside[1] - mid[1]) < 0) n = [-n[0], -n[1]]; return {A, d, n, L}; }).sort((a, b) => b.L - a.L);
    const r0 = dice(mixSeed(this.seed, '郭の中:並べ', 0))(); let prev = null;
    for (let i = 0; i < nIn; i++) {
      const e = tryKind('郭の中', i, 'castle_inner', 1, f => {
        for (let k = 0; k < edges.length; k++) { const E = edges[(k + i) % edges.length], step = 3, n = Math.max(1, Math.floor(E.L / step)), off = Math.floor(r0 * n);
          for (let j = 0; j < n; j++) { const t = ((j + off) % n) * step + step / 2, c = [E.A[0] + E.d[0] * t + E.n[0] * (WARD.edge + 1 + f.hz), E.A[1] + E.d[1] * t + E.n[1] * (WARD.edge + 1 + f.hz)];
            const r = {c, hx: f.hx, hz: f.hz, ry: Math.atan2(E.n[0], E.n[1]) * R2D}; if (fits(r)) return r; } }
        return null; }, prev ? {near: {castle_inner: prev}} : {});
      if (!e) break; members.inner.push(e); prev = e.id;
    }
    this.used = used; this.fail = null; this.members = members; this._k = kids;
    return {fail: null, kids};
  }
  // 検査のための分け方: 城壁の分け方(城壁の線の pieces)と、天守・郭の中の建物の1つずつ(自分の座標)
  pieces() { if (!this.members) this.fill(); const out = this.members.wall[0].mono.pieces();
    for (const k of ['keep', 'inner']) for (const e of this.members[k]) { const r = e.mono.recipe(); out.push({kind: k, id: e.id, parts: r.parts, mats: r.mats || {}}); }
    return out; }
}
