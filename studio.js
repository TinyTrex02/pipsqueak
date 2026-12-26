{
const $ = id => document.getElementById(id), KEY = 'pipsqueak.pet', MODE = 'pipsqueak.mode';
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
const note = t => { $('note').textContent = t; $('note').hidden = !t; };
let pet = cleanPet(JSON.parse(store.get(KEY) || 'null')), heads = null, life = null, desktop = null, sample = null;
let saver; const save = () => { clearTimeout(saver); saver = setTimeout(() => { if (!store.set(KEY, JSON.stringify(pet))) note('This browser is not letting the page save. Use Save pet file to keep this one.'); }, 250); };

/* one place that applies a change to the pet */
async function change(patch) {
  pet = cleanPet(patch, pet); if ('head' in patch) heads = await loadHead(pet).catch(() => null);
  life?.setPet(pet, heads); $('photoacts').hidden = !pet.head; sync(); save();
}

/* controls made from data */
const chips = (key, label) => `<fieldset data-k="${key}"><legend>${label}</legend><div class="chips">${Object.entries(CHOICES[key]).map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></fieldset>`;
const check = (key, label) => `<label class="row" for="f-${key}">${label}<input type="checkbox" id="f-${key}"></label>`;
$('details').innerHTML = `<fieldset><legend><label for="f-name">Name</label></legend><input type="text" id="f-name" maxlength="24" autocomplete="off"></fieldset>` + chips('species', 'Who is it?') +
  `<fieldset><legend>Colours</legend><div class="colors">${[['fur', 'Main'], ['fur2', 'Second'], ['eye', 'Eyes'], ['hairColor', 'Hair'], ['outfit', 'Outfit']].map(([k, l]) => `<label class="row" for="f-${k}">${l}<input type="color" id="f-${k}"></label>`).join('')}</div></fieldset>` +
  chips('pattern', 'Markings') + chips('hair', 'Hair') + `<div id="person">${check('beard', 'Beard')}</div>` + check('glasses', 'Glasses') + chips('hat', 'Wearing') + chips('size', 'Size');
$('body').innerHTML = chips('species', 'Which body?');
$('visits').innerHTML = chips('freq', 'How often should it visit?') + `<fieldset><legend><label for="f-lines">Things it says, one per line</label></legend><textarea id="f-lines" rows="3"></textarea></fieldset>` +
  check('water', 'Remind me to drink water every hour') + check('stretch', 'Remind me to stretch every 50 minutes') +
  `<fieldset><legend><label for="f-bday">Birthday, for a party hat and confetti</label></legend><input type="date" id="f-bday"></fieldset><p>Keep a copy, or send your visitor to a friend.</p><div class="acts"><button id="save">Save pet file</button><button id="open">Open pet file</button><input id="petfile" type="file" accept=".json,application/json" hidden></div>`;
$('tricklist').innerHTML = Object.entries(TRICKS).map(([k, l]) => `<div><button data-t="${k}">${l}</button><input type="checkbox" id="k-${k}" aria-label="Allow ${l}"></div>`).join('');
$('styles').innerHTML = Object.entries(CHOICES.style).map(([k, l]) => `<button data-s="${k}"><canvas width="220" height="220"></canvas>${l}</button>`).join('');

for (const f of document.querySelectorAll('fieldset[data-k]')) f.onclick = e => { const v = e.target.dataset.v; if (v) change({ [f.dataset.k]: v }); };
for (const k of ['fur', 'fur2', 'eye', 'hairColor', 'outfit', 'name']) $('f-' + k).oninput = e => change({ [k]: e.target.value });
for (const k of ['beard', 'glasses', 'water', 'stretch']) $('f-' + k).onchange = e => change({ [k]: e.target.checked });
$('f-lines').oninput = e => change({ lines: e.target.value.split('\n') });
$('f-bday').onchange = e => change({ birthday: e.target.value.slice(5) });
$('styles').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { change({ style: b.dataset.s }); life.play('party'); } };
$('tricklist').onclick = e => { if (e.target.dataset.t) { if (life.paused) togglePause(); life.play(e.target.dataset.t); } };
$('tricklist').onchange = () => change({ tricks: Object.keys(TRICKS).filter(k => $('k-' + k).checked) });

