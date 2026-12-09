'use strict';
const KEY = 'pronto.v1', DAY = 864e5;
const $app = document.getElementById('app'), $layer = document.getElementById('layer');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const empty = () => ({ lists: [], bin: [], lastBackup: 0 });
const COLORS = [['Teal', '#5eead4'], ['Blue', '#60a5fa'], ['Indigo', '#a5b4fc'], ['Purple', '#c084fc'], ['Pink', '#f9a8d4'], ['Red', '#fb7185'], ['Orange', '#fb923c'], ['Yellow', '#facc15'], ['Green', '#4ade80'], ['Gray', '#cbd5e1']];
const ICONS = [['none', 'No icon', ''], ['backpack', 'Backpack', 'M6 8a6 6 0 0 1 12 0v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z M9 4.5V3h6v1.5 M9 13h6v4H9z'], ['book', 'Book', 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z M20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z'], ['laptop', 'Laptop', 'M5 5h14v10H5z M2 19h20'], ['notebook', 'Notebook', 'M6 3h12v18H6z M9 3v18 M12 8h4'], ['pen', 'Pen', 'M15 4l5 5-11 11H4v-5z M13 6l5 5'], ['glasses', 'Glasses', 'M2 14a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M14 14a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M10 14h4 M2 14l2-7 M22 14l-2-7'], ['keys', 'Keys', 'M3 15a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M10 12l9-9 M16 6l3 3 M14 8l2 2'], ['wallet', 'Wallet', 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 7l12-4v4 M16 13h2'], ['phone', 'Phone', 'M7 2h10v20H7z M11 18h2'], ['headphones', 'Headphones', 'M4 18v-5a8 8 0 0 1 16 0v5 M4 15h3v6H4z M17 15h3v6h-3z'], ['plug', 'Charger', 'M9 2v5 M15 2v5 M6 7h12v4a6 6 0 0 1-12 0z M12 17v5'], ['umbrella', 'Umbrella', 'M3 12a9 9 0 0 1 18 0z M12 12v7a2 2 0 0 0 4 0'], ['dumbbell', 'Gym', 'M6 6v12 M18 6v12 M3 9v6 M21 9v6 M6 12h12'], ['ball', 'Ball', 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M12 7l4 3-1.5 5h-5L8 10z'], ['shirt', 'Clothes', 'M8 3l-5 4 3 3 2-1v12h8V9l2 1 3-3-5-4a4 4 0 0 1-8 0z'], ['toothbrush', 'Toothbrush', 'M5 21L16 10 M14 4h6v5h-6z'], ['pill', 'Medicine', 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7z M7 10l7 7'], ['food', 'Food', 'M7 2v20 M4 2v6a3 3 0 0 0 6 0V2 M17 22V2c-3 2-4 6-4 10h4'], ['bottle', 'Water bottle', 'M10 2h4v3l2 3v13H8V8l2-3z M8 12h8'], ['train', 'Train', 'M6 3h12v13H6z M6 10h12 M8.5 13h1 M14.5 13h1 M9 20l-2 2 M15 20l2 2'], ['bus', 'Bus', 'M5 4h14v14H5z M5 11h14 M7 21v-3 M17 21v-3 M8 14.5h1 M15 14.5h1'], ['boat', 'Boat', 'M3 15h18l-3 5H6z M12 3v12 M12 4l6 9h-6'], ['house', 'Home', 'M3 11l9-8 9 8 M5 9v12h14V9 M10 21v-6h4v6'], ['star', 'Star', 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.3L12 17.8 6.5 20.4l1-6.3L3 9.7l6.2-.9z']];
const HEX = /^#[0-9a-f]{6}$/i;
const iconSvg = (k, size) => `<svg class="i" aria-hidden="true" width="${size || 22}" height="${size || 22}" viewBox="0 0 24 24"><path d="${(ICONS.find(x => x[0] === k) || ICONS[0])[2]}"></path></svg>`;
const tint = c => `--c:${c};--cb:${c}26`;

// Validates stored or imported data; returns null if it is not a Pronto structure.
function clean(d) {
  if (!d || !Array.isArray(d.lists) || !Array.isArray(d.bin)) return null;
  const list = l => {
    if (!l || typeof l.name !== 'string' || !Array.isArray(l.items)) throw new Error('bad list');
    return {
      id: String(l.id || uid()), name: l.name, daily: l.daily !== false,
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(l.time) ? l.time : '00:00',
      lastReset: Number(l.lastReset) || Date.now(), deleted: Number(l.deleted) || 0,
      color: HEX.test(l.color) ? l.color : '#5eead4',
      icon: ICONS.some(x => x[0] === l.icon) ? l.icon : 'none',
      celebrated: !!l.celebrated,
      items: l.items.map(i => {
        if (!i || typeof i.text !== 'string') throw new Error('bad item');
        return { id: String(i.id || uid()), text: i.text, done: !!i.done };
      })
    };
  };
  try { return { lists: d.lists.map(list), bin: d.bin.map(list), lastBackup: Number(d.lastBackup) || 0 }; }
  catch (e) { return null; }
}

let data = empty(), storageBroken = false;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    const parsed = clean(JSON.parse(raw));
    if (parsed) data = parsed; else storageBroken = true;
  }
} catch (e) { storageBroken = true; }

