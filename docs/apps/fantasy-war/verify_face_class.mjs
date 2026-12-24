// verify_face_class.mjs — face_class.js(面クラスの作る・壊す・片付け)の自己検査。
// 使い方(リポジトリの根で): node docs/apps/fantasy-war/verify_face_class.mjs
// 地図データは種36の世界の切り出し(w3d/worldsp36_near.json の街ごとの「地面」5×5面)を使う。
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {MapData, KeepPlace, RedoPlace, Face, FaceViewer, FIELDS, MAKE_R, DROP_R, RELIEF_MIN} from './face_class.js';

const here = dirname(fileURLToPath(import.meta.url));
const near = JSON.parse(readFileSync(join(here, 'w3d/worldsp36_near.json'), 'utf8'));
const towns = near['街'].filter(t => t['地面']);
let pass = 0, fail = 0; const out = [];
const ok = (name, cond, note = '') => { (cond ? pass++ : fail++); out.push((cond ? '合格 ' : '不合格 ') + name + (note ? ' — ' + note : '')); };

const T = towns[0], S = T['地面'], mk = () => new MapData(S, {seed: 36});
const cr = S['行'] + 2, cc = S['列'] + 2, px = cc + 0.5, py = cr + 0.5;   // 切り出しの真ん中の面の真ん中

// 1 見る前は面が無い/窓に入ったら作り、地図データの14欄を写す
{ const M = mk(), K = new KeepPlace(), V = new FaceViewer(M, K);
  ok('1a 見る前は面クラスが無い', K.m.size === 0);
  const fs = V.update(px, py); const f = fs.find(x => x.r === cr && x.c === cc);
  ok('1b 窓の真ん中の面を作った', !!f, `作った面 ${fs.length}`);
  ok('1c メンバー=地図データの14欄の写し', f && FIELDS.every(k => f.members[k] === M.get(k, cr, cc)));
  const hs = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) hs.push(M.get('高さ', cr + a, cc + b));
  const mean = hs.reduce((s, x) => s + x, 0) / 9, sd = Math.max(RELIEF_MIN, Math.sqrt(hs.reduce((s, x) => s + (x - mean) ** 2, 0) / 9));
  ok('1d 起伏=周り9面の高さのばらつき(下限8m)', f && Math.abs(f.members['起伏'] - sd) < 1e-9, `起伏 ${f && f.members['起伏'].toFixed(1)}m`);
  const [mx, mz] = M.faceSize(cr); ok('1e 面の真ん中なら作るのはその面だけ(5,120m < 面の半分)', fs.length === 1, `面の大きさ 東西${(mx / 1000).toFixed(1)}km×南北${(mz / 1000).toFixed(1)}km`); }

// 2 遠ざかると手放すが、壊さない/戻ると作り直さずにそのまま使う
{ const M = mk(), K = new KeepPlace(), V = new FaceViewer(M, K);
  V.update(px, py); const f = K.get('face:' + M.faceKey(cr, cc));
  V.update(px + 2.5, py);   // 東へ約2.5面(70km 前後)
  ok('2a 手放す距離より遠いと手放す', f.needers.size === 0 && !V.held.has(M.faceKey(cr, cc)));
  ok('2b 手放しても壊さない(メンバーが残る)', !!f.members && K.has('face:' + M.faceKey(cr, cc)));
  V.update(px, py); ok('2c 戻ると保管場所の物をそのまま使う(作り直さない)', f.built === 1 && f.needers.size === 1, `作った回数 ${f.built}・使い回し ${V.stat.reused}`); }

// 3 作る距離と手放す距離のずれ: 境目を行き来しても作る・手放すを繰り返さない
{ const M = mk(), K = new KeepPlace(), V = new FaceViewer(M, K); const [mx] = M.faceSize(cr);
  const xNear = cc - (MAKE_R - 200) / mx, xMid = cc - (MAKE_R + 1200) / mx;   // 面の西の縁から 4,920m と 6,320m
  V.update(xNear, py); const r0 = V.stat.released, m0 = V.stat.made;
  for (let i = 0; i < 10; i++) { V.update(xMid, py); V.update(xNear, py); }
  ok('3 5,120m と 7,680m の間を10回行き来しても手放さない・作らない', V.stat.released === r0 && V.stat.made === m0 && V.held.has(M.faceKey(cr, cc))); }

// 4 片付け: 足りない時だけ。寿命が尽きた物→だれも必要としない古い物の順。必要とされている物は壊さない。足りたら止める
{ const M = mk(), K = new KeepPlace({limit: 1e9}), V = new FaceViewer(M, K, {makeR: 60000, dropR: 60001}); const [mx, mz] = M.faceSize(cr);
  V.update(px, py); const all = [...K.m.values()]; ok('4a 全部の面を作った(25面)', all.length === 25);
  V.makeR = 100; V.dropR = 101; V.update(px, py);   // 真ん中の1面だけ必要、残り24面は手放した
  const held = K.get('face:' + M.faceKey(cr, cc)), idle = all.filter(f => f !== held);
  idle.forEach((f, i) => f.lastUsed = 100 + i);                 // 使った順を決める(古い=小さい)
  const dead = idle[20]; dead.born = 0; dead.life = 50;          // 1つだけ寿命50年
  ok('4b 足りている時は片付けない', K.condense(10).destroyed === 0);
  const per = held.bytes; K.limit = per * 25 - 1; K.target = (per * 21) / K.limit;   // 少し足りない→21面分まで減らす=4面壊す
  const r = K.condense(60);
  ok('4c 寿命が尽きた物を最初に壊す', r.keys[0] === dead.keepKey);
  ok('4d 次はだれも必要としない物のうち最後に使ったのが古い順', r.keys.slice(1).join() === idle.slice(0, 3).map(f => f.keepKey).join());
  ok('4e 足りる所で止める(壊したのは4面)', r.destroyed === 4, `空けた ${r.freed}B`);
  ok('4f 必要とされている面は壊さない', K.has(held.keepKey) && !!held.members);
  ok('4g 壊した面はメンバーも子も捨てた', dead.members === null && dead.kids === null);
  K.limit = 0; K.target = 0; K.condense(60); ok('4h 全部空けようとしても必要な面は残る', K.m.size === 1 && K.has(held.keepKey)); }