function sync() {
  for (const f of document.querySelectorAll('fieldset[data-k]')) for (const b of f.querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', pet[f.dataset.k] === b.dataset.v);
  for (const k of ['fur', 'fur2', 'eye', 'hairColor', 'outfit', 'name']) if (document.activeElement !== $('f-' + k)) $('f-' + k).value = pet[k];
  for (const k of ['beard', 'glasses', 'water', 'stretch']) $('f-' + k).checked = pet[k];
  if (document.activeElement !== $('f-lines')) $('f-lines').value = pet.lines.join('\n');
  $('f-bday').value = pet.birthday ? '2000-' + pet.birthday : '';
  for (const k in TRICKS) $('k-' + k).checked = pet.tricks.includes(k);
  const human = pet.species === 'person'; $('person').hidden = !human; document.querySelector('[data-k=hair]').hidden = !human; document.querySelector('[data-k=pattern]').hidden = human;
  for (const b of $('styles').children) b.setAttribute('aria-pressed', b.dataset.s === pet.style);
  thumbs(); status();
}
const thumbPainter = new Painter(330), thumbCv = mk(330);
function thumbs(t = .3) { for (const b of $('styles').children) { thumbPainter.render(thumbCv.getContext('2d'), { ...pet, style: b.dataset.s }, pose('wave', t), heads); const x = b.firstChild.getContext('2d'); x.clearRect(0, 0, 220, 220); x.drawImage(thumbCv, -35, -54, 290, 290); } }
function status() { if (!life) return; const n = pet.name || 'Your visitor', away = life.mode === 'away'; $('state').textContent = away ? `${n} has wandered off, back in a moment.` : life.mode === 'out' ? `${n} is heading out.` : `${n} is visiting. Click, drag or throw it.`; $('visit').textContent = away ? 'Call back' : 'Send away'; }

/* tabs */
const tabs = [...document.querySelectorAll('[role=tab]')];
const show = t => tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(b.getAttribute('aria-controls')).hidden = !on; });
tabs.forEach((b, i) => { b.onclick = () => show(b); b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; show(n); n.focus(); } }; });

