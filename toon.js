// The caricature: takes the measured face, pushes whatever makes it different from an average face,
// and draws it from scratch. No part of the photo is used.
const AVERAGE = {oval: [[0.0, -0.35], [0.119, -0.347], [0.222, -0.327], [0.318, -0.288], [0.386, -0.228], [0.43, -0.152], [0.453, -0.069], [0.46, 0.034], [0.456, 0.132], [0.451, 0.234], [0.437, 0.341], [0.41, 0.453], [0.369, 0.539], [0.32, 0.599], [0.258, 0.652], [0.205, 0.688], [0.148, 0.719], [0.082, 0.741], [0.0, 0.747]], eye: {x: 0.198, w: 0.169, h: 0.054, tilt: 0.01}, brow: [[0.083, -0.11, 0.054], [0.176, -0.13, 0.034], [0.253, -0.133, 0.031], [0.313, -0.114, 0.024], [0.353, -0.081, 0.018]], nose: {w: 0.281, top: -0.026, tip: 0.208, base: 0.292, out: 0.224, bridge: 0.09}, mouth: {w: 0.365, y: 0.43, up: 0.032, low: 0.054, open: 0, smile: 0.01}};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const blend = (a, b, t) => { const A = rgbOf(a), B = rgbOf(b); return toHex(A.map((v, i) => mix(v, B[i], t))); };
// Toy paint is cleaner and a little richer than a photo.
function vivid(h, sat = 1.18, floor = 0) { const c = rgbOf(h), m = Math.max(...c), l = lum(c), k = m < floor ? floor / Math.max(m, 1) : 1; return toHex(c.map(v => clamp(l + (v - l) * sat, 0, 255) * k + (m < 8 ? floor * .5 : 0))); }

// Hair shapes for people made without a photo: how far the hair reaches along each ray, and where it starts.
function hairPreset(kind) {
  const out = [], inn = [];
  for (let k = 0; k < RAYS; k++) {
    const a = Math.abs(k > RAYS / 2 ? k - RAYS : k) / RAYS * 360, top = a < 95, long = kind === 'long' && a < 152;
    let o = top ? .8 - .17 * (a / 95) ** 2 : 0, i = top ? .5 + .02 * Math.cos(a / 15) : 0;
    if (long) { o = a < 95 ? .84 - .06 * (a / 95) : .78 + .36 * ((a - 95) / 57) ** 1.3; i = a < 95 ? .5 - .05 * (a / 95) : .45 + .32 * (a - 95) / 57; }
    if (kind === 'curly' && a < 118) { o = .88 - .1 * (a / 118); i = i || .47; }
    if (kind === 'spiky' && top) o += .05 + .07 * (k % 3 === 0);
    if (kind === 'none') o = i = 0;
    out.push(o); inn.push(i);
  }
  return { out, in: inn, low: kind === 'long' ? 1.1 : 0, rough: kind === 'curly' ? .6 : .2, area: 1 };
}

