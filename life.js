// The behaviour: arriving, pottering about, reacting to you, and wandering off again.
// The same class runs the studio's preview and the real desktop.
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const AWAY = { always: [0, 0], often: [180, 480], some: [900, 1800], rare: [2700, 5400] }; // seconds
const HEIGHT = { s: 95, m: 135, l: 190 };
const sameDay = md => { const d = new Date(); return md === `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

class Life {
  constructor(box, { preview = false, onChange = () => {}, onArrive = null } = {}) {
    Object.assign(this, { box, preview, onChange, onArrive, pet: SAMPLE, heads: null, mode: 'away', away: .4, x: 0, y: 0, vx: 0, vy: 0, dir: 1, act: null, queue: [], paused: false, cursor: null, drag: null, focus: null, ph: 0 });
    this.el = Object.assign(document.createElement('div'), { className: 'pal' });
    this.cv = document.createElement('canvas'); this.hit = Object.assign(document.createElement('div'), { className: 'hit' }); this.hit.dataset.hit = '';
    this.bubble = Object.assign(document.createElement('div'), { className: 'bubble', hidden: true }); this.bubble.dataset.hit = '';
    this.el.append(this.cv, this.hit); box.append(this.el, this.bubble); this.el.style.visibility = 'hidden';
    this.bubble.onclick = () => this.hush(true);
    this.hit.onpointerdown = e => { if (e.button) return; this.hit.setPointerCapture(e.pointerId); const [x, y] = this.local(e); this.drag = { x, y, dx: this.x - x, dy: this.y - y, moved: false, vx: 0, vy: 0, at: performance.now() }; e.preventDefault(); };
    this.hit.onpointermove = e => { const d = this.drag; if (!d) return; const [x, y] = this.local(e), n = performance.now(), dt = Math.max(8, n - d.at) / 1000; if (!d.moved && Math.hypot(x - d.x, y - d.y) < 5) return; d.moved = true; d.vx = d.vx * .5 + (x - d.x) / dt * .5; d.vy = d.vy * .5 + (y - d.y) / dt * .5; d.x = x; d.y = y; d.at = n; this.x = x + d.dx; this.y = y + d.dy; };
    this.hit.onpointerup = this.hit.onpointercancel = () => { const d = this.drag; this.drag = null; if (!d) return; if (d.moved) { const still = performance.now() - d.at > 90; this.vx = still ? 0 : Math.max(-1500, Math.min(1500, d.vx)); this.vy = still ? 0 : Math.max(-1500, Math.min(1500, d.vy)); this.act = { name: 'fall', t: 0 }; if (this.mode !== 'focus') this.mode = 'stay'; } else this.poke(); };
    this.last = performance.now(); this.loop = this.loop.bind(this); this.resize(); this.loop(this.last);
  }
  local(e) { const r = this.box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  resize() { this.w = this.box.clientWidth; this.h = this.box.clientHeight; const H = HEIGHT[this.pet.size] * (this.preview ? Math.min(1, this.h / 330) : 1); this.B = Math.round(H * BOX / 190); const px = Math.round(this.B * Math.min(2, devicePixelRatio || 1)); if (px !== this.px) { this.px = this.cv.width = this.cv.height = px; this.painter = new Painter(px); this.ctx = this.cv.getContext('2d'); } this.el.style.width = this.el.style.height = this.B + 'px'; }
  setPet(pet, heads) { this.pet = pet; this.heads = heads; this.resize(); if (this.paused) this.draw(); }
  get ground() { return this.h - (this.preview ? this.h * .13 : 4); }
  tricks() { return this.pet.tricks.length ? this.pet.tricks : ['wave']; }

  /* coming and going */
  async arrive(how) {
    if (this.mode !== 'away' || this.coming) return; this.coming = true;
    try { await this.onArrive?.(); } catch (e) { console.error(e); } this.coming = false; this.resize();
    const t = this.tricks(), ways = ['walk', ...['skate', 'balloon', 'peek', 'zoom'].filter(k => t.includes(k))]; how = how || pick(ways);
    this.mode = 'stay'; this.vx = this.vy = 0; this.y = this.ground; this.stayFor = rnd(4, 7) | 0; const left = Math.random() < .5, m = this.B * .4;
    this.queue = []; this.x = left ? -m : this.w + m; const home = rnd(this.w * .22, this.w * .78);
    if (how === 'balloon') { this.x = rnd(this.w * .2, this.w * .8); this.y = -10; this.act = { name: 'balloon', t: 0, down: true }; }
    else if (how === 'peek') { this.x = home; this.y = this.h + this.B; this.act = { name: 'peek', t: 0 }; }
    else this.go(how, home);
    this.queue.push(sameDay(this.pet.birthday) ? 'birthday' : 'hello'); this.onChange();
  }
  leave(how) {
    if (this.mode === 'away') return; this.hush(); this.mode = 'out'; this.focus = null; const t = this.tricks(); this.queue = [];
    how = how || pick(['walk', ...['skate', 'balloon', 'zoom'].filter(k => t.includes(k))]);
    const off = () => how === 'balloon' ? (this.act = { name: 'balloon', t: 0, down: false }) : this.go(how, this.x < this.w / 2 ? -this.B * .5 : this.w + this.B * .5, true);
    this.act = { name: 'wave', t: 0, then: off }; this.onChange();
  }
  gone() { this.mode = 'away'; this.act = null; const [a, b] = AWAY[this.pet.freq]; this.away = this.preview ? 2.5 : Math.max(4, rnd(a, b)); this.el.style.visibility = 'hidden'; this.hush(); this.onChange(); }
  shoo(seconds) { this.leave(); this.snooze = seconds; }
  come() { this.snooze = 0; if (this.mode === 'away') this.arrive(); else this.play('wave'); }
  go(name, to, exit) { this.act = { name, t: 0, to, exit }; this.dir = to > this.x ? 1 : -1; }

  /* doing things */
  play(name) {
    if (this.mode === 'away') { this.queue = []; this.arrive('walk').then(() => { this.queue = [name]; }); return; }
    if (this.mode === 'out') this.mode = 'stay'; this.start(name);
  }
  start(name) {
    const m = this.B * .35;
    if (name === 'hello') { this.act = { name: 'wave', t: 0 }; this.say(this.line()); }
    else if (name === 'birthday') { this.act = { name: 'party', t: 0 }; this.say(`Happy birthday!`); }
    else if (name === 'walk' || name === 'skate') { let to = rnd(m, this.w - m); if (Math.abs(to - this.x) < this.w * .2) to = this.x < this.w / 2 ? this.w * .8 : this.w * .2; this.go(name, to); }
    else if (name === 'zoom') { const far = this.x < this.w / 2; this.go('zoom', far ? this.w - m : m); this.act.laps = 2; }
    else if (name === 'balloon') this.act = { name, t: 0, trip: true };
    else if (name === 'peek') this.act = { name, t: 0, duck: true };
    else this.act = { name, t: 0 };
  }
  next() {
    if (this.queue.length) return this.start(this.queue.shift());
    if (this.focus) return this.start(Math.random() < .75 ? 'type' : 'nap');
    if (this.mode === 'stay') {
      if (--this.stayFor < 0 && this.pet.freq !== 'always' && this.bubble.hidden) return this.leave();
      const r = Math.random(), late = new Date().getHours(); if ((late >= 23 || late < 5) && this.tricks().includes('nap') && r < .4) return this.start('nap');
      if (r < .3) return this.start('idle'); if (r < .52) return this.start('walk'); if (r < .6) { this.say(this.line()); return this.start('talk'); }
      this.start(pick(this.tricks()));
    }
  }
  poke() {
    const now = performance.now(); this.pokes = (this.pokes || []).filter(t => now - t < 2500); this.pokes.push(now);
    if (!this.bubble.hidden) this.hush(true);
    if (this.pokes.length >= 5) { this.pokes = []; this.act = { name: 'dizzy', t: 0 }; this.say('Okay, okay! That tickles!'); } else if (this.mode !== 'out') { this.act = { name: 'love', t: 0 }; }
  }
  line() {
    const h = new Date().getHours(), n = this.pet.name || 'me', time = h < 5 ? ['Still up? Me too.', 'It’s very late, you know.'] : h < 11 ? ['Good morning!', 'Coffee first?'] : h < 14 ? ['Lunch soon?', 'What are we making?'] : h < 18 ? ['Afternoon! Just visiting.', 'You’re doing great.'] : ['Evening!', 'Nearly done for today?'];
    return pick([...time, `It’s ${n}!`, ...this.pet.lines, ...this.pet.lines]);
  }
  say(text, secs = 4, onHush = null) { this.bubble.textContent = text; this.bubble.hidden = false; this.sayLeft = secs; this.onHush = onHush; }
  hush(byUser) { this.bubble.hidden = true; const f = this.onHush; this.onHush = null; if (byUser) f?.(); }
  async remind(text) { if (this.focus) return; if (this.mode === 'away') await this.arrive('walk'); this.mode = 'stay'; this.stayFor = 3; this.queue = []; this.say(text, 45, () => this.start('party')); }
  async startFocus(min) { if (this.mode === 'away') await this.arrive('walk'); this.mode = 'stay'; this.focus = { until: Date.now() + min * 60000 }; this.queue = []; this.go('walk', this.w - this.B * .45); this.say(`${min} minutes. I’ll work too.`); this.onChange(); }
  stopFocus(done) { this.focus = null; this.stayFor = 3; if (done) { this.start('party'); this.say('We did it! Take a break.', 30); } else this.start('wave'); this.onChange(); }

  /* the clock */
  loop(now) {
    const dt = Math.min(.05, (now - this.last) / 1000); this.last = now;
    if (!this.paused) { if (this.mode === 'away') { this.away -= dt; } else this.step(dt); }
    if (this.mode === 'away' && !this.paused) { // no drawing while it is out
      const wait = Math.max(.2, Math.min(5, this.away + (this.snooze || 0)));
      if (this.away <= 0 && !this.snooze) this.arrive(); else if (this.away <= 0) { this.away = this.snooze; this.snooze = 0; }
      setTimeout(() => { const n = performance.now(); this.away -= Math.max(0, (n - now) / 1000 - .05); this.last = n; requestAnimationFrame(this.loop); }, wait * 1000); return;
    }
    requestAnimationFrame(this.loop);
  }
  step(dt) {
    if (this.focus && Date.now() >= this.focus.until) this.stopFocus(true);
    if (!this.bubble.hidden && (this.sayLeft -= dt) <= 0) this.hush();
    if (!this.act) this.next(); const a = this.act; if (!a) return;
    a.t += dt; const g = this.ground, sp = this.B * .42;
    if (this.drag?.moved) { this.draw('drag', a.t); return; }
    if (a.name === 'fall') {
      this.vy += 2600 * dt; this.x += this.vx * dt; this.y += this.vy * dt; const m = this.B * .25;
      if (this.x < m || this.x > this.w - m) { this.x = Math.max(m, Math.min(this.w - m, this.x)); this.vx *= -.6; }
      if (this.y < this.B * .6 && this.vy < 0) { this.y = this.B * .6; this.vy *= -.3; }
      if (this.y >= g) { this.y = g; const hard = this.vy; a.top = Math.max(a.top || 0, hard); if (hard > 260) { this.vy = -hard * .36; this.vx *= .6; } else { this.act = { name: a.top > 1100 ? 'dizzy' : 'idle', t: 0 }; } }
      return this.draw('drag', a.t);
    }
    if (['walk', 'zoom', 'skate'].includes(a.name)) {
      const v = sp * { walk: 1, zoom: 4.2, skate: 2.3 }[a.name], d = a.to - this.x; this.dir = d > 0 ? 1 : -1; this.y = g; const s = Math.min(Math.abs(d), v * dt); this.x += s * this.dir; this.ph += s / (this.B * .052);
      if (Math.abs(d) < 1) { if (a.exit) return this.gone(); if (a.laps > 0) { const laps = a.laps - 1; this.start('zoom'); this.act.laps = laps; } else this.act = null; }
    } else if (a.name === 'chase') {
      const cx = this.cursor ? this.cursor[0] : this.w / 2 + S(a.t * 2) * this.w * .3, d = Math.max(this.B * .3, Math.min(this.w - this.B * .3, cx)) - this.x;
      if (Math.abs(d) > this.B * .16) { this.dir = d > 0 ? 1 : -1; const s = Math.min(Math.abs(d), sp * 2.6 * dt); this.x += s * this.dir; this.ph += s / (this.B * .06); a.near = 0; } else a.near = (a.near || 0) + dt;
      if (a.t > 7 || a.near > 1) this.act = { name: 'love', t: 0 };
    } else if (a.name === 'balloon') {
      this.x += S(a.t * 1.1) * this.B * .1 * dt; const v = this.B * .62;
      if (a.trip) { const k = a.t / 6; this.y = g - S(Math.min(1, k) * Math.PI) * Math.min(this.h * .45, this.B * 1.6); if (k >= 1) this.act = null; }
      else if (a.down) { this.y += v * dt; if (this.y >= g) { this.y = g; this.act = null; } }
      else { this.y -= v * 1.5 * dt; if (this.y < -this.B * .1) return this.gone(); }
    } else if (a.name === 'peek') {
      const low = this.h + this.B * .98, half = this.h + this.B * .3, e = k => k * k * (3 - 2 * k), c = k => e(Math.max(0, Math.min(1, k))), t = a.t;
      if (a.duck) { if (t < .7) this.y = g + (low - g) * c(t / .7); else { a.duck = false; a.t = 0; } }
      else if (t < 1) this.y = low + (half - low) * c(t); else if (t < 2.2) this.y = half; else if (t < 2.7) this.y = half + (low - half) * c((t - 2.2) / .5); else if (t < 3.3) this.y = low + (half - low) * c((t - 2.7) / .4); else if (t < 3.9) this.y = half + (g - half) * c((t - 3.3) / .5) - S(c((t - 3.3) / .6) * Math.PI) * this.B * .16; else { this.y = g; this.act = null; }
    } else { this.y = g; const D = DUR[a.name] || 2.5; if (a.t >= D) { const then = a.then; this.act = null; if (then) then(); } }
    const D = DUR[a.name] || 1; this.draw(a.name === 'chase' ? (a.near ? 'idle' : 'walk') : a.name, a.t, Math.min(1, a.t / D));
  }
  draw(name = 'idle', t = 0, k = 0) {
    const p = pose(name, t, name === 'walk' || name === 'zoom' ? this.ph : undefined, k); p.flip = this.dir;
    if (this.cursor && ['idle', 'sit', 'talk'].includes(name)) { const dx = this.cursor[0] - this.x, dy = this.cursor[1] - (this.y - this.B * .4); p.lx = Math.max(-1, Math.min(1, dx / 180)) * this.dir; p.ly = Math.max(-1, Math.min(1, dy / 180)); p.tilt += p.lx * .07; }
    if (!this.bubble.hidden && name === 'idle' && this.sayLeft > 2) p.jaw = up(S(t * 13)) * .5;
    this.painter.render(this.ctx, sameDay(this.pet.birthday) ? { ...this.pet, hat: 'party' } : this.pet, p, this.heads);
    const top = this.y - this.B * OY / BOX; this.el.style.visibility = 'visible'; this.el.style.transform = `translate3d(${(this.x - this.B / 2).toFixed(1)}px,${top.toFixed(1)}px,0)`;
    if (!this.bubble.hidden) { const w = this.bubble.offsetWidth, h = this.bubble.offsetHeight, x = Math.max(8, Math.min(this.w - w - 8, this.x - w / 2)), y = Math.max(8, Math.min(this.h - h - 14, top + this.B * .15 - h)); this.bubble.style.transform = `translate(${x}px,${y}px)`; this.bubble.style.setProperty('--tail', Math.max(18, Math.min(w - 18, this.x - x)) + 'px'); }
  }
}
