// The 3D toys: a vinyl bobblehead and a toy-brick figure, sculpted from the same caricature.
// Sizes are rig units, as in pet.js: feet at 0, about 190 tall.
let T = null, toyKit = null, toyReady = null;
const loadToys = () => toyKit ??= (async () => {
  T = await import(new URL('vendor/three/three.module.js', document.baseURI).href);
  const gl = new T.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); gl.setPixelRatio(1); gl.toneMapping = T.NeutralToneMapping ?? T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 100, 2000); cam.position.set(0, 124, 860); cam.lookAt(0, OY - BOX / 2, 0);
  cam.fov = 2 * Math.atan(BOX / 2 / cam.position.distanceTo(new T.Vector3(0, OY - BOX / 2, 0))) * 180 / Math.PI; cam.updateProjectionMatrix();
  // A small photo studio for the reflections: one big soft window, one strip, a warm floor.
  const room = new T.Scene(), card = (w, h, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new T.Color('#8d8890'); card(7, 7, -6, 7, 6, '#fff6ea', 5); card(2, 8, 8, 2, 3, '#dfe9ff', 1.3); card(14, 14, 0, -8, 0, '#b9938a', .8); card(8, 3, 0, 5, -8, '#ffffff', 3);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03).texture; scene.environmentIntensity = .85; pm.dispose();
  const key = new T.DirectionalLight('#fff1de', 2.5); key.position.set(-190, 330, 330); key.castShadow = true; key.shadow.intensity = .5; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = 1.2; Object.assign(key.shadow.camera, { left: -150, right: 150, top: 230, bottom: -60, near: 100, far: 800 });
  const rim = new T.DirectionalLight('#cfe0ff', .9); rim.position.set(160, 220, -340); scene.add(key, key.target, rim); key.target.position.set(0, 90, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  return toyReady = { gl, scene, cam };
})().catch(e => { toyKit = null; throw e; });

const vinyl = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .4, clearcoatRoughness: .28, ...o });
const put = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
const egg = (to, mat, x, y, z, a, b, d) => { const m = put(to, new T.SphereGeometry(1, 40, 28), mat, x, y, z); m.scale.set(a, b, d); return m; };
const bump = (x, y, cx, cy, rx, ry = rx) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerpAt = (pts, y) => { for (let i = 1; i < pts.length; i++) if (y <= pts[i][1]) { const a = pts[i - 1], b = pts[i], t = (y - a[1]) / (b[1] - a[1] || 1); return mix(a[0], b[0], t); } return 0; };

// Surface of a head in face units: y is down, z is towards you.
function headShape(C) {
  const half = []; // outline as [half width, y]
  const low = C.oval.slice(6), [wx, wy] = low[0]; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI / 2; half.push([Math.sin(a) ** .8 * wx * 1.04, wy + Math.cos(a) ** .88 * (C.crown - wy)]); } half.push(...low);
  let w = half; const top = C.crown, bot = C.oval[18][1];
  const width = y => { let s = 0, n = 0; for (let d = -3; d <= 3; d++) { const g = 4 - Math.abs(d); s += lerpAt(w, clamp(y + d * .022, top, bot)) * g; n += g; } return s / n; };
  return { top, bot, width, front: y => .44 * Math.sqrt(clamp(1 - ((y - .12) / (y < .12 ? .12 - top : (bot - .12) * 1.25)) ** 2, 0, 1)) + .02, back: y => .58 * Math.sqrt(clamp(1 - ((y + .12) / (y < -.12 ? -.12 - top : bot + .12)) ** 2, 0, 1)) };
}
const grid = (nu, nv, at, uvAt) => { // closed round, nv rows from top to bottom
  const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu * TAU, j / nv, i, j); pos.push(...p); uv.push(...(uvAt ? uvAt(p) : [i / nu, j / nv])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const v = [0, 1, 2].map(k => n.array[a * 3 + k] + n.array[b * 3 + k]), l = Math.hypot(...v) || 1; v.forEach((q, k) => n.array[a * 3 + k] = n.array[b * 3 + k] = q / l); } return g;
};
const ringXZ = (a, w, f, b, e = 2.25) => { const s = Math.sin(a), c = Math.cos(a), p = v => Math.sign(v) * Math.abs(v) ** (2 / e); return [p(s) * w, p(c) * (c > 0 ? f : b)]; }; // a = 0 faces you
const rows = (v, top, bot) => mix(top, bot, (1 - Math.cos(v * Math.PI)) / 2);