function save() {
  if (storageBroken) return;
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch (e) { ask('Could not save', 'The iPhone did not allow saving. Export a backup from Settings.', 'OK'); }
}

// Most recent moment at which a list with this reset time should have been cleared.
function boundary(time, now) {
  const [h, m] = time.split(':').map(Number), d = new Date(now);
  d.setHours(h, m, 0, 0);
  if (d.getTime() > now) d.setDate(d.getDate() - 1);
  return d.getTime();
}
function housekeeping() {
  const now = Date.now();
  let changed = false;
  for (const l of data.lists) {
    if (l.daily && l.lastReset < boundary(l.time, now)) {
      l.items.forEach(i => i.done = false);
      l.celebrated = false;
      l.lastReset = now; changed = true;
      if (view.missed === l.id) view.missed = null;
    }
  }
  const kept = data.bin.filter(l => now - l.deleted < 30 * DAY);
  if (kept.length !== data.bin.length) { data.bin = kept; changed = true; }
  if (changed) save();
  return changed;
}

const newForm = () => ({ name: '', daily: false, time: '00:00', color: '#5eead4', icon: 'none' });
const view = { screen: 'home', id: null, edit: false, missed: null, undo: null, form: newForm() };
const current = () => data.lists.find(l => l.id === view.id);
const done = l => l.items.filter(i => i.done).length;
const full = l => l.items.length > 0 && done(l) === l.items.length;
const status = l => full(l) ? 'Ready' : done(l) + '/' + l.items.length;
const started = l => done(l) > 0 && !full(l);

function go(screen, id) {
  clearTimeout(undoTimer);
  Object.assign(view, { screen, id: id || null, edit: false, undo: null });
  if (screen === 'new') view.form = newForm();
  render(); window.scrollTo(0, 0);
}

function ask(title, text, yes, onYes, extra) {
  $layer.innerHTML = `<div class="overlay"><div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <h2>${esc(title)}</h2><p>${esc(text)}</p>
    <button class="primary" data-d="yes">${esc(yes)}</button>
    ${extra ? `<button data-d="extra">${esc(extra.label)}</button>` : ''}
    ${onYes ? '<button data-d="no">Cancel</button>' : ''}</div></div>`;
  $layer.firstElementChild.onclick = e => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    $layer.innerHTML = '';
    if (b.dataset.d === 'yes' && onYes) onYes();
    if (b.dataset.d === 'extra') extra.run();
  };
}

const back = '<div><button class="link" data-a="home">Back</button></div>';
function pickers(color, icon) {
  const preset = COLORS.some(x => x[1] === color);
  return `<span class="label">Color</span><div class="grid">
    ${COLORS.map(([n, c]) => `<button class="swatch" style="background:${c}" data-a="color" data-v="${c}" aria-label="${n}" aria-pressed="${c === color}"></button>`).join('')}
    <label class="custom ${preset ? '' : 'on'}">Custom<input type="color" data-c="customColor" value="${color}" aria-label="Custom color"></label></div>
    <span class="label">Icon</span><div class="grid">
    ${ICONS.map(([k, n]) => `<button class="tile ${k === 'none' ? 'none' : ''}" data-a="icon" data-v="${k}" aria-label="${n}" aria-pressed="${k === icon}">${iconSvg(k)}</button>`).join('')}</div>`;
}
const resetFields = (daily, time, c) => `<label class="between label">Daily reset<input type="checkbox" data-c="${c}" ${daily ? 'checked' : ''}></label>
    ${daily ? `<input type="time" data-c="${c}Time" aria-label="Reset time" value="${time}">` : ''}`;
