// 3D 대국실: 상대가 맞은편에 앉고 옆에 시계가 놓인 진짜 판. 평면 판(board.js)이 하는 일을 그대로 두고 보이는 모습만 바꾼다.
// 기물과 방 그림은 Blender로 만들어 /img/room.bin, room.webp, wood.webp에 담았다. 한 칸이 1이다
import * as T from '/vendor/three-188.js';
import {el, calm} from './ui.js';
import {clack} from './voice.js';

const START = {p: 8, n: 2, b: 2, r: 2, q: 1, k: 1}, HOME = new T.Vector3(.4, 3.2, -6.4), TAU = Math.PI * 2;
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, clamp = T.MathUtils.clamp, mix = T.MathUtils.lerp;
const spot = q => [q.charCodeAt(0) - 100.5, 4.5 - q[1]], other = c => c === 'w' ? 'b' : 'w';

/* ---------- 재료 ---------- */
let stock = null; // 한 번만 받는다
export const ready = () => stock ??= load().catch(e => { stock = null; throw e; });
async function load() {
  const pic = (src, color) => new T.TextureLoader().loadAsync(src).then(t => { t.colorSpace = color; t.anisotropy = 8; return t; });
  const [bin, wood, back] = await Promise.all([fetch('/img/room.bin').then(r => { if (!r.ok) throw new Error('room'); return r.arrayBuffer(); }), pic('/img/wood.webp', T.NoColorSpace), pic('/img/room.webp', T.SRGBColorSpace)]);
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  const len = new DataView(bin).getUint32(0, true), shapes = {}; let at = 4 + len; const even = n => n + n % 2;
  for (const s of JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, len)))) {
    at += at % 2; const q = new Uint16Array(bin, at, s.n * 3); at += even(s.n * 3) * 2; const index = new Uint16Array(bin, at, s.i); at += even(s.i) * 2;
    const normal = new Int8Array(bin, at, s.n * 3); at += s.n * 3; const ao = new Uint8Array(bin, at, s.n); at += s.n;
    const pos = new Float32Array(s.n * 3), uv = new Float32Array(s.n * 2), color = new Float32Array(s.n * 3);
    for (let i = 0; i < s.n; i++) {
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = s.lo[k] + q[i * 3 + k] / 65535 * s.size[k]; color[i * 3 + k] = .28 + .72 * (ao[i] / 255) ** 1.15; }
      uv[i * 2] = pos[i * 3] * .5 + .37; uv[i * 2 + 1] = pos[i * 3 + 1] * .34 + pos[i * 3 + 2] * .05; // 나무를 깎은 것처럼 결이 기물을 꿰뚫는다
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(normal, 3, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(color, 3)); g.setIndex(new T.BufferAttribute(index, 1)); shapes[s.name] = g;
  }
  return {shapes, wood, back};
}
const paint = (w, h, f) => { const c = el('canvas', {width: w, height: h}); f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

/* 상대의 얼굴 자리. y는 눈 높이, r은 그 높이의 반지름, lean은 얼굴이 기운 정도 */
const FACE = {p: {y: .545, r: .142, gap: .056, size: 1.5, tie: .405, neck: .16}, b: {y: .625, r: .134, gap: .052, size: 1.36, tie: .475, neck: .165}, r: {y: .615, r: .2, gap: .07, size: 1.55, tie: .49, neck: .205}, q: {y: .775, r: .112, gap: .048, size: 1.2, out: .03, tie: .585, neck: .175}, k: {y: .80, r: .122, gap: .05, size: 1.3, out: .024, tie: .625, neck: .18}};
const SIZE = {p: 9.6, b: 8.6, r: 9.2, q: 8.2, k: 7.9};

export class Room {
  /* rect: 장면을 담을 자리를 돌려주는 함수. onfail: 그림 장치가 멈췄을 때 */
  constructor(stuff, board, {who = 'k', high, rect, onfail}) {
    Object.assign(this, {stuff, board, rect, high, pieces: new Map(), tray: {w: [], b: []}, moves: [], look: {x: 0, y: 0}, gaze: new T.Vector2(), aim: new T.Vector2(), used: {w: 0, b: 0}, slow: 0, count: 0, trash: []});
    const r = this.gl = new T.WebGLRenderer({antialias: true, powerPreference: 'high-performance'}); this.node = r.domElement; this.node.className = 'room'; this.node.ariaHidden = 'true';
    this.node.addEventListener('webglcontextlost', e => { e.preventDefault(); onfail?.(); });
    r.toneMapping = T.AgXToneMapping; r.toneMappingExposure = 1.32; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; this.dpr = Math.min(devicePixelRatio || 1, innerWidth < 900 ? 1.75 : 2);
    this.tick = this.tick.bind(this); this.scene = new T.Scene(); this.scene.background = new T.Color(0x0b0b0c); this.cam = new T.PerspectiveCamera(36, 1, .5, 90); this.ray = new T.Raycaster();
    this.lights(); this.furniture(); this.opponent(who); this.hands(); this.listen(); this.size(); this.sync(true);
    this.wake();
  }
  keep(x) { this.trash.push(x); return x; }
  std(color, roughness = .4, more = {}) { return this.keep(new T.MeshStandardMaterial({color, roughness, ...more})); }
  wooden(color, roughness = .32, more = {}) { return this.std(color, roughness, {map: this.stuff.wood, ...more}); }
  mesh(g, m, [x, y, z] = [0, 0, 0], to = this.scene, cast = true) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; }
  box(w, h, d, r, m, at, to, cast) {
    const g = this.keep(new T.RoundedBoxGeometry(w, h, d, 3, r)), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const [x, y, z] = [P.getX(i), P.getY(i), P.getZ(i)], flat = Math.abs(N.getY(i)) > .7, side = Math.abs(N.getX(i)) > .7; if (w > h) U.setXY(i, (flat ? z : side ? z : y) * .16 + .2, (side ? y : x) * .07); else U.setXY(i, (side ? z : x) * .3, y * .12); }
    return this.mesh(g, m, at, to, cast);
  }

  /* ---------- 방 ---------- */
  lights() {
    // 비쳐 보이는 것: 어두운 방에 천장 등과 창 하나
    const env = new T.Scene(), glow = (c, k, w, h, at) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(k), side: 2})); m.position.set(...at); m.lookAt(0, 0, 0); env.add(m); };
    env.background = new T.Color(.055, .05, .046); glow(0xffe2ba, 14, 5, 3, [-2, 8, -3]); glow(0xffc98f, 7, 1.6, 2.4, [-9, 3, -8]); glow(0xffc98f, 7, 1.6, 2.4, [9, 3, -8]); glow(0xbcd3ff, 3.2, 4, 5, [-10, 4, 5]); glow(0xffdfbb, 1.6, 8, 3, [3, 5, 10]); glow(0x3a2012, 1, 30, 30, [0, -6, 0]);
    const pm = new T.PMREMGenerator(this.gl); this.env = pm.fromScene(env, .03); this.scene.environment = this.env.texture; this.scene.environmentIntensity = .85; pm.dispose(); env.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    const key = this.key = new T.SpotLight(0xffdcae, 620, 40, .62, .75, 1.9); key.position.set(-4.6, 12.5, -3.2); key.target.position.set(.2, 0, -.6); key.castShadow = true; key.shadow.mapSize.set(innerWidth < 900 ? 1024 : 2048, innerWidth < 900 ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .025; key.shadow.radius = 4; key.shadow.camera.near = 5; key.shadow.camera.far = 26;
    const rim = new T.SpotLight(0xffb675, 210, 30, .6, .9, 1.9), face = new T.SpotLight(0xffe7cd, 150, 30, .34, 1, 1.9); rim.position.set(7.5, 8, -12.5); rim.target.position.set(0, 2.4, -8.6); face.position.set(4.5, 6.5, 2); face.target.position.set(0, 2, -8.6); this.scene.add(key, key.target, rim, rim.target, face, face.target);
  }
  furniture() {
    const {back} = this.stuff, wall = this.wall = this.mesh(this.keep(new T.PlaneGeometry(114, 19)), this.keep(new T.MeshBasicMaterial({map: back, toneMapped: false, color: 0xe2e2e2})), [0, 2.6, -17], this.scene, false); wall.receiveShadow = false; back.wrapS = T.MirroredRepeatWrapping; back.repeat.x = 3; back.offset.x = -1;
    const frame = this.wooden(0x4d3224, .3), table = this.wooden(0x7a5238, .38); this.box(52, .4, 20.6, .08, table, [0, -.49, 3.8], this.scene, false);
    for (const [x, z, w, d] of [[0, 4.3, 9.1, .5], [0, -4.3, 9.1, .5], [4.3, 0, .5, 8.1], [-4.3, 0, .5, 8.1]]) this.box(w, .33, d, .05, frame, [x, -.125, z]);
    this.turning = new T.Group(); this.scene.add(this.turning); this.mesh(this.keep(new T.PlaneGeometry(8.12, 8.12)).rotateX(-Math.PI / 2), this.std(0x0d0705, .8), [0, -.012, 0], this.turning, false);
    // 칸마다 다른 나무 조각을 이어 붙인다
    const pos = [], uv = [], color = [], index = [], light = new T.Color(0xf0d3a6), dark = new T.Color(0x80553a); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
      const x = f - 3.5, z = 3.5 - r, n = pos.length / 3, c = ((f + r) % 2 ? light : dark).clone().multiplyScalar(.9 + rnd() * .2), u = rnd(), v = rnd(), s = .4955;
      for (const [a, b] of [[-s, s], [s, s], [s, -s], [-s, -s]]) { pos.push(x + a, 0, z + b); uv.push(u + b * .3, v + a * .13); color.push(c.r, c.g, c.b); } index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = this.keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(color), 3)); g.setIndex(index); g.computeVertexNormals();
    this.mesh(g, this.wooden(0xffffff, .27, {vertexColors: true}), [0, 0, 0], this.turning, false);
    this.names = this.mesh(this.keep(new T.PlaneGeometry(9.1, 9.1)).rotateX(-Math.PI / 2), this.keep(new T.MeshBasicMaterial({transparent: true, depthWrite: false})), [0, .046, 0], this.scene, false); this.names.receiveShadow = false;
    // 칸 위에 까는 표시
    const tile = this.keep(new T.PlaneGeometry(.985, .985)).rotateX(-Math.PI / 2), flat = (c, o) => this.keep(new T.MeshBasicMaterial({color: c, opacity: o, transparent: true, depthWrite: false, toneMapped: false})), dot = this.keep(new T.CircleGeometry(.15, 32)).rotateX(-Math.PI / 2), ring = this.keep(new T.RingGeometry(.39, .47, 48)).rotateX(-Math.PI / 2), edge = this.keep(new T.RingGeometry(.6, .69, 4, 1, Math.PI / 4)).rotateX(-Math.PI / 2);
    this.marks = {last: [tile, flat(0xf0b92e, .36)], sel: [tile, flat(0xffd23a, .62)], chk: [tile, flat(0xe0220f, .55)], to: [dot, flat(0x16120e, .62)], cap: [ring, flat(0x16120e, .8)], try: [edge, flat(0xffd257, 1)], focus: [edge, flat(0xffffff, .95)]}; this.shown = new T.Group(); this.turning.add(this.shown);
    this.wood = {w: this.wooden(0xf0b070, .3, {vertexColors: true}), b: this.wooden(0x4a3329, .24, {vertexColors: true})};
    this.clock();
    const seat = this.wooden(0x6b3d24, .35), red = this.std(0x5c1712, .62); this.chair = new T.Group(); this.chair.position.set(0, .7, -10.7); this.chair.scale.setScalar(1.14); this.scene.add(this.chair);
    for (const x of [-2.75, 2.75]) this.box(.34, 8, .34, .08, seat, [x, .6, 0], this.chair); this.box(5.15, 4.3, .5, .2, red, [0, 1.7, -.05], this.chair); this.box(6, .5, .46, .14, seat, [0, 4.4, 0], this.chair);
  }
  clock() {
    const c = this.timer = new T.Group(), body = this.wooden(0x7a4527, .28), brass = this.std(0xd9a441, .22, {metalness: 1}), black = this.std(0x15110e, .5), dial = this.keep(new T.MeshStandardMaterial({roughness: .5, map: paint(256, 256, g => {
      g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.fillStyle = '#17120d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 27px Easymate Head,Pretendard,sans-serif';
      for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * TAU / 60); g.fillRect(-(i % 5 ? 1 : 2.5), -118, i % 5 ? 2 : 5, i % 5 ? 7 : 13); g.restore(); } for (let i = 1; i < 13; i++) g.fillText(i, 86 * Math.sin(i * TAU / 12), -86 * Math.cos(i * TAU / 12) + 2);
    })})); this.keep(dial.map);
    this.box(2.5, 1.3, .8, .1, body, [0, .36, 0], c); this.box(2.74, .14, .98, .05, body, [0, -.22, 0], c); this.sides = {};
    const disc = this.keep(new T.CylinderGeometry(.53, .53, .06, 48)).rotateX(Math.PI / 2), cap = this.keep(new T.CylinderGeometry(.085, .085, .32, 24)), face = this.keep(new T.CircleGeometry(.47, 48));
    for (const s of [-1, 1]) { // 화면에서 왼쪽이 상대, 오른쪽이 나
      this.mesh(disc, brass, [s * .59, .38, .41], c); this.mesh(face, dial, [s * .59, .38, .445], c, false);
      const hand = (len, w, z) => { const o = this.mesh(this.keep(new T.BoxGeometry(w, len, .012).translate(0, len / 2 - .05, 0)), black, [s * .59, .38, z], c, false); return o; }, flag = this.mesh(this.keep(new T.BoxGeometry(.045, .13, .012)), this.std(0xc22a18, .4), [s * .59 - .06, .79, .456], c, false);
      this.sides[s < 0 ? 'foe' : 'me'] = {h: hand(.27, .045, .455), m: hand(.4, .03, .468), knob: this.mesh(cap, brass, [s * .59, 1.1, 0], c), flag};
    }
    this.scene.add(c);
  }
  hands() { // 상대의 흰 장갑. 둘 때만 나온다
    const g = this.glove = new T.Group(), white = this.std(0xf2ede4, .78, {vertexColors: true}), cloth = this.std(0x191b22, .85), cuff = this.std(0xffffff, .7); this.mesh(this.stuff.shapes.hand, white, [0, 0, 0], g);
    const arm = new T.Group(); arm.position.set(0, 1.23, -1.66); arm.rotation.x = -Math.PI / 2 + .36; const tube = (a, b, len, y, m) => this.mesh(this.keep(new T.CylinderGeometry(a, b, len, 40)), m, [0, y, 0], arm); tube(.27, .28, .3, .02, cuff); tube(.5, .36, 2.6, 1.36, cloth); this.mesh(this.keep(new T.SphereGeometry(.5, 32, 20)), cloth, [0, 2.66, 0], arm); g.add(arm); g.visible = false; g.position.copy(HOME); this.scene.add(g);
  }
  opponent(t) {
    const F = FACE[t], k = SIZE[t], o = this.foe = new T.Group(), body = this.foeBody = this.mesh(this.stuff.shapes[t], this.wood.b, [0, 0, 0], o); o.scale.setScalar(k); this.kind = t; o.position.set(0, 3 - F.y * k, -8.5); this.foeY = o.position.y; body.rotation.y = .9;
    this.eyes = []; this.brows = []; const ball = this.keep(new T.SphereGeometry(1, 32, 20)), brow = this.keep(new T.CapsuleGeometry(.0055, .03, 6, 12)).rotateZ(Math.PI / 2), ink = this.std(0x080706, .12), shine = this.keep(new T.MeshBasicMaterial({color: 0xffffff})); this.white = this.std(0xfbf6ea, .22); this.browInk = this.std(0x0b0807, .5);
    for (const s of [-1, 1]) {
      const a = Math.asin(s * F.gap / F.r), eye = new T.Group(), z = F.size; eye.position.set(F.r * Math.sin(a), F.y, F.r * Math.cos(a) - .004); eye.rotation.y = a * .7; eye.scale.setScalar(z); o.add(eye);
      const white = this.mesh(ball, this.white, [0, 0, 0], eye, false), pupil = this.mesh(ball, ink, [0, 0, .008], eye, false), dot = this.mesh(ball, shine, [.006, .011, .0195], eye, false); white.scale.set(.0265, .035, .013); pupil.scale.set(.0165, .0235, .0095); dot.scale.setScalar(.0046); this.eyes.push({eye, white, pupil, dot});
      const b = this.mesh(brow, this.browInk, [F.r * 1.04 * Math.sin(a), F.y + .046 * z + .004, F.r * 1.04 * Math.cos(a) + .004 + (F.out || 0)], o, false); b.scale.setScalar(z * 1.15); b.rotation.y = a * .7; this.brows.push({b, s, y: b.position.y});
    }
    // 나비넥타이
    const silk = this.std(0xa3231b, .5), wing = this.keep(new T.SphereGeometry(1, 24, 16)), tie = this.tie = new T.Group(); tie.position.set(0, F.tie, F.neck + .012); o.add(tie); for (const s of [-1, 1]) { const w = this.mesh(wing, silk, [s * .042, 0, 0], tie); w.scale.set(.042, .03, .015); w.rotation.z = s * .22; } this.mesh(wing, silk, [0, 0, .008], tie).scale.set(.014, .016, .014);
    this.scene.add(o);
  }
  dress() { // 상대 기물의 색. 흑이면 눈에 흰자가 있어야 보인다
    const c = this.board.flip ? 'w' : 'b'; this.near = other(c); this.foeBody.material = this.wood[c]; for (const e of this.eyes) { e.white.visible = c === 'b'; e.pupil.scale.set(...(c === 'b' ? [.0165, .0235, .0095] : [.02, .03, .0125])); } this.browInk.color.set(c === 'b' ? 0xcaa27a : 0x17100b);
    this.turning.rotation.y = this.board.flip ? Math.PI : 0; const flip = this.board.flip; if (this.named === flip) return; this.named = flip; this.names.material.map?.dispose();
    this.names.material.map = paint(1024, 1024, g => { g.fillStyle = '#f3dcb8'; g.font = '600 27px Easymate Text,Pretendard,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const u = 1024 / 9.1; for (let i = 0; i < 8; i++) { const at = (i + 1.05) * u; g.fillText('abcdefgh'[flip ? 7 - i : i], at, 1024 - .25 * u); g.fillText(flip ? i + 1 : 8 - i, .25 * u, at); } }); this.names.material.needsUpdate = true;
  }

  /* ---------- 판의 상태를 옮긴다 ---------- */
  put(code, at) { const m = this.mesh(this.stuff.shapes[code[1]], this.wood[code[0]], at, this.turning); m.code = code; m.rotation.y = code[1] === 'n' ? code[0] === 'w' ? .62 : Math.PI + .62 : Math.abs(Math.sin(this.count++ * 7.3)) * 6; if (code[1] === 'k') m.rotation.y = .17; if (code[1] === 'b') m.rotation.y = -.5; return m; }
  settle() { for (const m of this.moves) { if (m.o) m.o.position.copy(m.to); m.end?.(); } this.moves = []; this.glove.visible = false; this.act = null; }
  trayAt(c, i) { // 잡힌 기물은 잡은 사람 쪽 판 옆에 세운다. 시계가 왼쪽이라 오른쪽에 둔다
    const foe = c === this.near, row = i >> 1, side = this.narrow ? [3.9 - (i % 8) * .62, foe ? -5.25 - (i >> 3) * .7 : 5.3 + (i >> 3) * .7] : [5.25 + (i % 2) * .72, foe ? -3.6 + row * .62 : 3.7 - row * .62], [x, z] = side; return new T.Vector3(this.board.flip ? -x : x, -.29, this.board.flip ? -z : z);
  }
  sync(first) {
    const B = this.board, G = B.game, slide = B.slide, want = new Map(G.board().flat().filter(Boolean).map(p => [p.square, p.color + p.type])), flip = this.flip !== B.flip, key = G.fen().split(' ')[0]; this.dress();
    if (first || flip || key !== this.fen) {
      this.settle(); this.flip = B.flip; const free = [], jump = first || calm.matches; this.fen = key; const now = performance.now();
      for (const [q, m] of this.pieces) if (want.get(q) !== m.code) { free.push(m); m.q = q; this.pieces.delete(q); }
      const byFoe = slide && slide.color !== this.near && !jump, lag = byFoe ? 1120 : slide ? 230 : 0;
      const take = (code, q) => { let i = free.findIndex(m => m.code === code && slide?.to === q && m.q === slide.from); if (i < 0) i = free.findIndex(m => m.code === code); if (i >= 0) return free.splice(i, 1)[0]; return this.tray[code[0]].find(m => m.code === code) && this.tray[code[0]].splice(this.tray[code[0]].findIndex(m => m.code === code), 1)[0]; };
      for (const [q, code] of want) if (!this.pieces.has(q)) {
        const [x, z] = spot(q), to = new T.Vector3(x, 0, z), m = take(code, q) || this.put(code, to); this.pieces.set(q, m); if (jump || m.position.equals(to)) { m.position.copy(to); continue; }
        const mine = slide?.to === q, dist = m.position.distanceTo(to); this.moves.push({o: m, from: m.position.clone(), to, t: now + (mine ? byFoe ? 480 : 0 : slide ? lag * .7 : 0), ms: mine && byFoe ? 620 : 200 + dist * 22, lift: mine && byFoe ? .75 : m.code[1] === 'n' || !slide ? .7 : .12, hand: mine && byFoe});
      }
      if (byFoe) this.act = {t: now, piece: this.pieces.get(slide.to)};
      for (const m of free) this.tray[m.code[0]].push(m);
      for (const c of 'wb') { // 남는 수를 맞춘다. 승진한 폰은 잡힌 것이 아니다
        const have = {}, rank = m => 'qrbnp'.indexOf(m.code[1]), need = {}; for (const v of want.values()) if (v[0] === c) have[v[1]] = (have[v[1]] || 0) + 1; let extra = 0; for (const t of 'qrbn') extra += Math.max(0, (have[t] || 0) - START[t]); for (const t of 'qrbnp') need[t] = Math.max(0, START[t] - (have[t] || 0) - (t === 'p' ? extra : 0));
        const L = []; for (const t of 'qrbnp') { const own = this.tray[c].filter(m => m.code[1] === t); while (own.length < need[t]) own.push(this.put(c + t, [0, -5, 0])); for (const m of own.splice(need[t])) this.turning.remove(m); L.push(...own); } L.sort((a, b) => rank(a) - rank(b)); this.tray[c] = L;
        L.forEach((m, i) => { const to = this.trayAt(c, i); if (jump || m.position.y < -1) m.position.copy(to); else if (!m.position.equals(to)) this.moves.push({o: m, from: m.position.clone(), to, t: now + (free.includes(m) && slide ? lag * .8 : 0), ms: 420, lift: 1}); });
      }
      if (slide) { const [x, z] = spot(slide.to), k = B.flip ? -1 : 1; this.aim.set(x * k, z * k); this.mood = G.isCheckmate() ? G.turn() === this.near ? 'proud' : 'lost' : G.isCheck() && G.turn() !== this.near ? 'worried' : slide.captured && slide.color === this.near ? 'worried' : ''; }
      this.gl.shadowMap.needsUpdate = true;
    }
    this.shown.clear(); const show = (k, q) => { const [g, m] = this.marks[k], [x, z] = spot(q), o = new T.Mesh(g, m); o.position.set(x, k === 'last' ? .004 : k === 'focus' ? .012 : .008, z); o.renderOrder = k === 'last' ? 1 : 2; this.shown.add(o); };
    if (B.last) { show(B.trying ? 'try' : 'last', B.last.from); show(B.trying ? 'try' : 'last', B.last.to); } if (G.isCheck()) for (const [q, c] of want) if (c === G.turn() + 'k') show('chk', q);
    for (const [u] of B.arrows) { show('sel', u.slice(0, 2)); show('sel', u.slice(2, 4)); }
    if (B.sel) { show('sel', B.sel); const [x, z] = spot(B.sel), k = B.flip ? -1 : 1; this.aim.set(x * k, z * k); for (const m of G.moves({square: B.sel, verbose: true})) show(m.captured ? 'cap' : 'to', m.to); } if (this.focused) show('focus', this.focused);
    if (first) { const n = G.moveNumber(); this.used = {w: B.me ? 0 : n * 46, b: B.me ? 0 : n * 46}; } this.wake();
  }

  /* ---------- 누르기와 둘러보기 ---------- */
  listen() {
    this.off = new AbortController(); const on = (n, e, f, o) => n.addEventListener(e, f, {signal: this.off.signal, ...o}), N = this.node; let hold = null; N.style.touchAction = 'pan-y';
    on(N, 'pointerdown', e => { if (e.button) return; hold = {x: e.clientX, y: e.clientY, lx: this.look.x, ly: this.look.y}; N.setPointerCapture(e.pointerId); });
    on(N, 'pointermove', e => {
      if (!hold) { if (e.pointerType === 'mouse') N.style.cursor = this.may(this.at(e)) ? 'pointer' : 'grab'; return; }
      const dx = e.clientX - hold.x, dy = e.clientY - hold.y; if (!hold.far && Math.hypot(dx, dy) < 9) return; hold.far = true; N.style.cursor = 'grabbing'; this.look.x = clamp(hold.lx - dx / innerWidth * 2.2, -.62, .62); this.look.y = clamp(hold.ly + dy / innerHeight * 1.6, -.22, .5); this.wake();
    });
    on(N, 'pointerup', e => { const h = hold; hold = null; N.style.cursor = ''; if (h && !h.far) { const q = this.at(e); if (q) this.board.tap(q); } }); on(N, 'pointercancel', () => { hold = null; }); on(N, 'dblclick', () => { this.look.x = this.look.y = 0; this.wake(); });
    const S = this.board.squares; on(S, 'focusin', e => { const q = e.target.matches(':focus-visible') ? e.target.dataset.q : null; if (q !== this.focused) { this.focused = q; this.sync(); } }); on(S, 'focusout', () => { if (this.focused) { this.focused = null; queueMicrotask(() => this.gl && this.sync()); } });
    on(window, 'resize', () => this.size()); on(document, 'visibilitychange', () => { this.last = performance.now(); this.wake(); }); this.seen = new ResizeObserver(() => this.size()); this.seen.observe(this.board.node);
  }
  may(q) { const B = this.board, p = q && B.game.get(q); return Boolean(q && (B.onTap || (B.onMove && (B.sel ? this.shown.children.length && B.game.moves({square: B.sel, verbose: true}).some(m => m.to === q) || p?.color === B.game.turn() : p?.color === B.game.turn())))); }
  /* 화면의 점이 어느 칸인지. 기물의 몸을 눌러도 그 기물의 칸이다 */
  at(e) {
    const b = this.node.getBoundingClientRect(), v = new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); this.ray.setFromCamera(v, this.cam);
    const p = this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3()); let floor = null; if (p) { this.turning.worldToLocal(p); const f = Math.floor(p.x + 4), r = Math.floor(4 - p.z); if (f >= 0 && f < 8 && r >= 0 && r < 8) floor = 'abcdefgh'[f] + (r + 1); }
    if (floor && this.board.sel && this.board.game.moves({square: this.board.sel, verbose: true}).some(m => m.to === floor)) return floor; // 갈 칸을 가린 기물보다 갈 칸이 먼저
    const hit = this.ray.intersectObjects([...this.pieces.values()], false)[0]?.object; if (hit) for (const [q, m] of this.pieces) if (m === hit) return q; return floor;
  }

  /* ---------- 그리기 ---------- */
  size() {
    const R = this.rect(), {w, h} = R; if (!(w > 0 && h > 0)) return; this.R = R; const narrow = !R.wide; if (narrow !== this.narrow) { this.narrow = narrow; for (const c of 'wb') this.tray[c].forEach((m, i) => m.position.copy(this.trayAt(c, i))); }
    this.wall.position.y = narrow ? -3 : this.high ? -1.2 : 2.6; this.timer.position.set(...(narrow ? [-3.9, 0, -5.75] : [-6.15, 0, -1.9])); this.timer.rotation.y = narrow ? .22 : .5; this.timer.scale.setScalar(narrow ? .92 : 1.12);
    this.gl.setPixelRatio(this.dpr); this.gl.setSize(w, h, false); Object.assign(this.node.style, {width: w + 'px', height: h + 'px'}); this.fit(); this.gl.shadowMap.needsUpdate = true; this.wake();
  }
  /* 판과 시계와 상대가 자리에 꼭 차는 거리를 찾는다 */
  fit() {
    const {R, cam, narrow} = this, pts = [[-4.55, 0, 4.6], [4.55, 0, 4.6], [-4.55, 0, -4.5], [4.55, 0, -4.5], ...(narrow ? [[-1.6, 5, -8.5], [1.6, 5, -8.5]] : [[-7.5, 1.2, -1.6], [6.6, 0, 3.7], [0, 5.3, -8.5]])].map(p => new T.Vector3(...p));
    this.tilt = narrow ? .86 : this.high ? .8 : .6; this.at0 = new T.Vector3(narrow ? 0 : -.55, 0, narrow ? -1.1 : -1.4); cam.fov = narrow ? 30 : 33; cam.aspect = R.rw / R.rh; cam.clearViewOffset(); let lo = 6, hi = 60; const v = new T.Vector3();
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2; this.far = d; this.place(0, 0); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { v.copy(p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } if (x1 - x0 < 1.96 && y1 - y0 < 1.96) hi = d; else lo = d; this.off2 = [(x0 + x1) / 2, (y0 + y1) / 2]; }
    this.far = hi; cam.setViewOffset(R.rw, R.rh, -R.rx + this.off2[0] * R.rw / 2, -R.ry - this.off2[1] * R.rh / 2, R.w, R.h); this.place(this.look.x, this.look.y);
  }
  place(yaw, pitch) { const a = this.tilt + pitch, d = this.far, c = this.at0; this.cam.position.set(c.x + d * Math.cos(a) * Math.sin(yaw), c.y + d * Math.sin(a), c.z + d * Math.cos(a) * Math.cos(yaw)); this.cam.lookAt(c); this.cam.updateMatrixWorld(); }
  wake() { this.busy = performance.now() + 700; if (!this.frame && this.gl && this.tick) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }
  tick(now) {
    this.frame = 0; if (!this.gl) return; if (document.hidden) return; const still = calm.matches || this.rest, active = this.moves.length || this.act || now < this.busy; if (!active && still) { this.show(now, 0); return; }
    this.frame = requestAnimationFrame(this.tick); if (!active && now - this.last < 30) return; // 가만히 있을 때는 덜 그린다
    const dt = Math.min(.1, (now - this.last) / 1000); if (active) this.pace(now - this.last); this.last = now; this.show(now, dt);
  }
  /* 느린 기기에서는 선명함을 낮추고, 그래도 느리면 가만히 있을 때는 그리지 않는다 */
  pace(ms) { if (ms > 400) return; this.slow = this.slow * .94 + ms * .06; this.frames = (this.frames || 0) + 1; if (this.frames > 50 && this.slow > 34) { this.frames = 0; this.slow = 0; if (this.dpr > 1) { this.dpr = Math.max(1, this.dpr * .7); this.size(); } else this.rest = true; } }
  show(now, dt) {
    const B = this.board; let moving = false;
    this.moves = this.moves.filter(m => { const t = clamp((now - m.t) / m.ms, 0, 1); if (now < m.t) return true; moving = true; const k = ease(t); m.o.position.lerpVectors(m.from, m.to, k); m.o.position.y += Math.sin(Math.PI * clamp(k, 0, 1)) * m.lift; if (t < 1) return true; if (m.hand) clack(); return false; });
    if (this.act) { // 손: 뻗기 480, 옮기기 620, 시계 누르기 360, 돌아가기 420
      const {t, piece} = this.act, g = this.glove, s = now - t, tall = piece.geometry.boundingBox || (piece.geometry.computeBoundingBox(), piece.geometry.boundingBox), top = tall.max.y * .8, hold = piece.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, top, 0)), knob = this.timer.localToWorld(new T.Vector3(-.59, 1.3, 0)); g.visible = true; moving = true;
      if (s < 480) g.position.lerpVectors(HOME, hold, ease(s / 480)); else if (s < 1130) { g.position.copy(hold); this.act.end = hold.clone(); } else if (s < 1530) { const k = ease((s - 1130) / 400); g.position.lerpVectors(this.act.end || hold, knob, k); g.position.y += Math.sin(Math.PI * k) * .9; } else if (s < 1980) { if (!this.act.hit) { this.act.hit = true; clack(true); } g.position.lerpVectors(knob, HOME, ease((s - 1530) / 450)); } else { g.visible = false; this.act = null; }
      const a = clamp(-g.position.x * .05, -.4, .4); g.rotation.y += (a - g.rotation.y) * .2;
    }
    // 시계: 둘 차례인 쪽이 간다. 내 대국이면 실제로 생각한 시간이다
    const turn = B.game.turn(); if (B.me && !B.game.isGameOver()) this.used[turn] += dt; else if (!B.me) { const n = B.game.moveNumber(); this.used.w += (n * 46 + (turn === 'b' ? 30 : 0) - this.used.w) * Math.min(1, dt * 5); this.used.b += (n * 46 - 12 - this.used.b) * Math.min(1, dt * 5); }
    for (const [k, c] of [['me', this.near], ['foe', other(this.near)]]) { const S = this.sides[k], min = this.used[c] / 60; S.m.rotation.z = -min / 60 * TAU; S.h.rotation.z = -(10 + min / 60) / 12 * TAU; const up = (c === turn && !(k === 'foe' && 0)) && !(this.act && !this.act.hit && k === 'me') || (this.act && !this.act.hit && k === 'foe'); S.knob.position.y += ((up ? 1.14 : 1.03) - S.knob.position.y) * Math.min(1, dt * 16 || 1); }
    // 상대: 방금 둔 자리를 보고, 숨 쉬고, 눈을 깜박인다
    const sec = now / 1000, soft = Math.min(1, dt * 5 || 1), idle = calm.matches ? 0 : 1, look = B.me && turn === this.near && Math.sin(sec * .31) > .72 ? this.eyeMe ??= new T.Vector2(0, 9) : this.aim; this.gaze.lerp(look, soft); const gx = this.gaze.x / 9, gz = clamp((this.gaze.y + 4) / 13, 0, 1);
    this.foe.rotation.y = gx * .34 + idle * Math.sin(sec * .5) * .012; this.foe.rotation.x = .13 - gz * .09 + idle * Math.sin(sec * 1.3) * .006 + (this.act ? .05 : 0); this.foe.position.y = this.foeY + idle * Math.sin(sec * 1.3) * .018; const blink = idle && (sec % 4.3 < .13 || Math.abs(sec % 11.7 - .3) < .07) ? .08 : 1, mood = {worried: [-.32, .006], proud: [.1, .012], lost: [-.5, -.002]}[this.mood] || [-.1, 0];
    for (const e of this.eyes) { e.eye.scale.y = FACE[this.kind].size * blink; e.pupil.position.set(gx * .0085, -.006 + gz * .009, .008); e.dot.position.set(gx * .0085 + .006, .006 + gz * .009, e.white.visible ? .0178 : .0205); } for (const {b, s, y} of this.brows) { b.rotation.z += (s * mood[0] - b.rotation.z) * soft; b.position.y += (y + mood[1] - b.position.y) * soft; }
    this.place(this.look.x, this.look.y); if (moving) this.gl.shadowMap.needsUpdate = true; this.gl.render(this.scene, this.cam);
  }
  close() { cancelAnimationFrame(this.frame); this.off.abort(); this.seen.disconnect(); for (const x of this.trash) x.dispose?.(); this.names.material.map?.dispose(); this.env.dispose(); this.key.shadow.map?.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); this.gl = null; this.node.remove(); }
}