const FACE = { x0: -.72, y0: -.95, s: 1.9, px: 1024 }; // the square of face units that is printed on the front
const faceUV = ([x, y, z], K) => [(x / K - FACE.x0) / FACE.s, 1 - ((-y / K) - FACE.y0) / FACE.s];
class Print { // a painted face, redrawn when the expression changes
  constructor(draw) { this.draw = draw; this.cv = mk(FACE.px); this.tex = new T.CanvasTexture(this.cv); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 8; this.key = ''; }
  show(p) {
    const q = { ...p, jaw: Math.round((p.jaw || 0) * 5) / 5, lx: Math.round((p.lx || 0) * 4) / 4, ly: Math.round((p.ly || 0) * 3) / 3, pt: p.eye === 'dizzy' ? Math.round(p.pt * 12) / 12 : 0 }, key = [q.eye, q.jaw, q.lx, q.ly, q.pt].join(); if (key === this.key) return; this.key = key;
    const c = this.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, FACE.px, FACE.px); const k = FACE.px / FACE.s; c.setTransform(k, 0, 0, k, -FACE.x0 * k, -FACE.y0 * k); this.draw(c, q); this.tex.needsUpdate = true;
  }
}

// Hair as one moulded piece laid over a head. base(a, v) gives the head's surface point.
function hairPiece(C, base, K, { puff = 1, blocky = 0, nape = .34, SW = .46 } = {}) {
  const N = RAYS, at = (arr, t) => { const f = ((t % N) + N) % N, i = f | 0; return [arr[i], arr[(i + 1) % N], f - i]; }, get = (arr, t) => { const [a, b, f] = at(arr, t); return a && b ? mix(a, b, f) : a || b; }, run = hairRun(C), first = run[0] > N / 2 ? run[0] - N : run[0], last = run.at(-1) > N / 2 ? run.at(-1) - N : run.at(-1), whole = run.length >= N, tuck = t => whole ? 1 : ease(-.5, 5, Math.min(t - first, last - t)); // hair thins towards its ends
  const { out, in: inn, curl, low } = C.hair, long = low > .5, g = new T.Group(), mat = vinyl(C.hairC, { roughness: .5, clearcoat: blocky ? .6 : .35 });
  put(g, grid(160, 120, (a, v) => {
    const [x, y, z] = base(a, v), r = Math.hypot(x, y), t = Math.atan2(x, -y) / TAU * N, o = get(out, t), i = get(inn, t), side = Math.hypot(x, z) || 1e-3, front = ease(-.12, .1, z);
    const want = clamp((o || .7) - r, .03, .5), edge = Math.hypot(x / (o || .7), y / (o || .7));
    let h = mix(.07, Math.max(.05, ((o || r) - (i || .5)) * .35), .5) * puff; const rim = ease(.5, .98, Math.hypot(x / SW, y < 0 ? y / .68 : 0)); h = mix(h, Math.max(h, want), rim * (o ? 1 : 0)); if (front > 0) h = mix(h, Math.max(.035, h * tuck(t)), front);
    const open = o ? ease(i - .018, i + .03, r) : 0, napeCut = 1 - ease(nape - .05, nape + .03, y + (long ? -.3 : 0)); let on = mix(napeCut * (y > .02 && z > -.05 ? ease(.1, -.1, z) : 1), open, front);
    if (curl > .35) h += curl * .035 * (Math.sin(x * 34 + y * 9) * Math.sin(y * 31 + z * 12) * Math.sin(z * 33) + .5 * Math.sin(x * 22 - z * 19) * Math.cos(y * 24)) * (blocky ? .8 : 1.2);
    else h += .011 * Math.sin(t * 2.6 + Math.sin(y * 7 + z * 5) * 1.3) * (z > 0 ? 1 : .7) + .006 * Math.sin(t * 6.1);
    h = mix(-.05, h, on); const nx = x / (r * .6 + side * .4 || 1), ny = y < 0 ? y / (Math.hypot(r, z) || 1) : y * .15, nz = z / (Math.hypot(r, z) || 1);
    return [(x + nx * h) * K, -(y + ny * h * 1.05) * K, (z + nz * h) * K];
  }), mat);
  const drop = Math.min(low, 1.02);
  if (long) { // the part that hangs down behind and beside the neck
    const wide = y => { let m = 0; for (let k = 0; k < N; k++) { const [px, py] = ray(k, out[k]); if (out[k] && Math.abs(py - y) < .16) m = Math.max(m, Math.abs(px)); } return m || .5; }, W = []; for (let j = 0; j <= 24; j++) W.push(wide(mix(-.1, drop, j / 24))); const sm = W.map((v, j) => (W[Math.max(0, j - 2)] + W[Math.max(0, j - 1)] + v + W[Math.min(24, j + 1)] + W[Math.min(24, j + 2)]) / 5);
    put(g, grid(96, 40, (a, v) => { const y = mix(-.1, drop, v), w = sm[Math.round(v * 24)] * mix(1, .8, ease(.8, 1, v)), pinch = v > .96 ? .35 : 1, A = mix(1.02, TAU - 1.02, a / TAU), wave = .014 * Math.sin(a * 17 + v * 5) + (curl > .35 ? .04 * Math.sin(v * 26 + a * 6) : 0), [x, z] = ringXZ(A, w * pinch + wave, .25, .5 * pinch + wave); return [x * K, -y * K, (z - .06) * K]; }), Object.assign(mat.clone(), { side: T.DoubleSide }));
  }
  if (C.hair.bun) egg(g, mat, 0, .84 * K, -.12 * K, .23 * K, .21 * K, .23 * K);
  return g;
}