/* photo cropper: an oval, or trace the head by hand */
const cut = $('cut'), g = cut.getContext('2d'); let pic = null, view = { x: 0, y: 0, z: 1 }, mode = 'oval', path = [], held = null;
const OVAL = [300, 300, 205, 255];
async function takePhoto(file) {
  if (!file) return; note('');
  try { const url = URL.createObjectURL(file), im = await loadImage(url); const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)); pic = mk(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)); pic.getContext('2d').drawImage(im, 0, 0, pic.width, pic.height); URL.revokeObjectURL(url); }
  catch { note('That photo could not be opened here. iPhone HEIC photos may need exporting as JPEG first.'); return; }
  view = { x: 0, y: 0, z: 1 }; path = []; openCrop();
}
function openCrop() { $('zoom').value = view.z; $('crop').hidden = false; $('drop').hidden = true; show(tabs[0]); drawCrop(); cut.scrollIntoView({ block: 'nearest' }); }
function closeCrop() { $('crop').hidden = true; $('drop').hidden = false; }
function placed() { const s = Math.max(600 / pic.width, 600 / pic.height) * view.z, w = pic.width * s, h = pic.height * s; view.x = Math.max(-(w - 600) / 2, Math.min((w - 600) / 2, view.x)); view.y = Math.max(-(h - 600) / 2, Math.min((h - 600) / 2, view.y)); return [300 - w / 2 + view.x, 300 - h / 2 + view.y, w, h]; }
function outline(c) { c.beginPath(); if (mode === 'oval') c.ellipse(...OVAL, 0, 0, TAU); else { path.forEach((p, i) => { const q = path[(i + 1) % path.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? c.quadraticCurveTo(...p, ...m) : c.moveTo(...m); }); if (!held) c.closePath(); } }
function drawCrop() {
  if (!pic) return; g.clearRect(0, 0, 600, 600); g.drawImage(pic, ...placed());
  if (mode === 'oval' || (path.length > 8 && !held)) { g.save(); g.fillStyle = 'rgba(53,17,42,.62)'; outline(g); g.rect(0, 0, 600, 600); g.fill('evenodd'); g.restore(); }
  outline(g); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke();
  if (mode === 'oval') { g.setLineDash([12, 12]); g.lineWidth = 3; g.font = '600 24px Figtree, sans-serif'; g.fillStyle = '#fff'; for (const [y, l] of [[266, 'eyes'], [412, 'mouth']]) { g.beginPath(); g.moveTo(110, y); g.lineTo(490, y); g.stroke(); g.fillText(l, 505, y + 8); } g.setLineDash([]); }
  $('tip').textContent = mode === 'oval' ? 'Drag and zoom so the eyes and mouth sit on the lines.' : 'Zoom first if you need to, then draw around the head, ears and hair included.'; $('use').disabled = mode === 'trace' && path.length < 9;
}
const at = e => { const r = cut.getBoundingClientRect(); return [(e.clientX - r.left) * 600 / r.width, (e.clientY - r.top) * 600 / r.height]; };
cut.onpointerdown = e => { cut.setPointerCapture(e.pointerId); held = at(e); if (mode === 'trace') path = [held]; };
cut.onpointermove = e => { if (!held) return; const p = at(e); if (mode === 'oval') { view.x += p[0] - held[0]; view.y += p[1] - held[1]; held = p; } else { const l = path.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 7) path.push(p); } drawCrop(); };
cut.onpointerup = cut.onpointercancel = () => { held = null; drawCrop(); };
cut.addEventListener('wheel', e => { e.preventDefault(); zoom(view.z * Math.exp(-e.deltaY * .002)); }, { passive: false });
const zoom = z => { z = Math.max(1, Math.min(6, z)); view.x *= z / view.z; view.y *= z / view.z; view.z = z; $('zoom').value = z; path = []; drawCrop(); };
$('zoom').oninput = e => zoom(+e.target.value);
$('mode').onclick = e => { if (!e.target.dataset.v) return; mode = e.target.dataset.v; path = []; for (const b of $('mode').children) b.setAttribute('aria-pressed', b === e.target); drawCrop(); };
$('cancel').onclick = closeCrop;
$('recrop').onclick = () => pic ? openCrop() : $('file').click();
$('nophoto').onclick = () => { pic = null; change({ head: '', style: 'cartoon' }); };
$('use').onclick = async () => {
  const full = mk(600), f = full.getContext('2d'); outline(f); f.clip(); f.drawImage(pic, ...placed());
  let [x, y, w, h] = [OVAL[0] - OVAL[3], OVAL[1] - OVAL[3], OVAL[3] * 2, OVAL[3] * 2];
  if (mode === 'trace') { const xs = path.map(p => p[0]), ys = path.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), t = Math.min(...ys), u = Math.max(...ys); w = h = Math.max(b - a, u - t); x = (a + b - w) / 2; y = u - h; }
  const out = mk(256); out.getContext('2d').drawImage(full, x, y, w, h, 0, 0, 256, 256);
  const colours = sampleColours(out); await change({ ...colours, head: out.toDataURL('image/webp', .9), style: ['bobble', 'pixel', 'comic'].includes(pet.style) ? pet.style : 'bobble' });
  closeCrop(); if (life.paused) thumbs(); else life.play('party');
};
function sampleColours(c) { // the two most common, clearly different colours in the head
  const d = c.getContext('2d').getImageData(0, 0, 256, 256).data, bins = new Map();
  for (let y = 60; y < 220; y += 3) for (let x = 60; x < 196; x += 3) { const i = (y * 256 + x) * 4; if (d[i + 3] < 200) continue; const k = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | d[i + 2] >> 5, b = bins.get(k) || [0, 0, 0, 0]; b[0]++; for (let j = 0; j < 3; j++) b[j + 1] += d[i + j]; bins.set(k, b); }
  const top = [...bins.values()].sort((a, b) => b[0] - a[0]).map(b => [1, 2, 3].map(j => Math.round(b[j] / b[0]))); if (!top.length) return {};
  const lift = v => { const m = Math.max(...v); return m < 70 ? v.map(n => n + 70 - m) : v; }, hex = v => '#' + lift(v).map(n => n.toString(16).padStart(2, '0')).join(''), far = top.slice(0, 14).find(v => Math.hypot(...v.map((n, j) => n - top[0][j])) > 90);
  const crown = [0, 0, 0, 0]; for (let y = 14; y < 56; y += 3) for (let x = 90; x < 166; x += 3) { const i = (y * 256 + x) * 4; if (d[i + 3] > 200) { crown[3]++; for (let j = 0; j < 3; j++) crown[j] += d[i + j]; } }
  const hair = crown[3] ? { hairColor: '#' + crown.slice(0, 3).map(n => Math.round(n / crown[3]).toString(16).padStart(2, '0')).join('') } : {};
  return { ...hair, fur: hex(top[0]), fur2: far ? hex(far) : shade(hex(top[0]), .55) };
}
$('file').onchange = e => { takePhoto(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); }); addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); const f = e.dataTransfer.files[0]; f?.name.endsWith('.json') ? openPet(f) : takePhoto(f); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) takePhoto(f); });

