// Desktop mode: the page becomes a see-through window over the whole screen that
// ignores the mouse everywhere except on the pet itself.
const LIVE_WINDOW = { frame: false, transparent: true, alwaysOnTop: true, hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, roundedCorners: false, dragHeight: 0 };
const STUDIO_WINDOW = { titleBarStyle: 'default', width: 1180, height: 800, minWidth: 420, minHeight: 560 };

async function appIcon(pet, heads, template) {
  const c = mk(template ? 64 : 256), x = c.getContext('2d');
  if (template) { x.fillStyle = '#000'; for (const [a, b, r, s] of [[32, 42, 15, 12], [12, 27, 6, 8], [25, 14, 6, 9], [40, 14, 6, 9], [53, 27, 6, 8]]) { ell(x, a, b, r, s); x.fill(); } return c.toDataURL('image/png'); }
  x.beginPath(); x.roundRect(12, 12, 232, 232, 54); x.fillStyle = '#ff9db8'; x.fill(); x.save(); x.clip(); const a = mk(420), p = pose('idle', 0); p.shadow = 0; new Painter(420).render(a.getContext('2d'), pet, p, heads); x.drawImage(a, -82, -52); x.restore(); return c.toDataURL('image/png');
}

async function runLive(desktop, pet, heads, backToStudio) {
  document.documentElement.classList.add('live');
  const box = document.getElementById('desk'); box.hidden = false; const win = desktop.window;
  let ignoring = null, menu = null; const ignore = async v => { if (v === ignoring) return; ignoring = v; try { await win.setIgnoreMouseEvents(v, { forward: true }); } catch (e) { ignoring = null; throw e; } };
  await ignore(true); // must succeed before the window covers the screen
  let area = null;
  const cover = async () => { // visit whichever screen the cursor is on
    const [pt, all] = await Promise.all([desktop.screen.getCursorScreenPoint(), desktop.screen.getAllDisplays()]);
    const d = all.find(({ bounds: b }) => pt.x >= b.x && pt.x < b.x + b.width && pt.y >= b.y && pt.y < b.y + b.height) || all[0], w = d.workArea;
    if (!area || ['x', 'y', 'width', 'height'].some(k => area[k] !== w[k])) { await win.setBounds(w); area = await win.getBounds(); await new Promise(r => setTimeout(r, 120)); }
  };
  await win.setVisibleOnAllWorkspaces(true).catch(() => {}); await cover();
  const life = new Life(box, { onArrive: () => { const was = area; area = null; return cover().catch(e => { area = was; console.error(e); }); }, onChange: () => tray() });
  life.setPet(pet, heads); addEventListener('resize', () => life.resize());

  const over = (x, y) => !!document.elementFromPoint(x, y)?.closest('[data-hit]');
  const track = (x, y) => { life.cursor = [x, y]; ignore(!(life.drag || menu || over(x, y))).catch(console.error); };
  addEventListener('mousemove', e => track(e.clientX, e.clientY));
  setInterval(async () => { if (life.mode === 'away' || life.drag || !area) return; try { const p = await desktop.screen.getCursorScreenPoint(); track(p.x - area.x, p.y - area.y); } catch {} }, 140);

  const stop = () => life.focus ? life.stopFocus(false) : life.startFocus(25), here = () => life.mode !== 'away';
  const items = () => [
    { label: here() ? 'Wave at me' : 'Come here', click: () => life.come() },
    { label: 'Do a trick', click: () => life.play(pick(life.tricks())) },
    { label: 'Give a snack', click: () => life.play('snack') },
    { label: life.focus ? 'Stop focus timer' : 'Focus with me, 25 min', click: stop },
    { type: 'separator' },
    ...(here() ? [{ label: 'Go away for now', click: () => life.leave() }] : []),
    { label: 'Shoo for an hour', click: () => life.shoo(3600) },
    { type: 'separator' },
    { label: 'Open the studio', click: backToStudio },
  ];
  let paw = await appIcon(pet, heads, true), trayOn = true;
  const tray = async () => { if (!trayOn || !paw) return; const title = life.focus ? Math.ceil((life.focus.until - Date.now()) / 60000) + ' min' : ''; try { await desktop.tray.set({ icon: paw, ...(title ? { title } : {}), toolTip: pet.name, menu: items() }); } catch (e) { trayOn = false; console.warn('No menu bar item:', e.message); } };
  tray(); setInterval(() => life.focus && tray(), 30000);
  desktop.globalShortcut.register('Alt+Shift+P', () => here() ? life.leave() : life.come()).catch(e => console.warn('No shortcut:', e.message));

  const close = () => { menu?.remove(); menu = null; };
  box.addEventListener('contextmenu', e => {
    e.preventDefault(); if (!e.target.closest('[data-hit]')) return; close();
    menu = Object.assign(document.createElement('div'), { className: 'menu' }); menu.dataset.hit = '';
    for (const it of items()) menu.append(it.type ? document.createElement('hr') : Object.assign(document.createElement('button'), { textContent: it.label, onclick: () => { close(); it.click(); } }));
    box.append(menu); menu.style.left = Math.min(e.clientX, innerWidth - menu.offsetWidth - 8) + 'px'; menu.style.top = Math.max(8, Math.min(e.clientY - menu.offsetHeight, innerHeight - menu.offsetHeight - 8)) + 'px';
  });
  addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target)) close(); }, true); addEventListener('blur', close);

  let water = Date.now(), stretch = Date.now();
  setInterval(() => { const n = Date.now(); if (pet.water && n - water > 60 * 60e3) { water = n; life.remind('Water break! Have a sip.'); } else if (pet.stretch && n - stretch > 50 * 60e3) { stretch = n; life.remind('Stand up and stretch with me!'); } }, 20000);
  return life;
}
