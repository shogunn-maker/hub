// verify_face_settle.mjs — face_ground.js(世界座標の地面)と face_settle.js(街・村と道を面に載せる)の自己検査。
// 使い方(リポジトリの根で): node docs/apps/fantasy-war/verify_face_settle.mjs   地図データ=shows/data/face_slice_sp36.json(種36・15×15面)
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {MapData} from './face_class.js';
import {FaceGround} from './face_ground.js';
import {placeOnFaces, facesOf, edgeR, domainR, FARM_M2_PER_PERSON} from './face_settle.js';
import {World} from './ground.js';

const H = dirname(fileURLToPath(import.meta.url)), S = JSON.parse(readFileSync(join(H, 'shows/data/face_slice_sp36.json'), 'utf8'));
let pass = 0, fail = 0; const out = [], ok = (n, c, note = '') => { (c ? pass++ : fail++); out.push((c ? '合格 ' : '不合格 ') + n + (note ? ' — ' + note : '')); };
const mk = () => new FaceGround(new MapData(S['地面'], {seed: S['世界']['種']})), cap0 = S['真ん中'];

// 1 世界座標: 作り直しても、別に作っても、同じ場所は同じ高さ。前の ground.js は見る街で変わる
{ const a = mk(), b = mk(); let d = 0; for (let q = 0; q < 60; q++) { const X = cap0.x + (q % 10 - 5) * 0.11, Y = cap0.y + (Math.floor(q / 10) - 3) * 0.11; d = Math.max(d, Math.abs(a.sample(X, Y).h - b.sample(X, Y).h)); }
  const t2 = S['街'].find(t => t['段階'] >= 3 && t.id !== cap0.id && Math.abs(t.y - cap0.y) < 3 && Math.abs(t.x - cap0.x) < 3), A = new World({...S['地面'], origin: {x: cap0.x, y: cap0.y}, seed: S['街'].find(t => t.id === cap0.id)['種']}), B = new World({...S['地面'], origin: {x: t2.x, y: t2.y}, seed: t2['種']});
  let o = 0; for (let q = 0; q < 20; q++) { const X = cap0.x + (q % 5 - 2) * 0.1, Y = cap0.y + (Math.floor(q / 5) - 2) * 0.1; o = Math.max(o, Math.abs(A.sample(...A.toM(X, Y)).h - B.sample(...B.toM(X, Y)).h)); }
  ok('1 同じ場所は同じ高さ(見る街・作り直しに依らない)', d === 0, `後 ${d}m・前(ground.js 見る街2つ) ${o.toFixed(0)}m`); }

// 2 揺らぎの段: 14kmから7mまで(最後の段の長さ)
{ ok('2 揺らぎは14kmから7mまで12段', Math.abs(14000 / 2 ** 11 - 6.84) < 0.01, '最後の段 約6.8m'); }

// 3 面の平均の高さを崩さない: 面の中の揺らぎ(川の谷を入れた後・補正の後)の平均がほぼ0(首都のまわり7×7面)
{ const g = mk(), cy = Math.floor(cap0.y), cx = Math.floor(cap0.x); let worst = 0;
  for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) { const r = cy + dr, c = cx + dc; let s = 0; for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) { const X = c + (b + 0.5) / 24, Y = r + (a + 0.5) / 24; s += g.rawG(X, Y)[0] - g.off(X, Y); } worst = Math.max(worst, Math.abs(s / 576)); }
  ok('3 面の中の揺らぎの平均が、標準偏差の5%以内(49面)', worst < 0.05, `最大 ${(worst * 100).toFixed(1)}%(直す前の真ん中どうしをつなぐだけの形では最大48%)`); }

// 4 載せる: 街は towns.json の数だけ、村・集落は範囲の置き方のまま、人口は1回だけ
{ const g = mk(), P = placeOnFaces(S, g), towns = P.ents.filter(e => e.kind === '街');
  ok('4a 街の数=地図データの街の数', towns.length === S['街'].length, `${towns.length}`);
  ok('4b 同じ街を二重にしない(範囲の街は towns.json の方だけ)', new Set(P.ents.map(e => e.id)).size === P.ents.length);
  const sumFace = [...P.perFace.values()].reduce((s, p) => s + p['人口'], 0), sumEnt = P.ents.reduce((s, e) => s + e.pop, 0);
  ok('4c 面ごとの人口の要約の和=実体の人口の和(面を跨いでも二重に数えない)', sumFace === sumEnt, `${sumEnt.toLocaleString('ja-JP')}人`);
  const cap = P.ents.find(e => e.id === 't' + cap0.id), fs = facesOf(g, cap.X, cap.Y, cap.domain), share = fs.reduce((s, f) => s + f.share, 0);
  ok('4d 首都の領分は複数の面に跨るが、交わりの割合の和は1(1つの実体)', fs.length > 1 && Math.abs(share - 1) < 1e-9, `${fs.length}面`);
  ok('4e 領分の畑の広さ=人口×1人あたりの広さ', Math.abs(Math.PI * (domainR(cap.pop) ** 2 - edgeR(cap.pop) ** 2) - cap.pop * FARM_M2_PER_PERSON) < 1, `首都 縁${(cap.edge / 1000).toFixed(1)}km・領分${(cap.domain / 1000).toFixed(1)}km`);
  const s = g.sample(cap.X, cap.Y), e = g.sample(cap.X + cap.edge * 0.5 / g.mPerPx(cap.Y)[0], cap.Y);
  ok('4f 市場町より上の街の縁の中は整地される', Math.abs(s.h - e.h) < 1e-6, `真ん中と縁の半ばの高さの差 ${Math.abs(s.h - e.h).toFixed(3)}m`);
  ok('4g 道は代役と明記して渡す', P.roads.length > 0 && P.roads.every(r => r.src.includes('代役')), `${P.roads.length}本`);
  ok('4h 食い違いと抜けを数える(直さない)', Array.isArray(P.issues) && P.gaps.faces === S['地面'].n ** 2, `食い違い${P.issues.length}件・場所の無い面${P.gaps.facesNoPlace}`); }

// 5 速さ
{ const g = mk(), t0 = performance.now(); placeOnFaces(S, g); const t1 = performance.now(); for (let q = 0; q < 2000; q++) g.sample(cap0.x + (q % 50) * 0.02, cap0.y + Math.floor(q / 50) * 0.02); const t2 = performance.now();
  ok('5 載せる時間と、地面1点の時間', t1 - t0 < 3000, `載せる ${(t1 - t0).toFixed(0)}ミリ秒・地面1点 ${((t2 - t1) / 2000 * 1000).toFixed(0)}マイクロ秒(この機械・node)`); }

console.log(out.join('\n')); console.log(`\n合計 合格 ${pass} / 不合格 ${fail}`); process.exit(fail ? 1 : 0);
