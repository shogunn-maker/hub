// face28_perf.js — 28.6km面の iPhone 実機計測の道具（m-face28、2026-12-21）
// 新しいページは作らない。既存の面の表示（town_view.js を使う画面）から1行呼ぶだけ。
// 持ち分のファイルは書き換えない。組み込みは表示の持ち分への依頼。
//
// 使い方（表示の側）:
//   import {attachFacePerf} from './face28_perf.js';
//   const perf = attachFacePerf({renderer, scene, group: () => G,
//     viewpoints: {overview: () => setCam(...), levee: () => setCam(...), town: () => setCam(...)}});
//   // 描画ループの中で毎フレーム: perf.frame();
// 出す物: fps（直近60フレームの平均と最小）、段ごとの三角形数
//   （terrainFar=110m遠景 / terrainNear=2m近景 / boards=家の絵 / その他）、
//   生成時間（group.userData.tTerrain と stat.ms があれば）、視点ボタン3つ。
//
// 注意（2026-12-21 統合の側）: これで測れるのは今の表示の値である。今の表示は
// 2m網が320m以内、その向こうはすぐ110m網で、設計書の段（近景2mは160m以内、
// 4m〜64mの中間の段）はまだ表示に無い。実測値は「今の作りの値」として記録し、
// 設計書の段分けの値とは混ぜないこと。段を入れた後に測り直す。

const TIERS = [
  ['terrainFar', '遠景110m'],
  ['terrainNear', '近景2m'],
  ['boards', '家の絵'],
];

function triOf(geo) {
  if (!geo) return 0;
  const n = geo.index ? geo.index.count : (geo.attributes.position ? geo.attributes.position.count : 0);
  return Math.floor(n / 3);
}

// 段ごとの三角形数を数える（名前で分ける。名前の無い物は「その他」）
export function countTiers(root) {
  const out = {total: 0};
  for (const [, label] of TIERS) out[label] = 0;
  out['その他'] = 0;
  if (!root) return out;
  root.traverse(o => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    let t = triOf(o.geometry);
    if (o.isInstancedMesh) t *= o.count;
    let label = 'その他', p = o;
    while (p) { const hit = TIERS.find(([name]) => p.name === name); if (hit) { label = hit[1]; break; } p = p.parent; }
    out[label] += t; out.total += t;
  });
  return out;
}

export function attachFacePerf(o) {
  const doc = o.document || document;
  const el = doc.createElement('div');
  el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999;background:rgba(20,20,20,.78);color:#fff;'
    + 'font:12px/1.5 monospace;padding:8px 10px;border-radius:8px;white-space:pre;pointer-events:auto';
  const btns = doc.createElement('div');
  const names = [['overview', '俯瞰'], ['levee', '堤防'], ['town', '街の縁']];
  for (const [key, label] of names) {
    if (!o.viewpoints || !o.viewpoints[key]) continue;
    const b = doc.createElement('button');
    b.textContent = label; b.style.cssText = 'margin:0 4px 6px 0;font:12px monospace';
    b.onclick = () => { o.viewpoints[key](); mark = key; frames.length = 0; };
    btns.appendChild(b);
  }
  el.appendChild(btns);
  const body = doc.createElement('div'); el.appendChild(body);
  doc.body.appendChild(el);

  let mark = 'overview', last = performance.now(), frames = [], shown = 0;
  function frame() {
    const now = performance.now(), dt = now - last; last = now;
    if (dt > 0 && dt < 1000) { frames.push(dt); if (frames.length > 120) frames.shift(); }
    if (now - shown < 500) return; shown = now;
    const avg = frames.length ? frames.reduce((a, b) => a + b, 0) / frames.length : 0;
    const worst = frames.length ? Math.max(...frames) : 0;
    const G = o.group ? o.group() : o.scene;
    const tiers = countTiers(G);
    const u = (G && G.userData) || {};
    const gen = [];
    if (u.tTerrain != null) gen.push(`地面生成 ${u.tTerrain}ms`);
    if (u.stat && u.stat.ms) gen.push(`全体生成 ${u.stat.ms.total}ms（木 ${u.stat.ms.tree}ms）`);
    const info = o.renderer && o.renderer.info && o.renderer.info.render;
    body.textContent =
      '今の作りの値（2m網320m以内→110m網。設計書の段は未実装）\n'
      + `視点 ${mark}  fps ${avg ? (1000 / avg).toFixed(1) : '-'}（最悪 ${worst ? (1000 / worst).toFixed(1) : '-'}）\n`
      + TIERS.map(([, label]) => `${label} ${tiers[label].toLocaleString()}三角形`).join('\n') + '\n'
      + `その他 ${tiers['その他'].toLocaleString()} / 合計 ${tiers.total.toLocaleString()}三角形`
      + (info ? `\n描画 ${info.calls}回 ${info.triangles.toLocaleString()}三角形` : '')
      + (gen.length ? '\n' + gen.join(' / ') : '');
  }
  return {frame, el, countTiers: () => countTiers(o.group ? o.group() : o.scene)};
}
