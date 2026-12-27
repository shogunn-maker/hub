// zoom_data.mjs — face_slice.py の切り出しを、「世界から戦場まで」(face_zoom.js)が読む小さな形に詰める。2026-12-27。
// 使い方: node zoom_data.mjs <切り出し.json> <出力.json>
// 詰める物: 見せ方が読む欄だけ(高さ・種類・下流・流量・気候・畑・村と集落の数・農村人口)と、面ごとの平均の補正(端末で解くと数秒かかるので先に解いておく。式は face_ground.js のまま)、街(場所・人口・段階。場所は face_land.js の決まりで選んだ物)。
import {readFileSync, writeFileSync} from 'node:fs';
import {MapData} from './face_class.js';
import {FaceGround, OFF_ITER} from './face_ground.js';
import {FaceLand} from './face_land.js';
const [src, out] = process.argv.slice(2), s = JSON.parse(readFileSync(src, 'utf8')), w = s['世界'], G = s['地面'], n = G.n, N = n * n;
const map = new MapData(G, {seed: w['種'], W: w.W, H: w.H}), g = new FaceGround(map), off = new Int16Array(N);
for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) off[i * n + j] = Math.round(g.nodeOff(map.r0 + i, map.c0 + j) * 8000);
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const f = {高さ: Int16Array.from(G['高さ']), 種類: Int8Array.from(G['種類']), 下流: Int8Array.from(G['下流']), 気候: Int8Array.from(G['気候']), 流量: Float32Array.from(G['流量']), 畑: Uint8Array.from(G['畑'], v => Math.round(v * 255)), 村: Uint8Array.from(G['村'], v => Math.min(255, v)), 集落: Uint8Array.from(G['集落'], v => Math.min(255, v)), 農村人口: Uint16Array.from(G['農村人口'], v => Math.min(65535, Math.round(v))), 補正: off};
// 街の場所: 端末でも同じ答えになるよう、詰めた後の値で選ぶ(平均の補正は丸めた値)
for (const k of ['畑', '村', '集落', '農村人口']) map.a[k] = Float64Array.from(f[k], v => k === '畑' ? v / 255 : v);
for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g._node.set(OFF_ITER + ':' + (map.r0 + i) + ',' + (map.c0 + j), off[i * n + j] / 8000);
const land = new FaceLand(g, s['街'].map(t => ({id: t.id, X: t.x, Y: t.y, 人口: t['人口'], 段階: t['段階']}))), at = new Map(); for (const t of s['街']) for (const e of land.face(Math.floor(t.y), Math.floor(t.x))) if (e.t) at.set(e.t.id, e);
const o = {形: 'zoom1', 世界: w, 地面: {行: G['行'], 列: G['列'], n, 辺km: G['辺km']}, 詰: Object.fromEntries(Object.entries(f).map(([k, a]) => [k, b64(a)])),
  街: s['街'].map(t => [+at.get(t.id).X.toFixed(6), +at.get(t.id).Y.toFixed(6), t['人口'], t['段階'], t.id]), 真ん中: s['真ん中']};
writeFileSync(out, JSON.stringify(o)); console.log(out, Math.round(JSON.stringify(o).length / 1024) + 'KB', '街' + o['街'].length, '場所が取れなかった街' + land.unplaced['街']);