const screens = {
  home() {
    const now = Date.now();
    const missed = data.lists.find(l => l.id === view.missed && !full(l));
    return `<h1 class="logo">Pronto</h1>
    ${storageBroken ? '<div class="banner"><span>Saved data could not be read. Changes will not be saved until you import a backup.</span></div>' : ''}
    ${missed ? `<div class="banner"><span>Not everything is checked in ${esc(missed.name)}</span><button class="link" data-a="dismiss">OK</button></div>` : ''}
    <div class="grow">${data.lists.map(l => `<button class="card ${full(l) ? 'done' : ''}" style="${tint(l.color)}" data-a="open" data-id="${esc(l.id)}">
      <span class="row" style="gap:12px"><span class="chip">${iconSvg(l.icon)}</span>
      <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px"><span class="row" style="justify-content:space-between"><span class="name">${esc(l.name)}</span><span class="status">${status(l)}</span></span>
      <span class="small muted">${l.daily ? 'Resets daily at ' + l.time : 'Manual reset only'}</span></span></span>
      <span class="bar"><i style="width:${l.items.length ? 100 * done(l) / l.items.length : 0}%"></i></span></button>`).join('') || '<p class="muted">No lists yet. Create your first one.</p>'}</div>
    <div class="bottom"><button class="primary" data-a="new">New list</button>
    <div class="between"><button class="link muted" data-a="bin">Bin (${data.bin.length})</button><button class="link muted" data-a="settings">Settings</button></div></div>`;
  },
  new() {
    const f = view.form;
    return `${back}<h1>New list</h1><form id="newForm" class="form" autocomplete="off">
    <label for="n" class="label">Name</label><input id="n" data-c="formName" placeholder="List name" required maxlength="60" value="${esc(f.name)}">
    ${resetFields(f.daily, f.time, 'formDaily')}
    ${pickers(f.color, f.icon)}
    <button class="primary">Create list</button></form>`;
  },
  list() {
    const l = current();
    const top = `<div class="between"><button class="link" data-a="leave">Back</button><button class="link" data-a="edit">${view.edit ? 'Done' : 'Edit'}</button></div>`;
    if (view.edit) return `${top}
      <input data-c="listName" aria-label="List name" value="${esc(l.name)}" maxlength="60">
      ${resetFields(l.daily, l.time, 'daily')}
      ${pickers(l.color, l.icon)}
      <div class="grow">${l.items.map(i => `<div class="row edit-row" data-id="${esc(i.id)}">
        <button class="handle" aria-label="Drag to reorder, or use arrow keys">&#8801;</button>
        <input data-c="itemName" aria-label="Item name" value="${esc(i.text)}" maxlength="100">
        <button class="link danger" data-a="remove">Remove</button></div>`).join('')}</div>
      <button data-a="duplicate">Duplicate list</button><button class="link danger" data-a="trash">Delete list</button>`;
    return `${top}
      <div class="row" style="gap:12px"><span class="chip">${iconSvg(l.icon)}</span><h1 style="flex:1;min-width:0">${esc(l.name)}</h1><span class="status" style="font-size:20px">${status(l)}</span></div>
      <div class="grow">${l.items.map(i => `<button class="item" data-a="toggle" data-id="${esc(i.id)}" aria-pressed="${i.done}"><span class="box">${i.done ? '&#10003;' : ''}</span><span class="text">${esc(i.text)}</span></button>`).join('') || '<p class="muted">Add your first item below.</p>'}</div>
      <div class="bottom"><form id="addForm" class="row" autocomplete="off"><input id="item" aria-label="New item" placeholder="Add an item" maxlength="100" enterkeyhint="done"><button>Add</button></form>
      ${full(l) && !l.celebrated ? '<button class="allset" data-a="party">All set</button>' : ''}
      <button data-a="uncheck">Uncheck all</button></div>`;
  },
  bin() {
    return `${back}<h1>Bin</h1><p class="muted">Lists are removed for good after 30 days.</p>
    ${data.bin.map(l => `<div class="panel between" data-id="${esc(l.id)}"><span style="flex:1;overflow-wrap:anywhere">${esc(l.name)}<br><span class="small muted">${Math.max(1, Math.ceil(30 - (Date.now() - l.deleted) / DAY))} days left</span></span>
      <button class="link" data-a="restore">Restore</button><button class="link danger" data-a="destroy">Delete</button></div>`).join('') || '<p class="muted">The bin is empty.</p>'}`;
  },
  settings() {
    return `${back}<h1>Settings</h1>
    <p class="muted" style="color:#c3c9d3;line-height:1.5">Pronto keeps your lists only on this iPhone. Export a backup file to iCloud Drive, so you can restore your lists if you change phone or the app data is erased.</p>
    <p class="muted">${data.lastBackup ? 'Last backup: ' + new Date(data.lastBackup).toLocaleString('en-GB') : 'No backup yet'}</p>
    <button data-a="export">Export backup</button><button data-a="import">Import backup</button>
    <input type="file" id="file" accept=".json,application/json" hidden>`;
  }
};

