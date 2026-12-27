// zoom_data.mjs — face_slice.py の切り出しを、「世界から戦場まで」(face_zoom.js)が読む小さな形に詰める。2026-12-27。
// 使い方: node zoom_data.mjs <切り出し.json> <出力.json>
// 詰める物: 見せ方が読む欄だけ(高さ・種類・下流・流量・気候・畑)と、面ごとの平均の補正(端末で解くと数秒かかるので先に解いておく。式は face_ground.js のまま)、街(場所・人口・段階)。
import {readFileSync, writeFileSync} from 'node:fs';
import {MapData} from './face_class.js';
import {FaceGround} from './face_ground.js';
const [src, out] = process.argv.slice(2), s = JSON.parse(readFileSync(src, 'utf8')), w = s['世界'], G = s['地面'], n = G.n, N = n * n;
const map = new MapData(G, {seed: w['種'], W: w.W, H: w.H}), g = new FaceGround(map), off = new Int16Array(N);
for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) off[i * n + j] = Math.round(g.nodeOff(map.r0 + i, map.c0 + j) * 8000);
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const f = {高さ: Int16Array.from(G['高さ']), 種類: Int8Array.from(G['種類']), 下流: Int8Array.from(G['下流']), 気候: Int8Array.from(G['気候']), 流量: Float32Array.from(G['流量']), 畑: Uint8Array.from(G['畑'], v => Math.round(v * 255)), 補正: off};
const o = {形: 'zoom1', 世界: w, 地面: {行: G['行'], 列: G['列'], n, 辺km: G['辺km']}, 詰: Object.fromEntries(Object.entries(f).map(([k, a]) => [k, b64(a)])),
  街: s['街'].map(t => [+t.x.toFixed(3), +t.y.toFixed(3), t['人口'], t['段階'], t.id]), 真ん中: s['真ん中']};
writeFileSync(out, JSON.stringify(o)); console.log(out, Math.round(JSON.stringify(o).length / 1024) + 'KB', '街' + o['街'].length);
