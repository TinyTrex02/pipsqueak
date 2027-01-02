// Reads a photo the way a caricature artist does: it measures the face, the hair outline and the
// colours, then the photo is done with. Everything runs in this browser.
// Lengths are in "faces": 1 = sqrt(face width x face height). x is right, y is down, (0,0) is between the eyes.
const FACE_DIR = 'vendor/face/', RAYS = 48;
const OVAL_R = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152];
const OVAL_L = [10, 109, 67, 103, 54, 21, 162, 127, 234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152];
const BROW_R = [[336, 285], [296, 295], [334, 282], [293, 283], [300, 276]], BROW_L = [[107, 55], [66, 65], [105, 52], [63, 53], [70, 46]]; // inner to outer, [top, bottom]

let faceKit;
const loadFaceKit = () => faceKit ??= (async () => {
  const at = f => new URL(FACE_DIR + f, document.baseURI).href;
  const { FaceLandmarker, ImageSegmenter, FilesetResolver } = await import(at('vision_bundle.js'));
  const bytes = async f => { const r = await fetch(at(f)); if (!r.ok) throw new Error(f + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); };
  const [files, a, b] = await Promise.all([FilesetResolver.forVisionTasks(at('').replace(/\/$/, '')), bytes('face_landmarker.bin'), bytes('hair_segmenter.bin')]);
  const face = await FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: a, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 4, outputFacialTransformationMatrixes: true, minFaceDetectionConfidence: .4 });
  const hair = await ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetBuffer: b, delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false });
  return { face, hair };
})().catch(e => { faceKit = null; throw e; });

const median = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
const toHex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