// bold: 1 is true to life, 2 is a caricature, 3 is a wild one.
function caricature(pet) {
  const f = pet.face || { ...AVERAGE, hair: null, beard: {}, color: {} }, A = AVERAGE, k = { soft: 1.2, bold: 2.2, wild: 3.6 }[pet.bold] || 2.2;
  const far = (v, a, lo = .55, hi = 1.8) => clamp(a * Math.pow(Math.max(v, 1e-3) / a, k), a * lo, a * hi), off = (v, a, lim) => a + clamp((v - a) * k, -lim, lim);
  const C = { k };
  C.oval = f.oval.map(([x, y], i) => [i % 18 ? far(x, A.oval[i][0], .7, 1.4) : 0, off(y, A.oval[i][1], .12)]);
  C.eye = { x: far(f.eye.x, A.eye.x, .8, 1.25), w: far(f.eye.w, A.eye.w, .75, 1.16), open: far(f.eye.h / f.eye.w, A.eye.h / A.eye.w, .55, 1.22), tilt: off(f.eye.tilt, A.eye.tilt, .05) };
  C.brow = f.brow.map(([x, y, t], i) => [far(x, A.brow[i][0], .7, 1.3), off(y, A.brow[i][1], .07), far(t, A.brow[i][2], .6, 1.6)]);
  C.nose = { w: far(f.nose.w, A.nose.w, .65, 1.5), top: f.nose.top, tip: off(f.nose.tip, A.nose.tip, .07), base: off(f.nose.base, A.nose.base, .07), out: far(f.nose.out, A.nose.out, .6, 1.6), bridge: far(f.nose.bridge, A.nose.bridge, .6, 1.5) };
  C.mouth = { w: far(f.mouth.w, A.mouth.w, .7, 1.4), y: off(f.mouth.y, A.mouth.y, .07), up: far(f.mouth.up, A.mouth.up, .4, 2), low: far(f.mouth.low, A.mouth.low, .4, 2), open: f.mouth.open, smile: clamp(.03 + f.mouth.smile * 1.1, .012, .09) };
  const own = pet.hair === 'own' && f.hair, h = own ? f.hair : hairPreset(pet.hair === 'own' ? 'short' : pet.hair), N = RAYS;
  // A bald head still picks up stray specks, so hair needs to cover the top and have some depth.
  let cover = 0, depth = 0; for (let i = -9; i <= 9; i++) { const j = (i + N) % N; if (h.out[j]) { cover++; depth += h.out[j] - h.in[j]; } }
  C.bald = cover < 10 || depth / cover < .085;
  const turn = own ? clamp(Math.abs(f.yaw || 0) / .35, 0, 1) : 0, even = a => a.map((v, i) => { const w = a[(N - i) % N]; return v && w ? mix(v, (v + w) / 2, turn) : turn > .5 ? 0 : v; }); // a turned head has lopsided hair: even it out
  const soft = (a, n) => { for (; n--;) a = a.map((v, i) => { const p = a[(i + N - 1) % N], q = a[(i + 1) % N]; return v && p && q ? (p + v * 2 + q) / 4 : v; }); return a; };
  // Drop lone rays that have no hair beside them.
  const keep = h.out.map((v, i) => v && (h.out[(i + 1) % N] || h.out[(i + N - 1) % N]) ? 1 : 0), side = a => a.map((v, i) => keep[i] ? v || a[(N - i) % N] : 0);
  C.hair = { out: soft(even(side(h.out)), pet.hair === 'spiky' ? 0 : 2).map(v => v && clamp(.72 + (v - .72) * mix(1, k, .5), v * .9, v * 1.22)), in: soft(even(side(h.in)), 2), low: h.low, curl: clamp((h.rough - .36) * 7, 0, 1) * (h.area > .45 || pet.hair === 'curly' ? 1 : .2), bun: pet.hair === 'bun' };
  C.hair.low = Math.max(0, ...C.hair.out.map((v, i) => -Math.cos(i / N * TAU) * v));
  const b = f.beard || {}, full = Math.min(b.chin ?? 0, b.lip ?? 0, (b.jaw ?? 0) + .05);
  C.beard = pet.beard ? full > .2 ? clamp((full - .12) * 1.6, .2, .95) : .88 : 0; C.tache = pet.tache ? 1 : 0;
  C.glasses = pet.glasses && pet.hat !== 'shades';
  const q = f.color || {}; C.skin = pet.fur; C.ink = shade(pet.fur, -.68); C.hairC = pet.hairColor; C.eyeC = vivid(pet.eye, 1.5, 78); C.browC = blend(q.brow ? blend(q.brow, pet.hairColor, C.bald ? .15 : .6) : pet.hairColor, '#1a0f0c', C.bald ? .25 : .15); C.lip = q.lip ? blend(vivid(q.lip, 1.35), pet.fur, .25) : blend(pet.fur, '#c04a55', .45); C.beardC = q.beard && b.lip > .26 ? blend(q.beard, pet.hairColor, .45) : pet.hairColor;
  C.crown = -.7 - clamp((f.oval[0][1] < A.oval[0][1] ? 1 : -1) * Math.abs(f.oval[0][1] - A.oval[0][1]) * k, -.06, .1); // top of the skull
  return C;
}