// 5 壊しても同じに作り直せる(地図データ・種が同じなら同じ面)
{ const A = new FaceViewer(mk(), new KeepPlace()), B = new FaceViewer(mk(), new KeepPlace());
  const fa = A.update(px, py)[0], fb = B.update(px, py)[0];
  ok('5 別に作っても同じ種・同じメンバー', fa.seed === fb.seed && JSON.stringify(fa.members) === JSON.stringify(fb.members)); }

// 6 生きている間に地図データが変わった時: 値なら写し直すだけ、形なら形の版で分かる。どちらも面クラスに書かない
{ const M = mk(), K = new KeepPlace(), V = new FaceViewer(M, K); const f = V.update(px, py)[0];
  M.set('農村人口', cr, cc, 12345); ok('6a 値の変化は値の版が上がり、写し直すだけ', f.refresh() === 'value' && f.members['農村人口'] === 12345 && f.built === 1);
  M.set('高さ', cr, cc, M.get('高さ', cr, cc) + 50); ok('6b 形の変化は形の版で分かり、写し直す', f.refresh() === 'shape' && f.members['高さ'] === M.get('高さ', cr, cc));
  ok('6c 変わらなければ何もしない', f.refresh() === 'same'); }

// 7 前の形: 見せた区画のある面の形が変わった時だけ、変わる前の値を1つ残す。見せ直したら捨てる
{ const M = mk(); const h0 = M.get('高さ', cr, cc);
  M.set('高さ', cr, cc, h0 + 10); ok('7a 見せた区画が無ければ前の形は残さない', M.prev.size === 0);
  M.markShown('tile:0,0', cr, cc); const h1 = M.get('高さ', cr, cc); M.set('高さ', cr, cc, h1 + 10); M.set('高さ', cr, cc, h1 + 20);
  const p = M.prev.get(M.faceKey(cr, cc)); ok('7b 見せた後の最初の変化の前の値だけ残す', p && p['高さ']['値'] === h1, `残した前の形 ${p && p['高さ']['値']}`);
  ok('7c 値の欄の変化では前の形を残さない', (M.set('魔力', cr, cc, 0.9), !('魔力' in M.prev.get(M.faceKey(cr, cc)))));
  M.reshow(cr, cc); ok('7d 見せ直したら前の形を捨て、一覧の版を今にする', M.prev.size === 0 && M.shown.get('tile:0,0')['形の版'] === M.shapeVersion(cr, cc));
  ok('7e 保存する量は小さい', M.savedBytes() <= 64, `${M.savedBytes()}B`); }

// 8 やり直し場所: こまごとに空にして作り直す
{ const R = new RedoPlace(); let destroyed = 0; const mkw = () => ({destruct() { destroyed++; }});
  R.get('水の帯', mkw); R.get('水の帯', mkw); ok('8a 同じこまの中では1回だけ作る', R.made === 1);
  R.begin(); R.get('水の帯', mkw); ok('8b 次のこまでは壊して作り直す', R.made === 2 && destroyed === 1 && R.size === 1); }

// 9 ほかの街の切り出しでも同じに動く(40街すべて)
{ let bad = 0, faces = 0; for (const t of towns) { const s = t['地面'], M = new MapData(s, {seed: 36}), V = new FaceViewer(M, new KeepPlace());
    const fs = V.update(s['列'] + 2.5, s['行'] + 2.5); faces += fs.length; if (!fs.length || fs.some(f => !(f.members['起伏'] >= RELIEF_MIN))) bad++; }
  ok('9 40街の切り出しで面を作れる', bad === 0, `作った面 ${faces}`); }

// 10 速さ(目安): 25面を作る・片付けるのにかかる時間
{ const M = mk(), K = new KeepPlace(), V = new FaceViewer(M, K, {makeR: 60000, dropR: 60001}); const t0 = performance.now();
  for (let i = 0; i < 200; i++) { const k2 = new KeepPlace(); const v2 = new FaceViewer(M, k2, {makeR: 60000, dropR: 60001}); v2.update(px, py); v2.makeR = 1; v2.dropR = 2; v2.update(px + 3, py); k2.limit = 0; k2.target = 0; k2.condense(0, {force: true}); }
  const ms = (performance.now() - t0) / 200; ok('10 25面を作って片付けるのが5ミリ秒未満', ms < 5, `${ms.toFixed(3)}ミリ秒(この機械・node)`); }

console.log(out.join('\n')); console.log(`\n合計 合格 ${pass} / 不合格 ${fail}`); process.exit(fail ? 1 : 0);
