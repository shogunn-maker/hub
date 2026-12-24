#!/usr/bin/env node
// 前回データを作ったときの本文ハッシュと、今の本文を比べて、変わった話を出す。
// 使い方: node tools/novel-note-diff.mjs <meta.json> <正本.json> [以前のハッシュ.json]
//   前回のハッシュは正本データの sourceHashes。まだ入っていない正本では、Drive に控えた以前のハッシュを渡す。
import { load } from './novel-note-lib.mjs';

const [metaPath, basePath, oldPath] = process.argv.slice(2);
if (!metaPath || !basePath) { console.error('使い方: node tools/novel-note-diff.mjs <meta.json> <正本.json> [以前のハッシュ.json]'); process.exit(1); }
const prev = load(basePath).sourceHashes || (oldPath ? load(oldPath).episodes : null);
if (!prev) { console.error('前回のハッシュがありません。Drive の novel_note_hashes.json を3つ目に渡してください。'); process.exit(1); }
const now = Object.fromEntries(load(metaPath).map((m) => [String(m.no), m.hash]));
const covered = Object.keys(prev).map(Number).sort((a, b) => a - b);
const changed = covered.filter((n) => now[n] && now[n] !== prev[n]);
const removed = covered.filter((n) => !now[n]);
const result = { covered: covered.length ? [covered[0], covered[covered.length - 1]] : null, changed, removed, total: Object.keys(now).length };
console.log(JSON.stringify(result));