// A saved face can come from a friend's file, so copy only the numbers and colours it should have.
function cleanFace(f) {
  if (!f || typeof f !== 'object') return null;
  const num = (v, d, lim = 2) => Number.isFinite(v) ? clamp(v, -lim, lim) : d, like = (v, d) => typeof d === 'number' ? num(v, d) : Array.isArray(d) ? d.map((q, i) => like(v?.[i], q)) : Object.fromEntries(Object.entries(d).map(([k, q]) => [k, like(v?.[k], q)]));
  const zero = Array(RAYS).fill(0), o = like(f, { ...AVERAGE, hair: { out: zero, in: zero, low: 0, rough: 0, area: 0 }, beard: { chin: 0, jaw: 0, lip: 0 }, yaw: 0 }); o.color = {};
  for (const k of ['brow', 'lip', 'beard']) if (/^#[0-9a-f]{6}$/i.test(f.color?.[k])) o.color[k] = f.color[k]; return o;
}
// What a reading of a photo sets on the pet. Everything stays editable afterwards.
function petFromFace(f) {
  const b = f.beard, full = Math.min(b.chin, b.lip, b.jaw + .05);
  return { face: f, species: 'person', hair: 'own', fur: vivid(f.color.skin, 1.15), hairColor: vivid(f.color.hair, 1.15, 42), eye: f.color.eye, outfit: vivid(f.color.shirt, 1.25, 90), beard: full > .2, tache: b.lip > .26 && full < .25, glasses: f.glass.bridge > .5 && f.glass.rims > .5 };
}

/* ---------- drawing, in face units ---------- */
const smooth = (c, pts, close = true, start = true) => { const n = pts.length, at = i => pts[(i + n) % n], m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (close) { if (start) c.moveTo(...m(at(-1), at(0))); for (let i = 0; i < n; i++) c.quadraticCurveTo(...at(i), ...m(at(i), at(i + 1))); c.closePath(); } else { if (start) c.moveTo(...pts[0]); for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(...pts[i], ...(i === n - 2 ? pts[n - 1] : m(pts[i], pts[i + 1]))); } };
const mirror = pts => [...pts, ...[...pts].reverse().filter(p => p[0] > .001).map(([x, y]) => [-x, y])];
// Head outline: the measured jaw and cheeks below, a round skull above.
function headOutline(C) {
  const low = C.oval.slice(6), [wx, wy] = low[0], dome = []; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI / 2; dome.push([Math.sin(a) ** .8 * wx * 1.04, wy + Math.cos(a) ** .88 * (C.crown - wy)]); }
  return mirror([...dome, ...low]);
}
const ray = (k, r) => { const a = k / RAYS * TAU; return [Math.sin(a) * r, -Math.cos(a) * r]; };
// Runs of neighbouring rays that have hair, in order round the head.
function hairRun(C) { const N = RAYS, o = C.hair.out; let a = 0, b = 0; while (a > -N / 2 && o[(a - 1 + N) % N]) a--; while (b < N / 2 && o[(b + 1) % N]) b++; const r = []; for (let i = a; i <= b; i++) r.push((i + N) % N); return r; }

