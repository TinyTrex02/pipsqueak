// The character: what a pet is, how it is drawn, and how each animation poses it.
// Rig units: feet at (0,0), up is negative, a standing pet is about 190 tall.
const BOX = 300, OX = 150, OY = 262, TAU = Math.PI * 2;

const CHOICES = {
  style: { bobble: 'Bobblehead', cartoon: 'Cartoon', pixel: 'Pixel', comic: 'Comic', jelly: 'Jelly' },
  species: { cat: 'Cat', dog: 'Dog', bunny: 'Bunny', bear: 'Bear', person: 'Person' },
  pattern: { none: 'Plain', patch: 'Eye patch', blaze: 'Blaze', stripes: 'Stripes', spots: 'Spots' },
  hair: { none: 'None', short: 'Short', long: 'Long', curly: 'Curly', bun: 'Bun', spiky: 'Spiky' },
  hat: { none: 'None', party: 'Party hat', crown: 'Crown', beanie: 'Beanie', bow: 'Bow', shades: 'Shades', phones: 'Headphones' },
  freq: { always: 'Stays all day', often: 'Every few minutes', some: 'A few times an hour', rare: 'Once in a while' },
  size: { s: 'Small', m: 'Medium', l: 'Large' },
};
const TRICKS = {
  wave: 'Wave', dance: 'Dance', flip: 'Backflip', nap: 'Nap', zoom: 'Zoomies', skate: 'Skateboard',
  balloon: 'Balloon ride', snack: 'Snack', peek: 'Peekaboo', sneeze: 'Sneeze', type: 'Tiny laptop', chase: 'Chase cursor',
};
const SAMPLE = {
  name: 'Biscuit', style: 'cartoon', species: 'cat', fur: '#f59a3c', fur2: '#fff1dc', pattern: 'stripes', eye: '#2b1420',
  hair: 'short', hairColor: '#4a2c1d', beard: false, glasses: false, outfit: '#2f5bff', hat: 'none', head: '',
  tricks: Object.keys(TRICKS), freq: 'often', size: 'm', lines: ['You got this!', 'Is it snack o’clock?'],
  birthday: '', water: false, stretch: false,
};

// Accepts anything (a saved pet, a friend's file, Claude's answer) and returns a safe pet.
function cleanPet(o, base = SAMPLE) {
  const p = { ...base };
  if (!o || typeof o !== 'object') return p;
  for (const k in CHOICES) if (Object.hasOwn(CHOICES[k], o[k])) p[k] = o[k];
  for (const k of ['fur', 'fur2', 'eye', 'hairColor', 'outfit']) if (/^#[0-9a-f]{6}$/i.test(o[k])) p[k] = o[k];
  for (const k of ['beard', 'glasses', 'water', 'stretch']) if (typeof o[k] === 'boolean') p[k] = o[k];
  if (typeof o.name === 'string') p.name = o.name.slice(0, 24);
  if (typeof o.head === 'string' && (o.head === '' || /^data:image\/(png|webp|jpeg);base64,[\w+/=]+$/.test(o.head)) && o.head.length < 2e6) p.head = o.head;
  if (Array.isArray(o.tricks)) p.tricks = Object.keys(TRICKS).filter(k => o.tricks.includes(k));
  if (Array.isArray(o.lines)) p.lines = o.lines.filter(s => typeof s === 'string' && s.trim()).slice(0, 12).map(s => s.slice(0, 80));
  if (o.birthday === '' || /^\d\d-\d\d$/.test(o.birthday)) p.birthday = o.birthday;
  return p;
}

const mk = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function shade(hex, k) { // k<0 darker, k>0 lighter
  const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k);
  return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join('');
}

// Load events, not img.decode(): decode can wait forever while the window is hidden.
const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src; });

// Photo head: keep the picture, plus a posterised version for the comic style.
async function loadHead(pet) {
  if (!pet.head) return null;
  const img = await loadImage(pet.head);
  const plain = mk(256), a = plain.getContext('2d'); a.drawImage(img, 0, 0, 256, 256);
  const row = a.getImageData(0, 184, 256, 1).data, on = [...Array(256).keys()].filter(i => row[i * 4 + 3] > 128); // how wide the head is at the mouth
  const comic = mk(256), b = comic.getContext('2d'); b.drawImage(plain, 0, 0);
  const d = b.getImageData(0, 0, 256, 256), px = d.data, tones = [], hist = new Array(256).fill(0); let n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { hist[px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11 | 0]++; n++; }
  for (let v = 0, c = 0; v < 256; v++) { c += hist[v]; while (tones.length < 3 && c >= n * [.18, .45, .75][tones.length]) tones.push(v); }
  const inks = ['#2b1420', '#d6300f', '#ffb03a', '#fff3d9'].map(h => parseInt(h.slice(1), 16));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = (y * 256 + x) * 4, l = px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11;
    let k = tones.findIndex(v => l < v); if (k < 0) k = 3;
    if (k === 1 && ((x % 8) - 4) ** 2 + ((y % 8) - 4) ** 2 < 5) k = 2; // halftone dots
    px[i] = inks[k] >> 16; px[i + 1] = inks[k] >> 8 & 255; px[i + 2] = inks[k] & 255;
  }
  b.putImageData(d, 0, 0);
  plain.gap = comic.gap = on.length ? [on[0] / 256, on.at(-1) / 256] : [.25, .75];
  return { plain, comic };
}