function render() {
  if (view.screen === 'list' && !current()) view.screen = 'home';
  const c = view.screen === 'list' ? current().color : view.screen === 'new' ? view.form.color : '#5eead4';
  $app.style.cssText = tint(c);
  $app.innerHTML = screens[view.screen]() + (view.undo && view.screen === 'list' ? `<div class="toast"><span>${esc(view.undo.item.text)} removed</span><button class="link" data-a="undo">Undo</button></div>` : '');
}
const commit = () => { save(); render(); };

let undoTimer;
async function exportBackup() {
  const stamp = Date.now(), name = `pronto-backup-${new Date().toLocaleDateString('sv-SE')}.json`;
  const text = JSON.stringify({ app: 'pronto', version: 1, lists: data.lists, bin: data.bin }, null, 2);
  const file = new File([text], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    data.lastBackup = stamp; commit();
  } catch (e) {
    if (e.name !== 'AbortError') ask('Export failed', 'The backup could not be created. Try again.', 'OK');
  }
}
async function importBackup(file) {
  let found = null;
  try {
    const d = JSON.parse(await file.text());
    if (d.app === 'pronto') found = clean(d);
  } catch (e) { /* handled below */ }
  if (!found) return ask('Not a Pronto backup', 'Nothing was changed.', 'OK');
  const add = () => {
    for (const key of ['lists', 'bin']) data[key].push(...found[key].map(l => ({ ...l, id: uid() })));
    storageBroken = false; commit();
  };
  const replace = () => ask('Replace everything?', 'Your current lists and bin will be overwritten.', 'Replace', () => {
    data.lists = found.lists; data.bin = found.bin; storageBroken = false; housekeeping(); commit();
  });
  ask('Import backup', `${found.lists.length} lists found. Add them to your current ones, or replace everything?`, 'Add', add, { label: 'Replace', run: replace });
}

let tickBusy = false;
function party() {
  const l = current();
  if (tickBusy || !l) return;
  tickBusy = true;
  const box = document.createElement('div');
  box.className = 'tick'; box.setAttribute('role', 'status'); box.setAttribute('aria-label', 'All set');
  box.innerHTML = '<div><svg class="i" aria-hidden="true" width="80" height="80" viewBox="0 0 24 24" style="stroke-width:3"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></div>';
  document.body.appendChild(box);
  setTimeout(() => {
    box.remove(); tickBusy = false;
    l.celebrated = true; commit();
  }, 3000);
}

const actions = {
  home: () => go('home'), new: () => go('new'), bin: () => go('bin'), settings: () => go('settings'),
  open: id => go('list', id),
  dismiss: () => { view.missed = null; render(); },
  export: () => exportBackup(),
  import: () => document.getElementById('file').click(),
  edit: () => { view.edit = !view.edit; view.undo = null; render(); },
  leave: () => {
    const l = current(), missing = l.items.filter(i => !i.done);
    if (!missing.length) return go('home');
    ask('Not everything is checked', 'Leave this list anyway?', 'Leave anyway', () => go('home'));
  },
  toggle: id => { const l = current(), i = l.items.find(x => x.id === id); i.done = !i.done; if (!i.done) l.celebrated = false; commit(); },
  uncheck: () => { const l = current(); l.items.forEach(i => i.done = false); l.celebrated = false; commit(); },
  color: (id, v) => { if (view.screen === 'new') view.form.color = v; else current().color = v; commit(); },
  icon: (id, v) => { if (view.screen === 'new') view.form.icon = v; else current().icon = v; commit(); },
  party,
  remove: id => {
    const l = current(), at = l.items.findIndex(i => i.id === id);
    view.undo = { listId: l.id, at, item: l.items.splice(at, 1)[0] };
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { view.undo = null; const t = $app.querySelector('.toast'); if (t) t.remove(); }, 5000);
    commit();
  },
  undo: () => {
    const u = view.undo, l = data.lists.find(x => x.id === u.listId);
    l.items.splice(u.at, 0, u.item); view.undo = null; commit();
  },
  duplicate: () => {
    const l = current();
    const copy = { ...l, id: uid(), name: l.name + ' copy', lastReset: Date.now(), celebrated: false, items: l.items.map(i => ({ id: uid(), text: i.text, done: false })) };
    data.lists.push(copy); save(); go('list', copy.id);
  },
  trash: () => ask('Move to bin?', 'You can restore it for 30 days.', 'Move to bin', () => {
    const l = current();
    data.lists = data.lists.filter(x => x !== l);
    data.bin.push({ ...l, deleted: Date.now() }); save(); go('home');
  }),
  restore: id => {
    const l = data.bin.find(x => x.id === id);
    data.bin = data.bin.filter(x => x !== l);
    data.lists.push({ ...l, deleted: 0 }); housekeeping(); commit();
  },
  destroy: id => {
    const l = data.bin.find(x => x.id === id);
    ask('Delete permanently?', l.name + ' cannot be recovered.', 'Delete', () => { data.bin = data.bin.filter(x => x !== l); commit(); });
  }
};