function paintEyes(c, C, p, o) {
  const big = o.big, ew = C.eye.w * big, kind0 = p.eye, lid = clamp(C.eye.open / .32, .6, 1.4);
  for (const s of [-1, 1]) {
    const kind = kind0 === 'wink' ? (s > 0 ? 'happy' : 'open') : kind0;
    c.save(); c.translate(s * C.eye.x * mix(1, 1.06, big - 1), o.eyeY || 0); c.scale(s, 1); c.rotate(-C.eye.tilt * 4.2); c.lineCap = c.lineJoin = 'round';
    const arc = up => { c.beginPath(); c.moveTo(-ew * .5, 0); c.quadraticCurveTo(0, up, ew * .5, 0); c.strokeStyle = o.lash; c.lineWidth = .028; c.stroke(); };
    if (kind === 'closed' || kind === 'blink') arc(ew * .42); else if (kind === 'happy' && o.squint) arc(-ew * .62);
    else if (o.dot && !['dizzy', 'heart'].includes(kind)) { const h = ew * .4 * clamp(lid, .75, 1.25) * (kind === 'wide' ? 1.3 : 1); ell(c, 0, 0, ew * .31, h); paint(c, blend(C.eyeC, '#120a0c', .72)); ell(c, ew * .1 * s, -h * .38, ew * .1); paint(c, '#fff'); }
    else if (kind === 'dizzy') { c.beginPath(); for (let a = 0; a < 11; a += .3) c.lineTo(Math.cos(a + p.pt * 9) * a * .0085, Math.sin(a + p.pt * 9) * a * .0085); c.strokeStyle = o.lash; c.lineWidth = .02; c.stroke(); }
    else if (kind === 'heart') { heart(c, 0, 0, .1); paint(c, '#e5264a'); }
    else {
      const h = ew * .36 * lid * (kind === 'wide' ? 1.35 : kind === 'happy' ? .82 : 1), up = h * 1.12, dn = h * .88;
      const shape = () => { c.beginPath(); c.moveTo(-ew * .54, h * .12); c.bezierCurveTo(-ew * .34, -up * 1.2, ew * .22, -up * 1.35, ew * .54, -h * .06); c.bezierCurveTo(ew * .3, dn * 1.15, -ew * .3, dn * 1.2, -ew * .54, h * .12); };
      shape(); c.fillStyle = '#fffdf8'; c.fill(); c.save(); shape(); c.clip();
      const r = ew * .33, ix = (p.lx || 0) * s * ew * .12, iy = (p.ly || 0) * h * .25 - h * .03; ell(c, ix, iy, r); paint(c, C.eyeC); ell(c, ix, iy + r * .35, r * .72, r * .5); paint(c, shade(C.eyeC, .28)); ell(c, ix, iy, r * .55); paint(c, '#140c0c'); ell(c, ix, iy, r); paint(c, null, shade(C.eyeC, -.55), .012);
      ell(c, ix + r * .32 * s, iy - r * .38, r * .28); paint(c, '#fff'); ell(c, ix - r * .35 * s, iy + r * .42, r * .13); paint(c, 'rgba(255,255,255,.8)');
      c.fillStyle = 'rgba(40,10,30,.16)'; c.fillRect(-ew, -up * 1.4, ew * 2, up * .62); c.restore();
      c.beginPath(); c.moveTo(-ew * .54, h * .12); c.bezierCurveTo(-ew * .34, -up * 1.2, ew * .22, -up * 1.35, ew * .57, -h * .1); c.strokeStyle = o.lash; c.lineWidth = .026; c.stroke();
      if (lid < 1.02) { c.beginPath(); c.moveTo(-ew * .4, -up * 1.02); c.quadraticCurveTo(0, -up * 1.62, ew * .5, -up * .78); c.strokeStyle = o.fold; c.lineWidth = .012; c.stroke(); } // heavier lid
    }
    c.restore();
  }
}
function paintBrows(c, C, p, o) {
  const lift = { wide: -.05, happy: -.03, closed: .02, blink: .01, heart: -.03 }[p.eye] || 0, rise = o.rise + lift;
  for (const s of [-1, 1]) { const top = [], low = []; C.brow.forEach(([x, y, t], i) => { const T = t * o.thick * [.8, 1.12, 1.1, .95, .5][i]; top.push([s * x, y + rise - T * .5]); low.unshift([s * x, y + rise + T * .5]); }); c.beginPath(); smooth(c, [...top, ...low]); c.fillStyle = C.browC; c.fill(); }
}
function paintMouth(c, C, p, o) {
  const m = C.mouth, w = m.w / 2, y = m.y, s = m.smile, jaw = p.jaw || 0, grin = m.open > .025 && jaw < .15 || (p.eye === 'happy' && jaw < .15); c.lineCap = c.lineJoin = 'round';
  const up = m.up * .8, low = m.low * .8;
  if (jaw > .15 || grin) {
    const d = jaw > .15 ? .05 + jaw * .13 : .045 + Math.max(m.open, .03) * .7, hole = () => { c.beginPath(); c.moveTo(-w, y - s); c.quadraticCurveTo(0, y + s * .5, w, y - s); c.bezierCurveTo(w * .72, y + d + s * .4, -w * .72, y + d + s * .4, -w, y - s); c.closePath(); };
    c.save(); c.beginPath(); c.moveTo(-w * 1.03, y - s); c.quadraticCurveTo(-w * .3, y - up - s * .1, 0, y - up * .7 + s * .15); c.quadraticCurveTo(w * .3, y - up - s * .1, w * 1.03, y - s); c.bezierCurveTo(w * .76, y + d + s * .4 + low * 1.25, -w * .76, y + d + s * .4 + low * 1.25, -w * 1.03, y - s); c.fillStyle = C.lip; c.fill(); c.restore();
    hole(); c.fillStyle = '#5e1226'; c.fill(); c.save(); hole(); c.clip();
    c.beginPath(); c.moveTo(-w, y - s - .02); c.quadraticCurveTo(0, y + s * .5 - .02, w, y - s - .02); c.lineTo(w * .9, y - s + d * .5); c.quadraticCurveTo(0, y + s * .5 + d * (jaw > .15 ? .32 : .72), -w * .9, y - s + d * .5); c.fillStyle = '#fffdf8'; c.fill();
    if (jaw > .15) { ell(c, 0, y + d * .95, w * .5, d * .35); paint(c, '#ff7d92'); } c.restore();
  } else {
    c.beginPath(); c.moveTo(-w, y - s); c.quadraticCurveTo(-w * .35, y - up * 1.3 + s * .2, 0, y - up * .7 + s * .35); c.quadraticCurveTo(w * .35, y - up * 1.3 + s * .2, w, y - s); c.quadraticCurveTo(0, y + low * 2 + s, -w, y - s); c.fillStyle = C.lip; c.fill();
    c.beginPath(); c.moveTo(-w * 1.04, y - s * 1.15); c.quadraticCurveTo(0, y + s * 1.25, w * 1.04, y - s * 1.15); c.strokeStyle = blend(C.lip, '#3a0d16', .7); c.lineWidth = o.plain ? .04 : .018; c.stroke();
  }
}
function beardPath(C) { // from the sideburns, under the cheeks, round the mouth and back along the jaw
  const o = C.oval, m = C.mouth, side = [[o[8][0] * .99, .02], [o[8][0] * .9, .16], [mix(o[10][0], m.w / 2, .45), mix(.25, m.y, .55)], [m.w * .48, C.nose.base + .05], [0, C.nose.base + .035]];
  return [side, o.slice(8)];
}
function paintBeard(c, C, full) {
  if (C.beard) { const [inner, jaw] = beardPath(C), R = [...inner.slice(0, -1).reverse(), ...jaw.slice(0, -1)], all = [...inner.slice(-1), ...R, jaw.at(-1), ...[...R].reverse().map(([x, y]) => [-x, y])]; c.save(); c.globalAlpha = full ? Math.max(.9, C.beard) : clamp(C.beard, .16, .96); c.beginPath(); smooth(c, all); c.fillStyle = C.beardC; c.fill(); c.restore(); }
  if (C.tache) { const w = C.mouth.w * .6, t = C.nose.base + .02, b = C.mouth.y - C.mouth.up * .2 - C.mouth.smile * .2; c.beginPath(); c.moveTo(0, t + .012); c.bezierCurveTo(w * .35, t - .035, w * .8, t + .03, w, b + .025); c.bezierCurveTo(w * .7, b + .01, w * .3, b + .03, 0, b - .006); c.bezierCurveTo(-w * .3, b + .03, -w * .7, b + .01, -w, b + .025); c.bezierCurveTo(-w * .8, t + .03, -w * .35, t - .035, 0, t + .012); c.fillStyle = C.beardC; c.fill(); }
}
function paintGlasses(c, C, o) { const rx = C.eye.w * o.big * .78, ry = rx * .84, x = C.eye.x * 1.06; c.lineWidth = .034; c.strokeStyle = '#22161c'; for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * x - rx, -ry + .01, rx * 2, ry * 2, rx * .62); c.fillStyle = 'rgba(255,255,255,.16)'; c.fill(); c.stroke(); } c.beginPath(); c.moveTo(-x + rx, -.01); c.quadraticCurveTo(0, -.05, x - rx, -.01); c.stroke(); }