/* ---------- drawing ---------- */
const ell = (c, x, y, rx, ry = rx, r = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(rx, .1), Math.max(ry, .1), r, 0, TAU); };
const paint = (c, fill, ink, w = 4) => { if (fill) { c.fillStyle = fill; c.fill(); } if (ink) { c.strokeStyle = ink; c.lineWidth = w; c.stroke(); } };
const line = (c, pts, ink, w) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.strokeStyle = ink; c.lineWidth = w; c.stroke(); };
const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); };
function heart(c, x, y, s) {
  c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.6, y - s * .2, x - s * .7, y - s * 1.2, x, y - s * .4);
  c.bezierCurveTo(x + s * .7, y - s * 1.2, x + s * 1.6, y - s * .2, x, y + s);
}

function drawEyes(c, pet, p, ink, y = -118) {
  const kind = p.eye;
  for (const s of [-1, 1]) {
    const x = s * 21 + p.lx * 4, yy = y + p.ly * 3, k = kind === 'wink' ? (s > 0 ? 'happy' : 'open') : kind;
    c.lineCap = 'round';
    if (k === 'closed' || k === 'blink') { c.beginPath(); c.arc(x, yy - 3, 8, .3, Math.PI - .3); paint(c, null, ink); }
    else if (k === 'happy') { c.beginPath(); c.arc(x, yy + 4, 8, Math.PI + .3, -.3); paint(c, null, ink, 4.5); }
    else if (k === 'dizzy') { line(c, [[x - 6, yy - 6], [x + 6, yy + 6]], ink, 4); line(c, [[x + 6, yy - 6], [x - 6, yy + 6]], ink, 4); }
    else if (k === 'heart') { heart(c, x, yy, 10); paint(c, '#e5264a'); }
    else {
      const w = k === 'wide' ? 1.3 : 1;
      ell(c, x, yy, 8.5 * w, 10.5 * w); paint(c, pet.eye);
      ell(c, x + 3, yy - 4 * w, 3.4 * w); paint(c, '#fff'); ell(c, x - 3, yy + 4 * w, 1.6 * w); paint(c, '#fff');
    }
  }
}
function drawMouth(c, p, ink, y) {
  c.lineCap = 'round';
  if (p.jaw > .1) { ell(c, 0, y + 5, 7 + p.jaw * 2, 3 + p.jaw * 8); paint(c, '#7c1530', ink, 3); ell(c, 0, y + 7 + p.jaw * 5, 4.5, 2 + p.jaw * 2); paint(c, '#ff7d92'); }
  else { c.beginPath(); c.arc(-6, y, 6, 0, Math.PI); paint(c, null, ink, 3.2); c.beginPath(); c.arc(6, y, 6, 0, Math.PI); paint(c, null, ink, 3.2); }
}
function drawEars(c, pet, p, ink) {
  const f = pet.fur, flop = Math.sin(p.pt * 7) * (p.legs !== null ? .12 : .03);
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    if (pet.species === 'cat') { poly(c, [[14, -164], [47, -190], [54, -136]]); c.lineJoin = 'round'; paint(c, f, ink); poly(c, [[26, -163], [43, -177], [47, -147]]); paint(c, '#ff9fae'); }
    if (pet.species === 'dog') { c.translate(44, -154); c.rotate(-.35 + flop); ell(c, 8, 24, 15, 31); paint(c, pet.pattern === 'none' ? shade(f, -.22) : shade(f, -.3), ink); }
    if (pet.species === 'bunny') { c.translate(20, -162); c.rotate(.18 + flop); ell(c, 0, -27, 13, 36); paint(c, f, ink); ell(c, 0, -25, 6, 25); paint(c, '#ffb3c0'); }
    if (pet.species === 'bear') { ell(c, 40, -160, 17); paint(c, f, ink); ell(c, 40, -159, 9); paint(c, shade(f, -.2)); }
    if (pet.species === 'person') { ell(c, 50, -116, 9, 11); paint(c, f, ink); }
    c.restore();
  }
}
function drawCartoonHead(c, pet, p, part) { // part 'back' draws only the long hair that hangs behind the body
  const f = pet.fur, ink = shade(f, -.72), human = pet.species === 'person', hc = pet.hairColor, hink = shade(hc, -.55);
  const rx = human ? 50 : 56, ry = 49;
  if (human) {
    if (part === 'back') { c.beginPath(); c.moveTo(-54, -130); c.bezierCurveTo(-62, -200, 62, -200, 54, -130); c.quadraticCurveTo(64, -80, 50, -62); c.lineTo(-50, -62); c.quadraticCurveTo(-64, -80, -54, -130); paint(c, hc, hink); return; }
    if (pet.hair === 'bun') { ell(c, 0, -180, 20); paint(c, hc, hink); }
    if (pet.hair === 'curly') for (let i = 0; i < 11; i++) { const a = Math.PI * (.92 + i * .116); ell(c, Math.cos(a) * 50, -122 + Math.sin(a) * 48, 17); paint(c, hc, hink); }
  }
  if (pet.species !== 'dog') drawEars(c, pet, p, ink);
  ell(c, 0, -122, rx, ry); paint(c, f, ink);
  c.save(); ell(c, 0, -122, rx - 2, ry - 2); c.clip();
  if (human) {
    if (pet.beard) { c.beginPath(); c.moveTo(-60, -112); c.quadraticCurveTo(-34, -92, 0, -98); c.quadraticCurveTo(34, -92, 60, -112); c.lineTo(60, -60); c.lineTo(-60, -60); c.closePath(); paint(c, hc); }
  } else {
    const m = pet.fur2;
    if (pet.pattern === 'patch') { ell(c, 25, -122, 23, 26, .2); paint(c, m); }
    if (pet.pattern === 'blaze') { c.beginPath(); c.moveTo(0, -178); c.quadraticCurveTo(6, -120, 36, -92); c.lineTo(20, -60); c.lineTo(-20, -60); c.lineTo(-36, -92); c.quadraticCurveTo(-6, -120, 0, -178); paint(c, m); }
    if (pet.pattern === 'spots') for (const [x, y, r] of [[-34, -146, 11], [26, -156, 9], [42, -120, 8], [-46, -112, 7]]) { ell(c, x, y, r, r * .85); paint(c, m); }
    if (pet.pattern === 'stripes') { c.lineCap = 'round'; const s = shade(f, -.32); for (const x of [-13, 0, 13]) line(c, [[x, -172], [x * .8, -153 + Math.abs(x) * .3]], s, 6); for (const d of [-1, 1]) for (const y of [-120, -107]) line(c, [[d * 58, y - 3], [d * 43, y]], s, 5); }
    ell(c, 0, -97, 22, 16); paint(c, m);
  }
  ell(c, 0, -72, 60, 16); paint(c, 'rgba(60,10,40,.10)');
  c.restore();
  if (pet.species === 'dog') drawEars(c, pet, p, ink);
  if (human && pet.hair !== 'none') {
    c.save(); ell(c, 0, -122, rx + 2, ry + 2); c.clip();
    c.beginPath(); c.moveTo(-64, -118); c.quadraticCurveTo(-46, -138, -30, -147); c.quadraticCurveTo(10, -134, 36, -150); c.quadraticCurveTo(48, -138, 64, -118); c.lineTo(64, -190); c.lineTo(-64, -190); c.closePath(); paint(c, hc, hink); c.restore();
    c.beginPath(); c.ellipse(0, -122, rx + 1, ry + 1, 0, Math.PI * 1.06, Math.PI * 1.94); paint(c, null, hink);
    if (pet.hair === 'spiky') { poly(c, [[-46, -146], [-48, -178], [-26, -166], [-16, -192], [0, -170], [18, -194], [26, -166], [48, -176], [46, -146]]); c.lineJoin = 'round'; paint(c, hc, hink); }
  }
  for (const s of [-1, 1]) { ell(c, s * 38, -101, 9, 6); paint(c, 'rgba(255,90,110,.38)'); }
  drawEyes(c, pet, p, ink);
  const hx = p.lx * 3;
  c.save(); c.translate(hx, p.ly * 2);
  if (human) { ell(c, 0, -108, 4, 3); paint(c, shade(f, -.22)); drawMouth(c, p, ink, -97); }
  else { ell(c, 0, -106, pet.species === 'dog' || pet.species === 'bear' ? 8 : 5.5, pet.species === 'dog' || pet.species === 'bear' ? 6 : 4); paint(c, pet.species === 'cat' || pet.species === 'bunny' ? '#e8697d' : '#2b1420'); drawMouth(c, p, ink, -99); }
  if (pet.species === 'cat') for (const s of [-1, 1]) for (const k of [0, 1]) line(c, [[s * 33, -100 + k * 6], [s * 59, -104 + k * 11]], ink, 2);
  c.restore();
  if (pet.glasses) { for (const s of [-1, 1]) { ell(c, s * 21, -118, 17); paint(c, 'rgba(255,255,255,.22)', '#2b1420', 4); } line(c, [[-5, -120], [5, -120]], '#2b1420', 4); }
}
function drawPhotoHead(c, img, p) {
  const X = -64, Y = -188, S = 128, cut = .72, q = 256;
  if (p.jaw > .1) { // the photo opens its mouth like a cut-out puppet
    const lift = p.jaw * 13;
    c.drawImage(img, 0, q * cut, q, q * (1 - cut), X, Y + S * cut, S, S * (1 - cut));
    c.fillStyle = '#7c1530'; const [l, r] = img.gap; c.fillRect(X + l * S + 1, Y + S * cut - lift - 1, (r - l) * S - 2, lift + 3);
    c.fillStyle = '#ff7d92'; c.fillRect(-14, Y + S * cut - lift * .3, 28, lift * .3 + 2);
    c.save(); c.translate(-34, Y + S * cut); c.rotate(-p.jaw * .06); c.translate(34, -(Y + S * cut));
    c.drawImage(img, 0, 0, q, q * cut, X, Y - lift, S, S * cut); c.restore();
  } else c.drawImage(img, X, Y, S, S);
  if (p.eye === 'closed') { // photos cannot blink, so they wear a sleep mask
    c.beginPath(); c.roundRect(-52, -146, 104, 30, 14); paint(c, '#2f5bff', '#16277a', 3);
    c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 24, -136, 9, .3, Math.PI - .3); paint(c, null, '#fff', 3); }
  }
  if (p.eye === 'heart') for (const s of [-1, 1]) { heart(c, s * 22, -132, 14); paint(c, '#e5264a', '#fff', 2.5); }
  if (p.eye === 'dizzy') for (const s of [-1, 1]) { ell(c, s * 22, -132, 13); paint(c, '#fff', '#2b1420', 3); c.beginPath(); for (let a = 0; a < 11; a += .3) c.lineTo(s * 22 + Math.cos(a + p.pt * 9) * a, -132 + Math.sin(a + p.pt * 9) * a); paint(c, null, '#2b1420', 2.2); }
}
function drawHat(c, kind, p, y) { // y = top of the head
  c.lineJoin = c.lineCap = 'round'; const ink = '#2b1420';
  if (kind === 'party') { poly(c, [[-20, y + 6], [22, y + 4], [4, y - 40]]); paint(c, '#ffcf33', ink); c.save(); poly(c, [[-20, y + 6], [22, y + 4], [4, y - 40]]); c.clip(); line(c, [[-22, y - 4], [24, y - 16]], '#e5264a', 7); line(c, [[-14, y - 20], [20, y - 30]], '#2f5bff', 6); c.restore(); ell(c, 4, y - 41, 7); paint(c, '#e5264a', ink, 3); }
  if (kind === 'crown') { poly(c, [[-28, y + 8], [-32, y - 22], [-14, y - 8], [0, y - 28], [14, y - 8], [32, y - 22], [28, y + 8]]); paint(c, '#ffc928', ink); ell(c, 0, y - 1, 5); paint(c, '#e5264a'); }
  if (kind === 'beanie') { c.beginPath(); c.moveTo(-44, y + 16); c.bezierCurveTo(-42, y - 32, 42, y - 32, 44, y + 16); c.closePath(); paint(c, '#e5264a', ink); c.beginPath(); c.roundRect(-49, y + 8, 98, 15, 7); paint(c, '#fff3d9', ink); ell(c, 0, y - 24, 10); paint(c, '#fff3d9', ink); }
  if (kind === 'bow') { for (const s of [-1, 1]) { poly(c, [[24, y + 10], [24 + s * 24, y - 6], [24 + s * 24, y + 24]]); paint(c, '#ff5c8d', ink); } ell(c, 24, y + 10, 7); paint(c, '#e5264a', ink, 3); }
  if (kind === 'shades') { for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * 24 - 19, -133, 38, 24, [4, 4, 13, 13]); paint(c, '#1c1118', ink); line(c, [[s * 24 - 8, -127], [s * 24 - 13, -119]], 'rgba(255,255,255,.7)', 4); } line(c, [[-7, -129], [7, -129]], ink, 5); }
  if (kind === 'phones') { c.beginPath(); c.arc(0, -124, 60, Math.PI * 1.02, -.02 * Math.PI); paint(c, null, ink, 11); c.beginPath(); c.arc(0, -124, 60, Math.PI * 1.02, -.02 * Math.PI); paint(c, null, '#ffcf33', 5); for (const s of [-1, 1]) { c.beginPath(); c.roundRect(s * 58 - 10, -138, 20, 36, 9); paint(c, '#ffcf33', ink); } }
}
function drawBody(c, pet, p) {
  const human = pet.species === 'person', f = pet.fur, ink = shade(f, -.72), top = human ? pet.outfit : f, tink = human ? shade(top, -.6) : ink, leg = human ? '#39405e' : f;
  c.lineCap = c.lineJoin = 'round';
  if (!human) { // tail
    const w = Math.sin(p.pt * (p.wag || 3)) * (p.wag ? 14 : 6), long = pet.species === 'cat' || pet.species === 'dog';
    if (long) for (const [col, wd] of [[ink, 17], [f, 10]]) { c.beginPath(); c.moveTo(-22, -26); c.bezierCurveTo(-56, -18, -58 + w, -48, -50 + w, -68); paint(c, null, col, wd); }
    else { ell(c, -31, -26, 11); paint(c, pet.species === 'bunny' ? '#fff' : f, ink); }
  }
  for (const s of [-1, 1]) { // legs
    const ph = p.legs === null ? null : p.legs + (s > 0 ? Math.PI : 0), dx = ph === null ? 0 : Math.sin(ph) * 13, up = ph === null ? 0 : Math.max(0, Math.cos(ph)) * 11;
    const x = s * (p.sit ? 24 : 14) + dx + (p.dangle ? Math.sin(p.pt * 11 + s) * 5 : 0), y = -7 - up;
    line(c, [[s * 13, -24], [x, y]], ink, 21); line(c, [[s * 13, -24], [x, y]], leg, 13);
    ell(c, x + 4, y, 14, 8.5); paint(c, human ? '#2b1420' : pet.fur2, ink);
  }
  ell(c, 0, -46, 32, 33); paint(c, top, tink);
  if (!human) { ell(c, 0, -40, 19, 22); paint(c, pet.fur2); } else { line(c, [[0, -58], [0, -22]], shade(top, .35), 3); }
  for (const [s, a] of [[-1, p.armL], [1, p.armR]]) { // arms: 0 hangs down, π points up
    const x = s * 25, y = -62, X = x + s * Math.sin(a) * 27, Y = y + Math.cos(a) * 27;
    line(c, [[x, y], [X, Y]], tink, 20); line(c, [[x, y], [X, Y]], top, 12.5);
    ell(c, X, Y, 8); paint(c, human ? f : pet.fur2, ink, 3);
  }
  if (!human) { c.beginPath(); c.arc(0, -88, 30, .35, Math.PI - .35); paint(c, null, shade(pet.outfit, -.5), 13); c.beginPath(); c.arc(0, -88, 30, .35, Math.PI - .35); paint(c, null, pet.outfit, 7); ell(c, 0, -56, 6); paint(c, '#ffcf33', '#7a4b00', 2.5); }
}
function drawJelly(c, pet, p) {
  const f = pet.fur, ink = shade(f, -.5), w = Math.sin(p.pt * 5) * 3 + (p.legs === null ? 0 : Math.sin(p.legs * 2) * 5);
  c.save(); c.translate(0, 34); drawEars(c, pet, p, ink); c.restore();
  const body = () => { c.beginPath(); c.moveTo(-62 - w, -6); c.bezierCurveTo(-72 - w, -70, -52, -146 + w, 0, -146 + w); c.bezierCurveTo(52, -146 + w, 72 + w, -70, 62 + w, -6); c.quadraticCurveTo(0, 7, -62 - w, -6); };
  body(); const g = c.createLinearGradient(0, -146, 0, 0); g.addColorStop(0, shade(f, .4)); g.addColorStop(1, f); c.globalAlpha = .88; paint(c, g); c.globalAlpha = 1;
  c.save(); body(); c.clip(); ell(c, 0, 8, 74, 24); paint(c, shade(f, -.18)); for (const [x, y, r] of [[-34, -34, 6], [30, -48, 4], [40, -26, 7]]) { ell(c, x, y - (p.pt * 14 % 34), r); paint(c, 'rgba(255,255,255,.35)'); } c.restore();
  body(); paint(c, null, ink); c.lineCap = 'round'; c.beginPath(); c.arc(-8, -92, 42, Math.PI * 1.1, Math.PI * 1.36); paint(c, null, 'rgba(255,255,255,.85)', 8);
  c.save(); c.translate(0, 48); for (const s of [-1, 1]) { ell(c, s * 40, -101, 9, 6); paint(c, 'rgba(255,70,100,.4)'); } drawEyes(c, pet, p, ink); drawMouth(c, p, ink, -100); c.restore();
}
function drawProp(c, p) {
  const t = p.pt, ink = '#2b1420'; c.lineCap = c.lineJoin = 'round';
  const word = (s, x, y, size, col, a = 1) => { c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(p.flip, 1); c.font = `800 ${size}px Grandstander, ui-rounded, sans-serif`; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = '#fff'; c.strokeText(s, 0, 0); c.fillStyle = col; c.fillText(s, 0, 0); c.restore(); };
  if (p.prop === 'zzz') for (let i = 0; i < 3; i++) { const k = (t * .45 + i / 3) % 1; word('z', 62 + k * 34 + Math.sin(k * 7) * 6, -140 - k * 74, 16 + k * 20, '#2f5bff', Math.sin(k * Math.PI)); }
  if (p.prop === 'hearts') for (let i = 0; i < 4; i++) { const k = (t * .8 + i / 4) % 1; c.globalAlpha = Math.sin(k * Math.PI); heart(c, [-66, 62, -40, 74][i], -120 - k * 86, 8 + i % 2 * 4); paint(c, '#e5264a', '#fff', 2.5); c.globalAlpha = 1; }
  if (p.prop === 'notes') for (let i = 0; i < 3; i++) { const k = (t * .7 + i / 3) % 1; word(i % 2 ? '♫' : '♪', [-78, 80, -60][i] + Math.sin(k * 8) * 6, -110 - k * 80, 28, i % 2 ? '#d6300f' : '#2f5bff', Math.sin(k * Math.PI)); }
  if (p.prop === 'snack') { const bite = Math.min(3, Math.floor(p.k * 4)); c.save(); c.translate(27, -84 + Math.sin(t * 9) * 2); for (let i = 0; i < bite; i++) { c.beginPath(); c.rect(-40, -40, 80, 80); c.arc(-13 + i * 9, -13, 9, 0, TAU); c.clip('evenodd'); } ell(c, 0, 0, 17); paint(c, '#d9954f', '#6d3b12', 3); for (const [x, y] of [[-6, -5], [5, 3], [-3, 7], [7, -7]]) { ell(c, x, y, 2.6); paint(c, '#4a2010'); } c.restore(); for (let i = 0; i < 4; i++) { const k = (t * 1.6 + i / 4) % 1; ell(c, 12 + (i - 1.5) * 13 * k, -80 + k * k * 74, 2.6); paint(c, '#d9954f'); } }
  if (p.prop === 'laptop') { c.beginPath(); c.roundRect(-34, -44, 68, 42, 6); paint(c, '#d5d9e4', ink); ell(c, 0, -23, 6); paint(c, '#fff'); c.beginPath(); c.roundRect(-42, -5, 84, 8, 4); paint(c, '#aeb4c6', ink); }
  if (p.prop === 'balloon') { const s = Math.sin(t * 2) * 6; line(c, [[40, -84], [52 + s, -150]], ink, 2.5); ell(c, 54 + s, -192, 30, 36, .1); paint(c, '#e5264a', '#6f0f24'); ell(c, 44 + s, -206, 6, 10, .5); paint(c, 'rgba(255,255,255,.75)'); }
  if (p.prop === 'board') { c.beginPath(); c.moveTo(-58, -6); c.quadraticCurveTo(-48, 5, -36, 5); c.lineTo(38, 5); c.quadraticCurveTo(52, 5, 60, -6); paint(c, null, ink, 11); c.beginPath(); c.moveTo(-58, -6); c.quadraticCurveTo(-48, 5, -36, 5); c.lineTo(38, 5); c.quadraticCurveTo(52, 5, 60, -6); paint(c, null, '#ffcf33', 5); for (const x of [-30, 30]) { ell(c, x, 15, 8); paint(c, '#e5264a', ink, 3); line(c, [[x, 15], [x + Math.cos(t * 20) * 5, 15 + Math.sin(t * 20) * 5]], '#fff', 2.5); } }
  if (p.prop === 'achoo') for (let i = 0; i < 9; i++) { const k = Math.min(1, p.k * 2.4), a = (i - 4) * .16; c.globalAlpha = 1 - k; ell(c, 30 + Math.cos(a) * k * 100, -98 + Math.sin(a) * k * 90 + k * k * 20, 5 + k * 6); paint(c, '#cfeeff', '#4c9fd0', 2); c.globalAlpha = 1; }
  if (p.prop === 'dust') for (let i = 0; i < 4; i++) { const k = (t * 3 + i / 4) % 1; c.globalAlpha = (1 - k) * .75; ell(c, -30 - k * 66, -7 - k * 14 * (i % 2 + 1), 6 + k * 10); paint(c, '#fff', '#b7a2ae', 2); c.globalAlpha = 1; }
  if (p.prop === 'stars') for (let i = 0; i < 4; i++) { const a = t * 5 + i * TAU / 4; word('★', Math.cos(a) * 62, -172 + Math.sin(a) * 13, 22, '#e09a00'); }
  if (p.prop === 'confetti') for (let i = 0; i < 22; i++) { const k = (t * .55 + i * .37) % 1, x = ((i * 53) % 230) - 115; c.save(); c.globalAlpha = 1 - k * k; c.translate(x + Math.sin(t * 4 + i) * 7, -245 + k * 245); c.rotate(t * 5 + i); c.fillStyle = ['#e5264a', '#ffcf33', '#2f5bff', '#ff8fb1'][i % 4]; c.fillRect(-5, -3, 10, 6); c.restore(); }
}
function drawRig(c, pet, p, head) {
  c.save(); c.scale(p.flip, 1); c.translate(0, -p.y);
  if (p.prop === 'board') c.translate(0, -22);
  c.save(); c.translate(0, -90); c.rotate(p.spin); c.translate(0, 90); c.rotate(p.lean); c.scale(p.sx, p.sy);
  if (pet.style === 'jelly') { drawJelly(c, pet, p); if (pet.hat !== 'none') { c.save(); c.translate(0, pet.hat === 'shades' || pet.hat === 'phones' ? 50 : 26); drawHat(c, pet.hat, p, -166); c.restore(); } }
  else {
    const neck = () => { c.save(); c.translate(p.hx, -76 + p.hy); c.rotate(p.tilt); c.translate(0, 76); };
    if (!head && pet.species === 'person' && pet.hair === 'long') { neck(); drawCartoonHead(c, pet, p, 'back'); c.restore(); }
    drawBody(c, pet, p); neck();
    head ? drawPhotoHead(c, head, p) : drawCartoonHead(c, pet, p);
    if (pet.hat !== 'none' && !(head && p.eye === 'closed' && pet.hat === 'shades')) { c.save(); if (head && pet.hat === 'shades') c.translate(0, -11); drawHat(c, pet.hat, p, (head ? -178 : -166) - (p.jaw > .1 && head ? p.jaw * 13 : 0)); c.restore(); }
    c.restore();
  }
  c.restore(); drawProp(c, p); c.restore();
}