const limb = (to, mat, r0, r1, len) => { const g = new T.Group(); to.add(g); put(g, new T.CapsuleGeometry((r0 + r1) / 2, len, 8, 20), mat, 0, -len / 2, 0); return g; };

// --- bobblehead of a person
function buildBobble(C, pet) {
  const root = new T.Group(), K = 88, H = headShape(C), soft = { roughness: .58, clearcoat: .16, clearcoatRoughness: .4 }, skinM = vinyl('#ffffff', soft), shirt = vinyl(pet.outfit), dark = vinyl('#2a2f45'), plain = vinyl(C.skin, soft);
  const print = new Print((c, p) => { c.fillStyle = C.skin; c.fillRect(-9, -9, 18, 18); paintFace(c, C, p, { big: 1.55, nose: 0, squint: 0, noGlasses: 1, cheeks: .22 }); const n = C.nose; for (const s of [-1, 1]) { ell(c, s * n.w * .2, n.base - .012, n.w * .1, .012); paint(c, blend(C.skin, '#3a0d12', .5)); } });
  const n = C.nose, base = (a, v) => { const y = rows(v, H.top, H.bot), w = H.width(y), [x, z] = ringXZ(a, Math.max(w, .002), H.front(y), H.back(y)); return [x, y, z]; };
  const sculpt = (a, v) => {
    let [x, y, z] = base(a, v); if (z > 0) { const f = ease(0, .16, z), ex = Math.abs(x);
      let d = -.05 * bump(ex, y, C.eye.x, -.005, .13, .085) + .028 * bump(ex, y, C.eye.x * .95, -.12, .17, .05) + .03 * bump(ex, y, C.eye.x * 1.4, n.tip + .05, .13, .12) + .035 * bump(x, y, 0, C.oval[18][1] - .09, .15, .08) + .03 * bump(x, y, 0, C.mouth.y, C.mouth.w * .6, .09) - .012 * bump(x, y, 0, C.mouth.y + .1, .12, .03);
      const prof = y < n.top - .1 || y > n.base + .05 ? 0 : ease(n.top - .1, n.tip, y) ** 1.35 * (1 - ease(n.tip + .015, n.base + .045, y));
      d += n.out * 1.02 * prof * Math.exp(-((x / (mix(n.bridge * .9, n.w * .44, ease(n.top, n.tip, y)))) ** 2)) * .72; d += n.out * .5 * bump(x, y, 0, n.tip + .01, n.w * .34, .075) + n.out * .42 * bump(ex, y, n.w * .38, n.base - .05, n.w * .2, .055); z += d * f; }
    return [x * K, -y * K, z * K];
  };
  const head = new T.Group(), lift = -H.bot * K; root.userData.neck = 74; const hm = put(head, grid(192, 168, sculpt, p => faceUV(p, K)), skinM); skinM.map = print.tex; hm.userData.lift = lift;
  for (const s of [-1, 1]) { const e = egg(head, plain, s * (C.oval[8][0] + .03) * K, -.1 * K, -.04 * K, .055 * K, .135 * K, .09 * K); e.rotation.y = s * .5; e.rotation.z = -s * .12; const q = egg(head, vinyl(shade(C.skin, -.16)), s * (C.oval[8][0] + .06) * K, -.1 * K, -.01 * K, .025 * K, .08 * K, .05 * K); q.rotation.copy(e.rotation); }
  if (!C.bald) head.add(hairPiece(C, base, K));
  if (C.glasses) { const fr = vinyl('#22161c', { roughness: .25 }), rx = C.eye.w * 1.1, ry = rx * .84, x = C.eye.x * 1.06, zz = H.front(0) + .11; for (const s of [-1, 1]) { const sh = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, e = 2 / 3.4; sh.push(new T.Vector3((s * x + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * rx) * K, (-.01 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * ry) * K, (zz - .16 * (x + Math.cos(a) * s * rx) ** 2) * K)); } put(head, new T.TubeGeometry(new T.CatmullRomCurve3(sh, true), 80, .018 * K, 10, true), fr); const arm = put(head, new T.CylinderGeometry(.014 * K, .014 * K, zz * .72 * K, 8), fr, s * (x + rx + .03) * K, .02 * K, zz * .58 * K); arm.rotation.z = s * .1; arm.rotation.x = Math.PI / 2; } const b = put(head, new T.CylinderGeometry(.016 * K, .016 * K, (x - rx) * 2 * K, 8), fr, 0, .03 * K, zz * K); b.rotation.z = Math.PI / 2; }
  head.userData = { bottom: H.bot * K, top: (C.bald ? -C.crown : Math.max(-C.crown, C.hair.out[0])) * K - 3, eye: 0, wide: C.oval[7][0] * K, front: H.front(0) * K };
  const body = new T.Group(), torso = new T.LatheGeometry([[0, 0], [17, 0], [22, 5], [24, 16], [23, 30], [19, 42], [10, 49], [0, 50]].map(p => new T.Vector2(...p)), 40); put(body, torso, shirt, 0, 24, 0).scale.z = .8;
  put(body, new T.CylinderGeometry(8.5, 9.5, 18, 24), plain, 0, 76, 0); const col = put(body, new T.TorusGeometry(11.5, 3.2, 12, 32), vinyl(shade(pet.outfit, -.2)), 0, 70.5, 0); col.rotation.x = Math.PI / 2;
  const legs = [-1, 1].map(s => { const g = limb(body, dark, 9, 9, 14); g.position.set(s * 10.5, 27, 0); egg(g, vinyl('#fdf6ee'), 0, -22, 4, 10.5, 6.5, 15); return g; });
  const arms = [-1, 1].map(s => { const g = limb(body, shirt, 7, 7, 20); g.position.set(s * 20, 64, 0); egg(g, plain, 0, -28, 1, 7.4, 8, 7.4); return g; });
  body.scale.setScalar(.82); return { root, body, head, legs, arms, print, neck: 76, scale: .82 };
}