$app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const holder = b.closest('[data-id]');
  actions[b.dataset.a](holder && holder.dataset.id, b.dataset.v);
});
$app.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'newForm') {
    const name = document.getElementById('n').value.trim();
    if (!name) return;
    const f = view.form;
    const l = { id: uid(), name, daily: f.daily, time: f.time || '00:00', color: f.color, icon: f.icon, celebrated: false, lastReset: Date.now(), deleted: 0, items: [] };
    data.lists.push(l); save(); go('list', l.id);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } else {
    const text = document.getElementById('item').value.trim();
    if (!text) return;
    const l = current();
    l.items.push({ id: uid(), text, done: false }); l.celebrated = false;
    commit(); document.getElementById('item').focus();
  }
});
// Text fields save while typing, without redrawing, so taps on other buttons are not lost.
$app.addEventListener('input', e => {
  const c = e.target.dataset.c;
  if (c === 'formName') { view.form.name = e.target.value; return; }
  if (c !== 'listName' && c !== 'itemName') return;
  const value = e.target.value.trim();
  if (!value) return;
  if (c === 'listName') current().name = value;
  else current().items.find(i => i.id === e.target.closest('[data-id]').dataset.id).text = value;
  save();
});
$app.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.c === 'formDaily') { view.form.daily = t.checked; render(); }
  if (t.dataset.c === 'formDailyTime' && t.value) view.form.time = t.value;
  if (t.dataset.c === 'customColor' && HEX.test(t.value)) actions.color(null, t.value);
  if (t.id === 'file' && t.files[0]) { importBackup(t.files[0]); t.value = ''; }
  if (t.dataset.c === 'daily') { const l = current(); l.daily = t.checked; l.lastReset = Date.now(); commit(); }
  if (t.dataset.c === 'dailyTime' && t.value) { const l = current(); l.time = t.value; l.lastReset = Date.now(); save(); }
});

function reorder(from, to) {
  const items = current().items;
  to = Math.max(0, Math.min(items.length - 1, to));
  items.splice(to, 0, items.splice(from, 1)[0]);
  commit();
}
$app.addEventListener('pointerdown', e => {
  const handle = e.target.closest('.handle');
  if (!handle) return;
  const row = handle.closest('.edit-row'), rows = [...$app.querySelectorAll('.edit-row')];
  const from = rows.indexOf(row), startY = e.clientY + window.scrollY, step = row.offsetHeight + 10;
  let dy = 0;
  handle.setPointerCapture(e.pointerId);
  row.classList.add('dragging');
  const move = ev => { dy = ev.clientY + window.scrollY - startY; row.style.transform = `translateY(${dy}px)`; };
  const end = () => {
    handle.removeEventListener('pointermove', move);
    handle.removeEventListener('pointerup', end);
    handle.removeEventListener('pointercancel', end);
    reorder(from, from + Math.round(dy / step));
  };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
});
$app.addEventListener('keydown', e => {
  if (!e.target.classList.contains('handle') || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const rows = [...$app.querySelectorAll('.edit-row')], from = rows.indexOf(e.target.closest('.edit-row'));
  const to = from + (e.key === 'ArrowUp' ? -1 : 1);
  reorder(from, to);
  const moved = $app.querySelectorAll('.handle')[Math.max(0, Math.min(rows.length - 1, to))];
  moved.focus();
});

// Redraw only when something was reset, and never while the user is typing.
function tick() {
  if (housekeeping() && !(document.activeElement && document.activeElement.tagName === 'INPUT')) render();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    // Remember a half-checked list, to remind the user next time.
    const open = view.screen === 'list' && current();
    try { if (open && started(open)) localStorage.setItem(KEY + '.open', open.id); else localStorage.removeItem(KEY + '.open'); } catch (e) { /* optional */ }
  } else tick();
});
setInterval(tick, 15000);

try {
  // Set only if the app was closed while a list was half checked.
  view.missed = localStorage.getItem(KEY + '.open');
  localStorage.removeItem(KEY + '.open');
} catch (e) { /* optional */ }
housekeeping();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