// Turns a pose into pixels, in the pet's chosen style.
class Painter {
  constructor(px) { this.px = px; this.a = mk(px); this.b = mk(px); this.s = mk(100); }
  render(ctx, pet, pose, heads) {
    const px = this.px, k = px / BOX, p = { ...REST(), ...pose };
    ctx.clearRect(0, 0, px, px);
    if (p.shadow) { ctx.fillStyle = 'rgba(30,8,24,.20)'; const s = Math.max(.35, 1 - p.y / 160); ell(ctx, OX * k, (OY + 4) * k, 46 * k * s, 7 * k * s); ctx.fill(); }
    const rig = (c, z, head) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(z, 0, 0, z, OX * z, OY * z); drawRig(c, pet, p, head); };
    if (pet.style === 'pixel') {
      const c = this.s.getContext('2d', { willReadFrequently: true }); rig(c, 100 / BOX, heads?.plain);
      const d = c.getImageData(0, 0, 100, 100), a = d.data;
      for (let i = 0; i < a.length; i += 4) { a[i + 3] = a[i + 3] > 110 ? 255 : 0; for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, Math.round(a[i + j] / 36) * 36); }
      c.putImageData(d, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(this.s, 0, 0, px, px); ctx.imageSmoothingEnabled = true; return;
    }
    const c = this.a.getContext('2d'); rig(c, k, pet.style === 'bobble' ? heads?.plain : pet.style === 'comic' ? heads?.comic : null);
    if (pet.style === 'bobble' || pet.style === 'comic') { // die-cut sticker edge
      const b = this.b.getContext('2d'), r = (pet.style === 'comic' ? 4 : 5) * k;
      b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, px, px); b.drawImage(this.a, 0, 0); b.globalCompositeOperation = 'source-in'; b.fillStyle = pet.style === 'comic' ? '#2b1420' : '#fff'; b.fillRect(0, 0, px, px);
      for (let i = 0; i < 12; i++) ctx.drawImage(this.b, Math.cos(i * TAU / 12) * r, Math.sin(i * TAU / 12) * r);
    }
    ctx.drawImage(this.a, 0, 0);
  }
}