// --- toy-brick figure of a person
function buildBrick(C, pet) {
  const root = new T.Group(), K = 76, plast = (c, o) => vinyl(c, { roughness: .28, clearcoat: .9, clearcoatRoughness: .1, ...o }), skin = plast(C.skin), shirt = plast(pet.outfit), legM = plast('#2b3350'), box = (w, h, d, r = 1.6) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.absarc(a, -b, r, -Math.PI / 2, 0); s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); const g = new T.ExtrudeGeometry(s, { depth: d - r * 2, bevelSize: r * .6, bevelThickness: r, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -d / 2 + r); return g; };
  // Same face, squared up to fit the block: wide heads get a wider block, long faces a taller one.
  const wide = clamp(C.oval[8][0] / AVERAGE.oval[8][0], .9, 1.12), R = .5 * wide, top = -.52, bot = .7, soft = .13, F = { ...C, oval: C.oval.map(([x, y]) => [x * 1.02, y * .9]) };
  const radius = y => { const d = Math.min(y - top, bot - y); return d >= soft ? R : R - soft + Math.sqrt(clamp(soft * soft - (soft - d) ** 2, 0, 1)); };
  const base = (a, v) => { const k = v < .12 ? v / .12 : v > .88 ? (1 - v) / .12 : 1, y = v < .12 ? top : v > .88 ? bot : mix(top, bot, (v - .12) / .76), r = k < 1 ? radius(y) * k : radius(y); return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  const print = new Print((c, p) => { c.fillStyle = C.skin; c.fillRect(-9, -9, 18, 18); paintFace(c, F, p, { big: 1.5, nose: 0, cheeks: .12, thick: 1.35, solid: 1, dot: 1, rise: -.06 }); const n = C.nose, w = n.w / 2; c.strokeStyle = shade(C.skin, -.34); c.lineWidth = .022; c.lineCap = 'round'; c.beginPath(); c.moveTo(-w * .75, n.base - .04); c.quadraticCurveTo(-w * .8, n.base + .01, 0, n.base + .012); c.quadraticCurveTo(w * .8, n.base + .01, w * .75, n.base - .04); c.stroke(); });
  const head = new T.Group(), hm = plast('#ffffff'); hm.map = print.tex; put(head, grid(96, 80, (a, v) => { const [x, y, z] = base(a, v); return [x * K, -y * K, z * K]; }, p => { const a = Math.atan2(p[0], p[2]); return faceUV([a * R * .92 * K, p[1], 0], K); }), hm);
  if (C.bald) put(head, new T.CylinderGeometry(.25 * K, .25 * K, .14 * K, 36), skin, 0, .59 * K, 0); else { const shell = (a, v) => { const y = mix(-.6, bot - .14, Math.min(1, v / .94)), d = y + .6, r = (d < .3 ? R * Math.sqrt(clamp(1 - ((.3 - d) / .3) ** 2.4, 0, 1)) + .001 : R) * (v > .94 ? (1 - v) / .06 : 1); return [Math.sin(a) * r, y, Math.cos(a) * r]; }; head.add(hairPiece(C, shell, K, { puff: 1.1, blocky: 1, nape: .42, SW: R })); }
  put(head, new T.CylinderGeometry(.24 * K, .24 * K, .16 * K, 32), skin, 0, -.76 * K, 0);
  head.userData = { bottom: bot * K + 5, top: (C.bald ? .66 : Math.max(.66, C.hair.out[0])) * K - 3, eye: 0, wide: R * K, front: R * K };
  const body = new T.Group(), ts = new T.Shape(); ts.moveTo(-32, 0); ts.lineTo(32, 0); ts.lineTo(23.5, 47); ts.lineTo(-23.5, 47); ts.closePath(); const tg = new T.ExtrudeGeometry(ts, { depth: 22, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 3 }); tg.translate(0, 0, -11); put(body, tg, shirt, 0, 43, 0);
  const zip = plast(shade(pet.outfit, .45)); put(body, box(2.4, 38, 1.5, .5), zip, 0, 68, 12.6); for (const s of [-1, 1]) { const l = put(body, box(3, 17, 1.6, .6), zip, s * 7, 82, 12.4); l.rotation.z = s * .55; }
  put(body, box(62, 9, 24), legM, 0, 38, 0);
  const legs = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 15.6, 34, 0); body.add(g); put(g, box(29, 30, 23), legM, 0, -15, 0); put(g, box(29, 9, 33), legM, 0, -29.5, 5); return g; });
  const arms = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 30, 82, 0); body.add(g); egg(g, shirt, 0, 0, 0, 9.5, 9.5, 9.5); put(g, new T.CylinderGeometry(9, 7.6, 25, 24), shirt, s * 1.5, -13, 0); put(g, new T.CylinderGeometry(4.2, 4.2, 8, 16), skin, s * 1.5, -28, 0); const h = put(g, new T.TorusGeometry(6.4, 3.3, 12, 24, Math.PI * 1.5), skin, s * 1.5, -36, 0); h.rotation.set(0, s * .5, -Math.PI / 4); return g; });
  body.scale.setScalar(.84); return { root, body, head, legs, arms, print, neck: 92, brick: 1, scale: .84 };
}