// The painted face. Used flat for the cartoons and printed onto the toys.
function paintFace(c, C, p, o = {}) {
  o = { big: 1.5, thick: 1.15, rise: -.045, lash: blend(C.ink, '#1a0c10', .6), fold: shade(C.skin, -.35), nose: 1, squint: 0, cheeks: .3, ...o };
  for (const s of [-1, 1]) { ell(c, s * C.eye.x * 1.42, C.nose.tip + .03, .085, .06); paint(c, `rgba(240,70,90,${o.cheeks})`); }
  paintBeard(c, C, o.solid);
  if (C.mouth.smile > .046 && !o.plain) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * C.nose.w * .58, C.nose.base - .03); c.quadraticCurveTo(s * C.mouth.w * .68, C.nose.base + .03, s * C.mouth.w * .64, C.mouth.y); c.strokeStyle = o.fold; c.lineWidth = .012; c.lineCap = 'round'; c.stroke(); } // smile lines
  paintMouth(c, C, p, o); if (C.tache || C.beard) { c.save(); paintBeard(c, { ...C, beard: 0 }); c.restore(); }
  paintEyes(c, C, p, o); paintBrows(c, C, p, o);
  if (o.nose) {
    const n = C.nose, w = n.w / 2, y = n.base - .01; c.lineCap = 'round'; c.strokeStyle = C.ink; c.lineWidth = .02;
    c.save(); ell(c, 0, n.tip + .005, w * .78, (n.base - n.tip) * .75); c.fillStyle = shade(C.skin, o.plain ? -.18 : -.07); c.fill(); c.restore();
    if (!o.plain) c.beginPath(), c.moveTo(-w * .95, y - .045), c.quadraticCurveTo(-w * 1.1, y + .012, -w * .55, y), c.quadraticCurveTo(0, y + .05, w * .55, y), c.quadraticCurveTo(w * 1.1, y + .012, w * .95, y - .045), c.stroke();
    if (!o.plain) ell(c, -w * .1, n.tip - .01, w * .24, w * .17), paint(c, 'rgba(255,255,255,.35)');
  }
  if (C.glasses && !o.noGlasses) paintGlasses(c, C, o);
}