/* ---------- animation: every pose is a function of time ---------- */
const REST = () => ({ y: 0, spin: 0, sx: 1, sy: 1, lean: 0, tilt: 0, hx: 0, hy: 0, legs: null, armL: .35, armR: .35, eye: 'open', jaw: 0, lx: 0, ly: 0, wag: 0, prop: null, pt: 0, k: 0, sit: 0, dangle: 0, flip: 1, shadow: 1 });
const S = Math.sin, up = v => Math.max(0, v);
const blink = t => (t % 3.4 > 3.25 ? 'closed-blink' : 'open');
const DUR = { idle: 2.4, wave: 2.4, dance: 5, flip: 1.5, nap: 9, snack: 4.4, sneeze: 2.6, type: 7, love: 1.8, dizzy: 1.9, party: 5, talk: 2.6, sit: 6 };
const POSES = {
  idle: t => ({ sy: 1 + S(t * 3) * .015, tilt: S(t * 1.3) * .05, wag: 4 }),
  walk: (t, ph = t * 9) => ({ legs: ph, y: Math.abs(S(ph)) * 5, armL: .4 + S(ph) * .4, armR: .4 - S(ph) * .4, tilt: S(ph) * .07, lean: .04, wag: 8 }),
  zoom: (t, ph = t * 20) => ({ legs: ph, y: Math.abs(S(ph)) * 9, lean: .2, armL: 2, armR: 2, tilt: S(ph) * .1, eye: 'wide', jaw: .5, wag: 18, prop: 'dust' }),
  skate: t => ({ prop: 'board', lean: .06 + S(t * 3) * .05, armL: 1.5 + S(t * 4) * .3, armR: 1.4 - S(t * 4) * .3, eye: 'happy', tilt: S(t * 3) * .08 }),
  balloon: t => ({ prop: 'balloon', armR: 2.7, dangle: 1, lean: S(t * 2) * .07, eye: 'happy', shadow: 0 }),
  peek: t => ({ armL: 2.6, armR: 2.6, tilt: S(t * 3) * .12, eye: 'wide', shadow: 0 }),
  wave: t => ({ armR: 2.4 + S(t * 13) * .4, tilt: .1, eye: 'happy', jaw: up(S(t * 8)) * .6, wag: 12, y: up(S(t * 6)) * 3 }),
  dance: t => ({ y: Math.abs(S(t * 7)) * 11, lean: S(t * 7) * .13, tilt: -S(t * 7) * .2, armL: 1.6 + S(t * 14) * .9, armR: 1.6 - S(t * 14) * .9, legs: t * 14, eye: 'happy', prop: 'notes', wag: 14 }),
  flip: (t, ph, k) => { const j = Math.min(1, up(k - .2) / .55); return { y: S(j * Math.PI) * 60, spin: -j * TAU, sy: k < .2 ? 1 - k * .9 : k > .8 ? .86 + (k - .8) * .7 : 1, sx: k < .2 ? 1 + k * .5 : 1, armL: 2.4, armR: 2.4, eye: k > .75 ? 'happy' : 'wide' }; },
  nap: t => ({ sit: 1, sy: .93 + S(t * 2) * .03, sx: 1.03, hy: 7 + S(t * 2) * 2, tilt: .22, eye: 'closed', prop: 'zzz', armL: .15, armR: .15 }),
  snack: t => ({ prop: 'snack', armL: .5, armR: 1, jaw: up(S(t * 11)), eye: 'happy', tilt: S(t * 5.5) * .05, wag: 12 }),
  sneeze: (t, ph, k) => k < .55 ? { tilt: -.12 - k * .35, hy: -k * 9, jaw: k * 1.2, eye: 'closed-blink', armL: .5 + k, armR: .5 + k } : { tilt: .3 * (1 - k) * 2, lean: .16 * (1 - k) * 2, jaw: up(.75 - k) * 4, eye: k < .75 ? 'closed-blink' : 'wide', prop: 'achoo', y: up(.65 - k) * 90 },
  type: t => ({ sit: 1, prop: 'laptop', armL: .5 + S(t * 24) * .15, armR: .5 - S(t * 24) * .15, hy: S(t * 6) * 1.6, tilt: S(t) * .07, ly: .8 }),
  love: t => ({ eye: 'heart', prop: 'hearts', y: Math.abs(S(t * 8)) * 12, sy: 1 + S(t * 16) * .05, armL: 1.9, armR: 1.9, wag: 20 }),
  dizzy: t => ({ eye: 'dizzy', prop: 'stars', tilt: S(t * 6) * .2, lean: S(t * 4) * .09, jaw: .4 }),
  party: t => ({ y: Math.abs(S(t * 8)) * 20, armL: 2.6 + S(t * 12) * .3, armR: 2.6 - S(t * 12) * .3, eye: 'happy', jaw: .7, prop: 'confetti', wag: 18 }),
  talk: t => ({ jaw: up(S(t * 13)) * .7, tilt: S(t * 4) * .07, armR: .9 + S(t * 5) * .4, wag: 6 }),
  drag: t => ({ dangle: 1, armL: 2.5 + S(t * 12) * .2, armR: 2.5 - S(t * 12) * .2, eye: 'wide', jaw: .6, lean: S(t * 5) * .1, shadow: 0 }),
  sit: t => ({ sit: 1, sy: .97 + S(t * 2) * .012, tilt: S(t) * .06, wag: 3 }),
};
function pose(name, t, ph, k = 0) {
  const p = { ...REST(), pt: t, k, ...(POSES[name] || POSES.idle)(t, ph, k) };
  if (p.eye === 'open') p.eye = blink(t);
  if (p.eye === 'closed-blink') p.eye = 'blink';
  return p;
}