/* Claude looks at the crop and fills in the cartoon's features */
$('match').onclick = async () => {
  const b = $('match'); b.disabled = true; b.textContent = 'Looking…'; note('');
  try {
    const c = mk(256), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.drawImage(heads.plain, 0, 0);
    const opts = k => Object.keys(CHOICES[k]).join('|');
    const r = await sample.json(`The image is a cropped head of a pet or a person, chosen by the user, to be turned into a simple cute cartoon mascot. Describe only what is visible so the drawing matches. Do not identify anyone. Reply with only this JSON object: {"species":"${opts('species')}","fur":"#rrggbb main fur or skin colour","fur2":"#rrggbb secondary or muzzle colour","pattern":"${opts('pattern')}","eye":"#rrggbb dark eye colour","hair":"${opts('hair')}","hairColor":"#rrggbb","beard":false,"glasses":false}`, { images: [await new Promise(r => c.toBlob(r, 'image/png'))] });
    const { species, fur, fur2, pattern, eye, hair, hairColor, beard, glasses } = r || {}; await change({ species, fur, fur2, pattern, eye, hair, hairColor, beard, glasses, style: 'cartoon' }); life.play('party');
  } catch (e) { if (['not_granted', 'sampling_disabled', 'images_unavailable'].includes(e.code)) { b.hidden = true; note('Claude is not available here. You can set the features yourself under Details.'); } else note(e.code === 'rate_limited' ? 'Claude is busy or you have reached a limit. Try again later.' : 'That did not work. Try again, or set the features under Details.'); }
  b.disabled = false; b.textContent = 'Match with Claude';
};

/* pet files */
$('save').onclick = async () => {
  const data = JSON.stringify(pet), filename = (pet.name.replace(/[^\w-]+/g, '-') || 'pet').toLowerCase() + '.pipsqueak.json';
  const d = await window.claude?.use('downloads'); if (d) { try { await d.save({ filename, data }); } catch (e) { console.warn(e); } return; }
  if (window.claude) return note('This view cannot save files.');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click();
};
async function openPet(f) { try { const o = JSON.parse(await f.text()); if (!o || !CHOICES.style[o.style]) throw 0; pic = null; await change(cleanPet(o)); note(''); life.play('party'); } catch { note('That is not a Pipsqueak pet file.'); } }
$('open').onclick = () => $('petfile').click(); $('petfile').onchange = e => { if (e.target.files[0]) openPet(e.target.files[0]); e.target.value = ''; };