const hairTips = (C, run) => run.map((j, i) => ray(j, C.hair.out[j] * (C.hair.curl > .4 ? 1 + .045 * (i % 2 ? 1 : -1) : 1)));
function frontHair(c, C, run, tips, lw) { // between the outline and the hairline
  if (!run.length) return; const hi = shade(C.hairC, .2), hink = blend(shade(C.hairC, -.5), '#120a0c', .4);
    const inn = run.map(j => ray(j, C.hair.in[j])); c.beginPath(); c.moveTo(...tips[0]); smooth(c, tips, false, false); c.lineTo(...inn.at(-1)); smooth(c, [...inn].reverse(), false, false); c.closePath(); paint(c, C.hairC, hink, lw);
    c.save(); c.clip(); c.strokeStyle = hi; c.lineWidth = .035; const n = run.length;
    if (C.hair.curl > .4) { c.lineWidth = .022; for (let i = 1; i < n - 1; i++) for (const t of [.3, .72]) { const j = run[i], r = mix(C.hair.in[j], C.hair.out[j], t + (i % 2) * .14), [x, y] = ray(j, r); c.beginPath(); c.arc(x, y, .04, i, i + 4); c.strokeStyle = i % 2 ? hi : hink; c.stroke(); } }
    else for (let i = 2; i < n - 2; i += 2) { const j = run[i], a = C.hair.in[j], b = C.hair.out[j]; c.beginPath(); c.moveTo(...ray(j, mix(a, b, .2))); c.quadraticCurveTo(...ray(j + .35, mix(a, b, .5)), ...ray(j + .2, mix(a, b, .78))); c.globalAlpha = .55; c.stroke(); c.globalAlpha = 1; }
    c.restore();
}
// The whole drawn head, for the flat styles. back = only what hangs behind the body.
const toonCache = new WeakMap();
const toonOf = pet => { let C = toonCache.get(pet); if (!C) toonCache.set(pet, C = caricature(pet)); return C; };
const toonTop = (C, k = 82) => -70 - C.oval[18][1] * k + (C.crown - (C.bald ? 0 : Math.max(0, (C.hair.out[0] || .75) + C.crown) * .7)) * k; // where a hat sits
function drawToonHead(c, C, p, part, k = 82, lineW = 4, o = {}) {
  c.save(); c.translate(0, -76 - C.oval[18][1] * k + 6); c.scale(k, k); const ink = C.ink, lw = lineW / k, hink = blend(shade(C.hairC, -.5), '#120a0c', .4); c.lineJoin = c.lineCap = 'round';
  const run = C.bald ? [] : hairRun(C), long = C.hair.low > .5, tips = hairTips(C, run);
  if (part === 'back') { if (long && run.length) { c.beginPath(); smooth(c, [...tips, [0, C.hair.low * .9]]); paint(c, shade(C.hairC, -.22), hink, lw); } c.restore(); return; }
  if (run.length && !long) { c.beginPath(); smooth(c, [...tips, [0, 0]]); paint(c, shade(C.hairC, -.2), hink, lw); }
  if (C.hair.bun && run.length) { ell(c, 0, -.86, .2); paint(c, C.hairC, hink, lw); }
  const head = headOutline(C), ear = C.oval[8][0];
  for (const s of [-1, 1]) { ell(c, s * (ear + .035), .11, .085, .13, s * .15); paint(c, C.skin, ink, lw); ell(c, s * (ear + .045), .115, .035, .07, s * .15); paint(c, shade(C.skin, -.18)); }
  c.beginPath(); smooth(c, head); paint(c, C.skin, ink, lw);
  c.save(); c.beginPath(); smooth(c, head); c.clip(); c.fillStyle = 'rgba(90,10,50,.1)'; c.beginPath(); c.rect(-2, -2, 4, 4); ell2(c, -.07, -.1, C.oval[8][0] * 1.02, .88); c.fill('evenodd'); if (C.bald) { ell(c, -.16, C.crown * .76, .13, .07, -.35); paint(c, 'rgba(255,255,255,.4)'); }
  paintFace(c, C, p, { noGlasses: 1, ...o }); c.restore();
  frontHair(c, C, run, tips, lw);
  if (C.glasses) paintGlasses(c, C, { big: o.big || 1.5 });
  c.restore();
}
const ell2 = (c, x, y, rx, ry) => c.ellipse(x, y, rx, ry, 0, 0, TAU);