// --- animals, in vinyl or in bricks
function buildAnimal(pet) {
  const root = new T.Group(), brick = pet.style === 'brick', e = brick ? 7 : 2.3, mat = (c, o) => vinyl(c, brick ? { roughness: .28, clearcoat: .9, clearcoatRoughness: .1, ...o } : o), fur = mat(pet.fur), pale = mat(pet.fur2), kind = pet.species;
  const pw = (v, q) => Math.sign(v) * Math.abs(v) ** (2 / q), blob = (to, m, x, y, z, a, b, d, q = e) => put(to, grid(64, 40, (u, v) => { const t = v * Math.PI, r = Math.max(0, Math.sin(t)) ** (2 / q); return [pw(Math.sin(u), q) * r * a, pw(Math.cos(t), q) * b, pw(Math.cos(u), q) * r * d]; }), m, x, y, z);
  const stud = (to, m, x, y, z, r = 8) => brick && put(to, new T.CylinderGeometry(r, r, 7, 28), m, x, y, z);
  const print = new Print((c, p) => { c.setTransform(FACE.px / 150, 0, 0, FACE.px / 150, FACE.px / 2, FACE.px * 197 / 150); c.fillStyle = pet.fur; c.fillRect(-90, -220, 180, 200); paintPetFace(c, pet, p, true); });
  const head = new T.Group(), rx = 55, ry = brick ? 43 : 48, rz = brick ? 42 : 47, hm = mat('#ffffff'); hm.map = print.tex; // drawn face: middle at y -122
  put(head, grid(128, 110, (u, v) => { const t = v * Math.PI, r = Math.max(0, Math.sin(t)) ** (2 / e), x = pw(Math.sin(u), e) * r * rx, y = pw(Math.cos(t), e) * ry; let z = pw(Math.cos(u), e) * r * rz; if (z > 0) z += (brick ? 7 : 15) * bump(x, y, 0, -24, 20, 15) * ease(0, 20, z) + 3 * bump(Math.abs(x), y, 36, -18, 16, 14); return [x, y, z]; }, ([x, y]) => [.5 + x / 150, 1 - (197 - 122 - y) / 150]), hm);
  const nose = mat(kind === 'dog' || kind === 'bear' ? '#2b1420' : '#e8697d'), big = kind === 'dog' || kind === 'bear' ? 1.4 : 1; blob(head, nose, 0, -14, rz + (brick ? 7 : 11), 5.6 * big, 4.2 * big, 4, brick ? 4 : 2);
  for (const s of [-1, 1]) {
    if (kind === 'cat') { const g = new T.Group(); g.position.set(s * 33, ry - 6, 2); g.rotation.z = -s * .3; head.add(g); if (brick) { blob(g, fur, 0, 8, 0, 13, 13, 8); blob(g, mat('#ff9fae'), 0, 6, 6, 7, 8, 4); } else { const k = put(g, new T.ConeGeometry(18, 34, 40), fur, 0, 9, 0); k.scale.z = .55; const q = put(g, new T.ConeGeometry(11, 23, 32), mat('#ff9fae'), 0, 6, 6); q.scale.z = .45; } }
    if (kind === 'dog') { const q = blob(head, mat(shade(pet.fur, -.28)), s * (brick ? 60 : 53), 8, 2, brick ? 8 : 10, 29, 16); q.rotation.z = s * .2; q.userData.flop = s; }
    if (kind === 'bunny') { const g = new T.Group(); g.position.set(s * 19, ry - 4, 0); g.rotation.z = -s * .16; g.userData.flop = -s * .8; head.add(g); blob(g, fur, 0, 30, 0, 12, 36, 8); blob(g, mat('#ffb3c0'), 0, 30, 5, 6, 26, 5); }
    if (kind === 'bear') { blob(head, fur, s * 40, ry - 8, -2, 17, 17, 10); blob(head, mat(shade(pet.fur, -.2)), s * 40, ry - 9, 5, 9, 9, 6); }
  }
  if (brick) for (const x of kind === 'bunny' ? [0] : [-13, 13]) stud(head, fur, x, ry + 2, 0);
  if (pet.glasses) { const fr = vinyl('#22161c'); for (const s of [-1, 1]) put(head, new T.TorusGeometry(16, 2, 12, 40), fr, s * 21, 4, rz + 3).rotation.y = s * .25; const b = put(head, new T.CylinderGeometry(1.8, 1.8, 12, 8), fr, 0, 6, rz + 5); b.rotation.z = Math.PI / 2; }
  head.userData = { bottom: ry - 2, top: ry - 3, eye: 4, wide: rx - 6, front: rz };
  const body = new T.Group(); blob(body, fur, 0, 46, 0, 28, 30, brick ? 20 : 23); blob(body, pale, 0, 41, brick ? 6 : 7, 17, 21, 17);
  const col = put(body, new T.TorusGeometry(brick ? 19 : 17, 3.6, 12, 40), mat(pet.outfit), 0, 71, 0); col.rotation.x = Math.PI / 2; egg(body, mat('#ffcf33', { metalness: .4, roughness: .25 }), 0, 65, 20, 5, 5, 5);
  const legs = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 13, 24, 0); body.add(g); blob(g, fur, 0, -9, 0, 9.5, 13, 10); blob(g, pale, 0, -18, 5, 11, 6, 14); return g; });
  const arms = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 23, 62, 0); body.add(g); blob(g, fur, 0, -13, 0, 7.5, 16, 7.5); blob(g, pale, 0, -27, 0, 7.5, 7, 7.5); return g; });
  const tail = new T.Group(); tail.position.set(0, 32, -20); body.add(tail); if (kind === 'cat' || kind === 'dog') put(tail, new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0, 0], [-16, 2, -10], [-34, 14, -12], [-38, 36, -8]].map(v => new T.Vector3(...v))), 40, 5.5, 14), fur), egg(tail, fur, -38, 36, -8, 5.6, 5.6, 5.6); else blob(tail, kind === 'bunny' ? mat('#ffffff') : fur, -10, 2, -4, 11, 11, 11);
  return { root, body, head, legs, arms, tail, print, neck: 73, brick };
}

