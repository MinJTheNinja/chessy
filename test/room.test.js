// 3D 대국실: 기물 파일이 온전한지, 3D 코드가 처음 화면에 딸려 오지 않는지 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const pub = new URL('../public/', import.meta.url), read = f => fs.readFileSync(new URL(f, pub));
test('기물 파일에 여섯 기물과 손이 온전히 들어 있다', () => {
  const b = read('img/room.bin'), len = b.readUInt32LE(0), L = JSON.parse(b.subarray(4, 4 + len)); assert.deepEqual(L.map(x => x.name), ['p', 'r', 'n', 'b', 'q', 'k', 'hand']);
  let at = 4 + len; for (const s of L) { at += at % 2; at += (s.n * 3 + s.n * 3 % 2) * 2; for (let i = 0; i < s.i; i++) assert.ok(b.readUInt16LE(at + i * 2) < s.n); at += (s.i + s.i % 2) * 2 + s.n * 4; } assert.equal(at, b.length);
});
test('3D 코드는 들어갈 때만 받는다', () => {
  const seen = new Set(), walk = f => { if (seen.has(f)) return; seen.add(f); for (const m of read(f).toString().matchAll(/^import\s(?:[^'"]*\sfrom\s)?['"](\.[^'"]+)['"]/gm)) walk(new URL(m[1], new URL(f, pub)).pathname.slice(pub.pathname.length)); };
  for (const v of ['walk', 'play', 'home']) walk(`js/views/${v}.js`); walk('js/app.js'); assert.ok(seen.has('js/door.js')); assert.ok(!seen.has('js/room.js'));
});