/* preview buttons */
function togglePause() { life.paused = !life.paused; $('pause').textContent = life.paused ? 'Play' : 'Pause'; }
$('pause').onclick = togglePause; $('visit').onclick = () => { if (life.paused) togglePause(); life.mode === 'away' ? life.come() : life.leave(); };

function startStudio() {
  life = new Life($('stage'), { preview: true, onChange: () => status() }); life.setPet(pet, heads); change({});
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { life.mode = 'stay'; life.x = life.w / 2; life.y = life.ground; togglePause(); life.draw(); }
  const ro = new ResizeObserver(() => { life.resize(); if (life.paused) life.draw(); }); ro.observe($('stage'));
  $('stage').addEventListener('pointermove', e => { life.cursor = life.local(e); }); $('stage').addEventListener('pointerleave', () => { life.cursor = null; });
  const tick = () => { $('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }; tick(); setInterval(tick, 10000);
  document.fonts?.ready.then(() => life.paused && life.draw());
}

/* the big button: let it loose, open the app, or install it */
const setMode = m => store.set(MODE, m);
async function letLoose() {
  const go = $('go'); go.disabled = true; note('');
  try {
    clearTimeout(saver); if (!store.set(KEY, JSON.stringify(pet))) throw new Error('storage');
    const s = await desktop.permissions.request(['overlay', 'menu-bar', 'shortcuts']);
    if (s.overlay !== 'granted') { note('It needs the floating window permission to walk on your screen.'); if (s.overlay === 'denied') await desktop.permissions.manage(); return; }
    setMode('live'); const r = await desktop.window.setOptions(LIVE_WINDOW);
    if (r.applied === 'next_open') note('Ready. Quit Pipsqueak and open it again to let it loose.'); else if (!r.reloading) location.reload();
  } catch (e) { setMode('studio'); console.error(e); note(`Could not open the floating window (${e.message}).`); } finally { go.disabled = false; }
}
async function setupButton() {
  const go = $('go'); if (desktop?.window) { go.textContent = 'Let it loose'; go.onclick = letLoose; go.hidden = false; return; }
  const s = await desktop?.install?.state().catch(() => null);
  if (s === 'available' || s === 'installed') {
    go.textContent = s === 'installed' ? 'Open the desktop app' : 'Install on this computer'; go.hidden = false;
    go.onclick = async () => { const r = await (s === 'installed' && desktop.install.open ? desktop.install.open() : desktop.install.request()).catch(() => 'failed'); if (r === 'installed') { note('Installed. Open Pipsqueak from your apps and press Let it loose. If your visitor is not there, save a pet file here and open it there.'); setupButton(); } else if (r === 'failed') note('That did not work. Try Install as app from this page’s menu in the Claude desktop app.'); };
  } else if (window.claude) note('To let it walk on your real screen, open this page in the Claude desktop app and choose Install as app.');
}

async function boot() {
  heads = await loadHead(pet).catch(() => null);
  const wantLive = store.get(MODE) === 'live'; if (!wantLive) startStudio(); // the studio never waits for the host
  desktop = await window.claude?.use('desktop').catch(() => null);
  if (desktop?.window) {
    appIcon(pet, heads).then(i => desktop.app.dock.setIcon(i)).catch(console.error);
    const applied = (await desktop.window.getOptions().catch(() => null))?.applied;
    const toStudio = async () => { setMode('studio'); const r = await desktop.window.setOptions(STUDIO_WINDOW); if (!r.reloading) location.reload(); };
    if (wantLive && applied?.transparent) { try { window.pip = await runLive(desktop, pet, heads, () => toStudio().catch(console.error)); return; } catch (e) { console.error(e); await toStudio().catch(console.error); return; } }
    if (!wantLive && applied?.transparent) { await toStudio().catch(console.error); return; }
  }
  if (wantLive) { setMode('studio'); startStudio(); }
  setupButton();
  if (window.claude) { sample = await window.claude.use('sample').catch(() => null); const lim = await sample?.limits().catch(() => null); $('match').hidden = !lim?.images; }
}
boot();
}