// Solid props that the toys hold, ride or float under.
function propPiece(kind) {
  const g = new T.Group(), red = vinyl('#e5264a'), gold = vinyl('#ffcf33'), metal = vinyl('#cfd4e2', { metalness: .5, roughness: .3 });
  if (kind === 'board') { put(g, grid(40, 24, (a, v) => { const t = v * Math.PI, x = -Math.cos(t) * 62, z = Math.sin(a) * Math.sin(t) ** .35 * 17, y = Math.cos(a) * 2.6 + Math.max(0, Math.abs(x) - 40) ** 1.5 * .09; return [x, y, z]; }), gold, 0, -3, 2); for (const x of [-34, 34]) for (const z of [-9, 13]) { const w = put(g, new T.CylinderGeometry(7.5, 7.5, 6, 24), red, x, -13, z); w.rotation.x = Math.PI / 2; } }
  if (kind === 'balloon') { egg(g, vinyl('#e5264a', { clearcoat: 1, clearcoatRoughness: .05 }), 56, 196, 4, 29, 35, 29); put(g, new T.ConeGeometry(4, 7, 12), red, 56, 160, 4); const a = new T.Vector3(40, 88, 6), b = new T.Vector3(56, 158, 4), m = put(g, new T.CylinderGeometry(.8, .8, a.distanceTo(b), 6), vinyl('#fff3d9'), 48, 123, 5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }
  if (kind === 'laptop') { put(g, new T.BoxGeometry(62, 3, 34), metal, 0, 9, 42); const l = put(g, new T.BoxGeometry(62, 38, 2.4), metal, 0, 27, 62); l.rotation.x = .22; const o = put(g, new T.SphereGeometry(5, 20, 14), vinyl('#ffffff'), 0, 27, 64); o.scale.z = .3; }
  if (kind === 'snack') { const c = put(g, new T.CylinderGeometry(15, 15, 5, 36), vinyl('#d9954f', { roughness: .8, clearcoat: 0 }), 0, 0, 0); c.rotation.x = Math.PI / 2; for (const [x, y] of [[-6, 5], [5, -3], [-3, -8], [7, 7], [0, 1]]) egg(g, vinyl('#3d1a0c'), x, y, 3, 2.4, 2.4, 1.4); }
  return g;
}

function hatPiece(kind, u) {
  const g = new T.Group(), y = u.top, w = u.wide; if (kind === 'none') return g;
  const red = vinyl('#e5264a'), gold = vinyl('#ffc928', { metalness: .35, roughness: .25 }), cream = vinyl('#fff3d9');
  if (kind === 'party') { const c = put(g, new T.ConeGeometry(19, 42, 32), vinyl('#ffcf33'), 4, y + 15, 0); for (const k of [-.18, .12]) { const t = put(c, new T.TorusGeometry(19 * (.5 - k), 2, 8, 32), k < 0 ? red : vinyl('#2f5bff'), 0, k * 42, 0); t.rotation.x = Math.PI / 2; } egg(c, red, 0, 22, 0, 6.5, 6.5, 6.5); c.rotation.z = -.12; }
  if (kind === 'crown') { put(g, grid(80, 2, (a, v) => { const r = w * .62 + (1 - v) * 4, top = 15 + 11 * Math.abs(((a / TAU * 6) % 1) * 2 - 1); return [Math.sin(a) * r, y - 7 + (1 - v) * top, Math.cos(a) * r]; }), Object.assign(gold.clone(), { side: T.DoubleSide })); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; egg(g, red, Math.sin(a) * (w * .62 + 2), y + 1, Math.cos(a) * (w * .62 + 2), 3, 3, 2); } }
  if (kind === 'beanie') { const c = put(g, new T.SphereGeometry(1, 48, 24, 0, TAU, 0, Math.PI / 2), red, 0, y - 36, -3); c.scale.set(w * 1.12, 46, w * 1.2); const b = put(g, new T.TorusGeometry(1, .1, 14, 56), cream, 0, y - 34, -3); b.rotation.x = Math.PI / 2; b.scale.set(w * 1.1, w * 1.18, 62); egg(g, cream, 0, y + 13, -3, 9, 9, 9); }
  if (kind === 'bow') { for (const s of [-1, 1]) { const c = put(g, new T.ConeGeometry(11, 20, 24), vinyl('#ff5c8d'), w * .55 + s * 11, y - 9, 30); c.rotation.z = s * Math.PI / 2; c.scale.z = .5; } egg(g, red, w * .55, y - 9, 32, 5.5, 5.5, 5.5); }
  if (kind === 'shades') { const k = vinyl('#120c12', { roughness: .08, clearcoat: 1 }); for (const s of [-1, 1]) { const l = egg(g, k, s * w * .44, u.eye, u.front + 2, w * .36, w * .29, 4.5); l.rotation.y = s * .22; const a = put(g, new T.CylinderGeometry(1.6, 1.6, u.front, 8), k, s * (w + 2), u.eye + 3, u.front * .45); a.rotation.x = Math.PI / 2; } const b = put(g, new T.CylinderGeometry(2, 2, w * .3, 8), k, 0, u.eye + 5, u.front + 5); b.rotation.z = Math.PI / 2; }
  if (kind === 'phones') { const t = put(g, new T.TorusGeometry(1, .07, 12, 48, Math.PI), vinyl('#ffcf33'), 0, u.eye - 6, -3); t.scale.set(w + 11, y - u.eye + 11, 46); for (const s of [-1, 1]) { const c = put(g, new T.CylinderGeometry(14, 14, 11, 32), vinyl('#ffcf33'), s * (w + 9), u.eye - 8, -3); c.rotation.z = Math.PI / 2; const d = put(g, new T.CylinderGeometry(10, 10, 13, 32), vinyl('#2b1420'), s * (w + 9), u.eye - 8, -3); d.rotation.z = Math.PI / 2; } }
  return g;
}

