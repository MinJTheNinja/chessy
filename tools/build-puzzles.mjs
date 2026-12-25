// 퍼즐 은행 만들기. node tools/build-puzzles.mjs <lichess.csv> [입문 문제.json] > public/js/puzzles.js
import fs from 'node:fs';
import {Chess} from 'chess.js';
const TAG = [['backRank', 'backRankMate'], ['fork', 'fork'], ['skewer', 'skewer'], ['pin', 'pin'], ['discovered', 'discoveredAttack'], ['hanging', 'hangingPiece'], ['deflection', 'deflection'], ['deflection', 'attraction'], ['mate', 'mateIn1'], ['mate', 'mateIn2']], bank = {}, ids = new Set();
const put = (k, z) => { if (ids.has(z[0])) return; const c = new Chess(z[1]); for (const u of z[2].split(' ')) c.move({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]}); ids.add(z[0]); (bank[k] ??= []).push(z); };
for (const l of fs.readFileSync(process.argv[2], 'utf8').split('\n').slice(1)) { const [id, fen, moves, r, , pop, , themes = ''] = l.split(','); if (!fen || +pop < 80) continue; const T = themes.split(' '), hit = TAG.find(([, t]) => T.includes(t)); if (hit) put(hit[0], [id, fen, moves, +r]); }
for (const z of process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3])) : []) put(z.k, [z.id, z.fen, z.moves, z.r]);
for (const k in bank) bank[k].sort((a, b) => a[3] - b[3]);
console.log('// Lichess 공개 퍼즐 데이터베이스(CC0, database.lichess.org)와 EasyMate가 만든 입문 문제(em). [번호, FEN, 수순, 난이도]\nexport default ' + JSON.stringify(bank).replaceAll('],[', '],\n[') + ';');
console.error(Object.fromEntries(Object.entries(bank).map(([k, v]) => [k, `${v.length} (${v[0][3]}~${v.at(-1)[3]})`])));