// Returns null when there is no human face, for example in a photo of a pet.
async function readFace(photo) {
  const kit = await loadFaceKit(), W = photo.width, H = photo.height;
  const found = kit.face.detect(photo).faceLandmarks; if (!found.length) return null;
  const big = f => Math.hypot((f[10].x - f[152].x) * W, (f[10].y - f[152].y) * H), first = found.sort((a, b) => big(b) - big(a))[0];
  // Cut out the head, turned so the eyes are level, and measure again at full size.
  const q = 640, px = i => [first[i].x * W, first[i].y * H], [ax, ay] = px(33), [bx, by] = px(263), roll = Math.atan2(by - ay, bx - ax), cx = (ax + bx) / 2, cy = (ay + by) / 2, z = q / (big(first) * 3.1);
  const cut = mk(q), c = cut.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#808080'; c.fillRect(0, 0, q, q);
  c.translate(q / 2, q * .42); c.scale(z, z); c.rotate(-roll); c.translate(-cx, -cy); c.imageSmoothingQuality = 'high'; c.drawImage(photo, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0);
  const r = kit.face.detect(cut), mid = f => Math.hypot(f[168].x - .5, f[168].y - .42), n = r.faceLandmarks.map((f, i) => i).sort((a, b) => mid(r.faceLandmarks[a]) - mid(r.faceLandmarks[b]))[0]; if (n === undefined) return null;
  const L = r.faceLandmarks[n], m = r.facialTransformationMatrixes[n].data;
  const img = c.getImageData(0, 0, q, q).data, rgb = (x, y) => { const i = (Math.max(0, Math.min(q - 1, y | 0)) * q + Math.max(0, Math.min(q - 1, x | 0))) * 4; return [img[i], img[i + 1], img[i + 2]]; };
  const patch = (x, y, rad, test) => { const a = []; for (let j = -rad; j <= rad; j += Math.max(1, rad / 6)) for (let i = -rad; i <= rad; i += Math.max(1, rad / 6)) if (i * i + j * j <= rad * rad) { const v = rgb(x + i, y + j); if (!test || test(v, i, j)) a.push(v); } return a; };
  const tone = a => [0, 1, 2].map(k => median(a.map(v => v[k])));
  const I = i => [L[i].x * q, L[i].y * q];

  // Turn the head back to face us, so a slight side view still measures right.
  const eye = [33, 133, 362, 263].reduce((s, i) => [s[0] + L[i].x * q / 4, s[1] + L[i].y * q / 4, s[2] + L[i].z * q / 4], [0, 0, 0]);
  const P3 = i => { const v = [L[i].x * q - eye[0], -(L[i].y * q - eye[1]), -(L[i].z * q - eye[2])]; return [0, 1, 2].map(k => m[k * 4] * v[0] + m[k * 4 + 1] * v[1] + m[k * 4 + 2] * v[2]); };
  const D = (a, b) => Math.hypot(...P3(a).slice(0, 2).map((v, k) => v - P3(b)[k])), U = Math.sqrt(D(234, 454) * D(10, 152));
  const mid0 = (P3(168)[0] + P3(152)[0] + P3(10)[0]) / 3, P = i => { const v = P3(i); return [(v[0] - mid0) / U, -v[1] / U, v[2] / U]; };
  const both = (a, b) => { const l = P(a), s = P(b); return [(s[0] - l[0]) / 2, (s[1] + l[1]) / 2, (s[2] + l[2]) / 2]; }; // a on the left, b on the right

  const oval = OVAL_R.map((i, k) => both(OVAL_L[k], i).slice(0, 2));
  const [inner, outer] = [both(133, 362), both(33, 263)], [lidT, lidB] = [both(159, 386), both(145, 374)];
  const brow = BROW_R.map(([t, b], k) => { const T = both(BROW_L[k][0], t), B = both(BROW_L[k][1], b); return [(T[0] + B[0]) / 2, (T[1] + B[1]) / 2, B[1] - T[1]]; });
  const nose = { w: both(129, 358)[0] * 2, top: P(168)[1], tip: P(4)[1], base: P(2)[1], out: P(4)[2] - both(205, 425)[2], bridge: both(193, 417)[0] * 2 };
  const corner = both(61, 291), mouth = { w: corner[0] * 2, y: (P(13)[1] + P(14)[1]) / 2, up: P(13)[1] - P(0)[1], low: P(17)[1] - P(14)[1], open: P(14)[1] - P(13)[1], smile: (P(13)[1] + P(14)[1]) / 2 - corner[1] };

  // Colours. Skin is the brighter half of the cheeks and forehead, so shade does not muddy it.
  const u = U * .05, cheeks = [50, 280, 205, 425, 151, 9].flatMap(i => patch(...I(i), u)).sort((a, b) => lum(a) - lum(b)), skin = tone(cheeks.slice(cheeks.length * .45)), flat = tone(cheeks), Ls = lum(flat);
  const iris = [[468, 469], [473, 474]].flatMap(([k, e]) => { const [x, y] = I(k), rad = Math.hypot(I(e)[0] - x, I(e)[1] - y); return patch(x, y, rad * .85, (v, i, j) => Math.hypot(i, j) > rad * .45 && j > -rad * .4 && lum(v) < 190); });
  const browC = [105, 334, 66, 296].flatMap((i, k) => { const [x, y] = I(i), [X, Y] = I([52, 282, 65, 295][k]); return patch((x + X) / 2, (y + Y) / 2, U * .016); });
  const lip = [[0, 13], [14, 17]].flatMap(([a, b]) => patch((I(a)[0] + I(b)[0]) / 2, (I(a)[1] + I(b)[1]) / 2, U * .018));
  const neck = []; for (let x = -1; x <= 1; x += .1) for (let y = .95; y < 1.25; y += .05) if (Math.abs(x) > .25) neck.push(rgb(I(152)[0] + x * U * .8, I(152)[1] + (y - .55) * U));

  // Hair outline: how far the hair reaches, and where it starts, along rays around the face.
  let mask, mw, mh; const seg = kit.hair.segment(cut); { const k = seg.confidenceMasks.at(-1); mask = k.getAsFloat32Array().slice(); mw = k.width; mh = k.height; seg.close(); }
  const isHair = (x, y) => x >= 0 && y >= 0 && x < q && y < q && mask[(y * mh / q | 0) * mw + (x * mw / q | 0)] > .5;
  const [fx, fy] = [(I(33)[0] + I(263)[0]) / 2, (I(33)[1] + I(263)[1]) / 2], out = [], inn = [], tones = []; let rough = 0, rn = 0;
  for (let k = 0; k < RAYS; k++) {
    const a = k / RAYS * TAU, dx = Math.sin(a), dy = -Math.cos(a); let lo = 0, hi = 0, gap = 0; // 0 is straight up, clockwise
    for (let s = .2; s < 1.9; s += .012) { const x = fx + dx * s * U, y = fy + dy * s * U; if (isHair(x, y)) { if (!lo) lo = s; hi = s; gap = 0; if (k % 2 === 0) tones.push(rgb(x, y)); } else if (lo && (gap += .012) > .12) break; }
    if (hi - lo < .03) lo = hi = 0; out.push(+hi.toFixed(3)); inn.push(+lo.toFixed(3));
  }
  for (let y = 2; y < q - 2; y += 3) for (let x = 2; x < q - 2; x += 3) if (isHair(x, y)) { const l = lum(rgb(x, y)); rough += Math.abs(lum(rgb(x + 2, y)) - l) + Math.abs(lum(rgb(x, y + 2)) - l); rn++; }
  tones.sort((a, b) => lum(a) - lum(b)); const hairTone = tones.length ? tone(tones.slice(tones.length * .35, tones.length * .85)) : tone(browC);
  const low = Math.max(0, ...out.map((s, k) => -Math.cos(k / RAYS * TAU) * s)); // how far down the hair hangs
  rough = rn ? rough / rn / (lum(hairTone) + 18) : 0;

  // Beard and moustache: how much darker than the cheeks each part is.
  const dark = (...at) => 1 - lum(tone(at.flatMap(([x, y]) => patch(x, y, U * .025)))) / Ls, between = (a, b, t) => [0, 1].map(k => I(a)[k] * (1 - t) + I(b)[k] * t);
  const beard = { chin: dark(I(199), between(17, 152, .55)), jaw: dark(between(61, 172, .55), between(291, 397, .55), between(61, 136, .6), between(291, 365, .6)), lip: dark(I(165), I(391), between(2, 0, .5)) };
  const beardTone = tone([165, 391, 199].flatMap(i => patch(...I(i), U * .02)));
  // Glasses: a hard dark or bright line across the bridge of the nose and under both eyes.
  const edge = (x, y0, y1) => { let e = 0; for (let y = y0; y < y1; y++) e = Math.max(e, Math.abs(lum(rgb(x, y + 2)) - lum(rgb(x, y - 2)))); return e / Ls; };
  const bridge = median([-3, -1, 0, 1, 3].map(d => edge(I(168)[0] + d, I(168)[1] - U * .05, I(197)[1]))), rims = Math.min(...[[145, 50], [374, 280]].map(([a, b]) => edge(I(a)[0], I(a)[1] + U * .05, I(a)[1] + U * .2)));

  return {
    v: 1, oval, eye: { x: (inner[0] + outer[0]) / 2, w: outer[0] - inner[0], h: lidB[1] - lidT[1], tilt: inner[1] - outer[1] }, brow, browDark: 1 - lum(tone(browC)) / Ls, nose, mouth,
    hair: { out, in: inn, low, rough, area: rn * 9 / (U * U) }, beard, glass: { bridge, rims }, yaw: Math.atan2(m[8], m[10]),
    color: { skin: toHex(skin), hair: toHex(hairTone), eye: toHex(iris.length ? tone(iris) : [60, 40, 30]), brow: toHex(tone(browC)), lip: toHex(tone(lip)), beard: toHex(beardTone), shirt: toHex(tone(neck)) }, cut,
  };
}
