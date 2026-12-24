// show_make.mjs — 確かめる物(shows/)の元のデータを作る道具(項目 m-show)。今の部品・計算の結果を写し取って shows/data/ に置く。
// 使い方(どこからでも):
//   node show_make.mjs recipe <組み合わせ表の id> [git のコミット]   → shows/data/<id>[@コミット].json(コミットを書くと、その時の形=「前」)
//   node show_make.mjs vessel                                      → 区画の器(tile_vessel.js)が、人の目の高さでどこまで開くか(上から見た図)
//   node show_make.mjs ground                                      → 地面の区画(ground.js)4×4枚=512m四方の形
// 報告は写しで残す: 後で組み合わせ表が変わっても、その日に見せた並びのまま開ける(部品の形そのものは今の部品で描く)。
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
const H = dirname(fileURLToPath(import.meta.url)), OUT = join(H, 'shows/data'); mkdirSync(OUT, {recursive: true});
const put = (n, o) => { writeFileSync(join(OUT, n + '.json'), JSON.stringify(o)); console.log('shows/data/' + n + '.json'); };
const [what, id, rev] = process.argv.slice(2);
const near = () => JSON.parse(readFileSync(join(H, 'w3d/worldsp36_near.json'), 'utf8'))['街'].filter(t => t['地面']);
if (what === 'recipe') {
  const s = rev ? execFileSync('git', ['show', rev + ':./recipes/' + id + '.json'], {cwd: H, encoding: 'utf8'}) : readFileSync(join(H, 'recipes', id + '.json'), 'utf8');
  put(id + (rev ? '@' + rev : ''), JSON.parse(s));
} else if (what === 'vessel') {
  const {MapData, KeepPlace} = await import('./face_class.js'), {TileViewer, TILE_M} = await import('./tile_vessel.js');
  const S = near()[0]['地面'], M = new MapData(S, {seed: 36}), r = S['行'] + 2, c = S['列'] + 2, [mx, mz] = M.faceSize(r);
  const V = new TileViewer(M, new KeepPlace(), {cam: {h: 2, fovY: 60, screenH: 800}}), ts = V.update(c + 0.5, r + 0.5), n = 80, cat = new Array(n * n).fill(0);
  const j0 = Math.floor(mx / 2 / TILE_M) - n / 2, i0 = Math.floor(mz / 2 / TILE_M) - n / 2;
  for (const t of ts) { const i = t.m.i - i0, j = t.m.j - j0; if (t.m.r !== r || t.m.c !== c || i < 0 || j < 0 || i >= n || j >= n) throw new Error('図からはみ出した'); cat[i * n + j] = 1; }
  put('vessel', {w: n, h: n, cell: TILE_M, unit: 'm', cat, cats: [['閉じた区画', '#d9dde3'], ['開いた区画 ' + ts.length + '枚', '#2a78d6']], you: [mx / 2 / TILE_M - j0, mz / 2 / TILE_M - i0], youName: '見ている人'});
} else if (what === 'ground') {
  const {World, TILE, CELL} = await import('./ground.js');
  // 水と陸の両方が入る所を、街のまわりから探す
  const K = 4, n = K * TILE / 2 + 1; let best = null;
  for (const t of near().slice(0, 12)) { const w = new World({...t['地面'], origin: {x: t.x, y: t.y}, seed: t['種']});
    for (let a = -60; a <= 60; a += 6) for (let b = -60; b <= 60; b += 6) { let wet = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) wet += w.sample(b * 128 + (j + .5) * 64, a * 128 + (i + .5) * 64).water ? 1 : 0; const s = Math.abs(wet / 64 - .2); if (!best || s < best.s) best = {s, w, a, b, t}; } }
  const {w, a, b, t} = best, h = new Array(n * n), cat = new Array((n - 1) * (n - 1));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const ti = Math.min(K - 1, Math.floor(i * 2 / TILE)), tj = Math.min(K - 1, Math.floor(j * 2 / TILE)), T = w.tile((b + tj + .5) * 128, (a + ti + .5) * 128).grid; h[i * n + j] = Math.round(T.h[(i * 2 - ti * TILE) * T.N + j * 2 - tj * TILE] * 100);
    if (i < n - 1 && j < n - 1) cat[i * (n - 1) + j] = T.water[(i * 2 - ti * TILE) * TILE + j * 2 - tj * TILE]; }
  console.log('街', t.id, '高さの幅m', (Math.max(...h) - Math.min(...h)) / 100, '水の割合', cat.reduce((x, y) => x + y, 0) / cat.length);
  put('ground', {n, step: CELL * 2, h, cat, cats: [['陸', '#8fa66b'], ['水', '#3f7fae']]});
} else { console.log('使い方は、このファイルの先頭にあります'); process.exit(2); }