class Toy {
  constructor(pet) { this.m = pet.species === 'person' ? (pet.style === 'brick' ? buildBrick : buildBobble)(caricature(pet), pet) : buildAnimal(pet); const { root, body, head } = this.m; this.spin = new T.Group(); this.spin.position.y = 90; this.tip = new T.Group(); this.tip.position.y = -90; root.add(this.spin); this.spin.add(this.tip); this.tip.add(body); this.nod = new T.Group(); this.nod.position.y = this.m.neck; body.add(this.nod); head.position.y = head.userData.bottom; this.nod.add(head); this.nod.scale.setScalar(1 / (this.m.scale || 1)); head.add(hatPiece(pet.hat, head.userData)); this.props = {}; this.ears = head.children.filter(o => o.userData.flop).map(o => [o, o.rotation.z]); }
  pose(p) {
    const { root, body, head, legs, arms, print, brick } = this.m, side = p.flip || 1, walk = p.legs !== null; print.show(p);
    root.position.y = p.y + (p.prop === 'board' ? 22 : 0); this.spin.rotation.z = -p.spin * side; this.tip.rotation.z = -p.lean * side; this.tip.scale.set(p.sx, p.sy, p.sx);
    const face = p.turn ?? (walk && p.prop !== 'notes' || p.prop === 'board' ? .75 : .12); body.rotation.y = face * side;
    legs.forEach((g, i) => { const s = i ? 1 : -1, ph = walk ? p.legs + (s > 0 ? Math.PI : 0) : 0; g.rotation.set(walk ? -Math.sin(ph) * .75 : p.sit ? -1.35 : p.dangle ? Math.sin(p.pt * 11 + s) * .3 : 0, p.sit ? s * .3 : 0, 0); }); body.position.y = p.sit ? (brick ? -15 : -12) : 0;
    arms.forEach((g, i) => { const s = i ? 1 : -1, a = (side > 0 ? i : 1 - i) ? p.armR : p.armL; g.rotation.set(p.prop === 'laptop' ? -.9 + (a - .5) * .8 : walk && a < 1 ? (a - .4) * 1.6 * s : -.12, 0, p.prop === 'laptop' ? -s * .25 : s * Math.max(a, brick ? .14 : .3)); });
    this.nod.rotation.set((p.ly || 0) * .16 + (p.sit && p.eye === 'closed' ? .2 : 0), (p.lx || 0) * .4 * side - face * .45 * side, -p.tilt * 1.15 * side); this.nod.position.set(p.hx, this.m.neck - p.hy, 0);
    if (!brick) { const w = walk || p.y ? .05 : .018; this.nod.rotation.z += Math.sin(p.pt * 11) * w; this.nod.rotation.x += Math.sin(p.pt * 13 + 1) * w; } // the spring in its neck
    for (const [o, z] of this.ears) o.rotation.z = z + o.userData.flop * Math.sin(p.pt * 7) * (walk ? .16 : .04); if (this.m.tail) this.m.tail.rotation.y = Math.sin(p.pt * (p.wag || 3)) * (p.wag ? .5 : .2);
    for (const k in this.props) this.props[k].visible = k === p.prop;
    if (['board', 'balloon', 'laptop', 'snack'].includes(p.prop)) { const g = this.props[p.prop] ??= propPiece(p.prop); if (!g.parent) this.tip.add(g); g.visible = true; g.scale.x = p.prop === 'balloon' ? side : 1; if (p.prop === 'snack') { g.position.set(side * 20, this.m.neck + 12 + Math.sin(p.pt * 9) * 2, head.userData.front + 12); g.scale.setScalar(Math.max(.25, 1 - p.k * .75)); } }
  }
  free() { this.m.root.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.dispose(); } }); this.m.print.tex.dispose(); }
}
// Draws a toy into a canvas. Toys are kept while the pet looks the same.
const shelf = new Map(), lookOf = pet => JSON.stringify([pet.style, pet.species, pet.pattern, pet.fur, pet.fur2, pet.hairColor, pet.eye, pet.outfit, pet.hair, pet.hat, pet.beard, pet.tache, pet.glasses, pet.bold, pet.face]);
const toyKeys = new WeakMap(), toyKey = pet => { let k = toyKeys.get(pet); if (!k) toyKeys.set(pet, k = lookOf(pet)); return k; };
function renderToy(kit, ctx, px, pet, p) {
  const key = toyKey(pet);
  let toy = shelf.get(key); if (toy) { shelf.delete(key); shelf.set(key, toy); } else { toy = new Toy(pet); shelf.set(key, toy); if (shelf.size > 5) { const [k, old] = shelf.entries().next().value; old.free(); shelf.delete(k); } }
  const { gl, scene, cam } = kit, size = gl.getSize(new T.Vector2()); if (size.x !== px) gl.setSize(px, px, false);
  toy.pose(p); scene.add(toy.m.root); gl.render(scene, cam); scene.remove(toy.m.root); ctx.drawImage(gl.domElement, 0, 0, px, px);
}
