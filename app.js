'use strict';
const KEY = 'pronto.v1', DAY = 864e5;
const $app = document.getElementById('app'), $layer = document.getElementById('layer');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const empty = () => ({ lists: [], bin: [], lastBackup: 0, snooze: 0 });

// Validates stored or imported data; returns null if it is not a Pronto structure.
function clean(d) {
  if (!d || !Array.isArray(d.lists) || !Array.isArray(d.bin)) return null;
  const list = l => {
    if (!l || typeof l.name !== 'string' || !Array.isArray(l.items)) throw new Error('bad list');
    return {
      id: String(l.id || uid()), name: l.name, daily: l.daily !== false,
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(l.time) ? l.time : '00:00',
      lastReset: Number(l.lastReset) || Date.now(), deleted: Number(l.deleted) || 0,
      items: l.items.map(i => {
        if (!i || typeof i.text !== 'string') throw new Error('bad item');
        return { id: String(i.id || uid()), text: i.text, done: !!i.done };
      })
    };
  };
  try { return { lists: d.lists.map(list), bin: d.bin.map(list), lastBackup: Number(d.lastBackup) || 0, snooze: Number(d.snooze) || 0 }; }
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
      l.lastReset = now; changed = true;
      if (view.missed === l.id) view.missed = null;
    }
  }
  const kept = data.bin.filter(l => now - l.deleted < 30 * DAY);
  if (kept.length !== data.bin.length) { data.bin = kept; changed = true; }
  if (changed) save();
  return changed;
}

const view = { screen: 'home', id: null, edit: false, missed: null, undo: null };
const current = () => data.lists.find(l => l.id === view.id);
const done = l => l.items.filter(i => i.done).length;
const full = l => l.items.length > 0 && done(l) === l.items.length;
const status = l => full(l) ? 'Ready' : done(l) + '/' + l.items.length;
const started = l => done(l) > 0 && !full(l);

function go(screen, id) {
  clearTimeout(undoTimer);
  Object.assign(view, { screen, id: id || null, edit: false, undo: null });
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
const screens = {
  home() {
    const now = Date.now();
    const remind = data.lists.length && now - data.lastBackup > 14 * DAY && now > data.snooze;
    const missed = data.lists.find(l => l.id === view.missed && !full(l));
    return `<h1 class="logo">Pronto</h1>
    ${storageBroken ? '<div class="banner"><span>Saved data could not be read. Changes will not be saved until you import a backup.</span></div>' : ''}
    ${missed ? `<div class="banner"><span>Not checked in ${esc(missed.name)}: ${esc(missed.items.filter(i => !i.done).map(i => i.text).join(', '))}</span><button class="link" data-a="dismiss">OK</button></div>` : ''}
    ${remind ? '<div class="banner"><span>Your lists are not backed up</span><button class="link" data-a="export">Back up</button><button class="link muted" data-a="later">Later</button></div>' : ''}
    <div class="grow">${data.lists.map(l => `<button class="card ${full(l) ? 'done' : ''}" data-a="open" data-id="${esc(l.id)}">
      <span class="row" style="justify-content:space-between"><span class="name">${esc(l.name)}</span><span class="accent">${status(l)}</span></span>
      <span class="small muted">${l.daily ? 'Resets daily at ' + l.time : 'Manual reset only'}</span>
      <span class="bar"><i style="width:${l.items.length ? 100 * done(l) / l.items.length : 0}%"></i></span></button>`).join('') || '<p class="muted">No lists yet. Create your first one.</p>'}</div>
    <div class="bottom"><button class="primary" data-a="new">New list</button>
    <div class="between"><button class="link muted" data-a="bin">Bin (${data.bin.length})</button><button class="link muted" data-a="settings">Settings</button></div></div>`;
  },
  new() {
    return `${back}<h1>New list</h1><form id="newForm" class="grow" autocomplete="off">
    <label for="n">Name</label><input id="n" placeholder="List name" required maxlength="60">
    <label class="between">Daily reset<input id="daily" type="checkbox" checked></label>
    <div id="timeRow" class="grow" style="flex:none"><label for="t">Reset time</label><input id="t" type="time" value="00:00"></div>
    <button class="primary">Create list</button></form>`;
  },
  list() {
    const l = current();
    const top = `<div class="between"><button class="link" data-a="leave">Back</button><button class="link" data-a="edit">${view.edit ? 'Done' : 'Edit'}</button></div>`;
    if (view.edit) return `${top}
      <input data-c="listName" aria-label="List name" value="${esc(l.name)}" maxlength="60">
      <label class="between">Daily reset<input type="checkbox" data-c="daily" ${l.daily ? 'checked' : ''}></label>
      ${l.daily ? `<input type="time" data-c="time" aria-label="Reset time" value="${l.time}">` : ''}
      <div class="grow">${l.items.map(i => `<div class="row edit-row" data-id="${esc(i.id)}">
        <button class="handle" aria-label="Drag to reorder, or use arrow keys">&#8801;</button>
        <input data-c="itemName" aria-label="Item name" value="${esc(i.text)}" maxlength="100">
        <button class="link danger" data-a="remove">Remove</button></div>`).join('')}</div>
      <button data-a="duplicate">Duplicate list</button><button class="link danger" data-a="trash">Delete list</button>`;
    return `${top}
      <div class="between"><h1>${esc(l.name)}</h1><span class="accent" style="font-size:20px">${status(l)}</span></div>
      <div class="grow">${l.items.map(i => `<button class="item" data-a="toggle" data-id="${esc(i.id)}" aria-pressed="${i.done}"><span class="box">${i.done ? '&#10003;' : ''}</span><span class="text">${esc(i.text)}</span></button>`).join('') || '<p class="muted">Add your first item below.</p>'}</div>
      <div class="bottom"><form id="addForm" class="row" autocomplete="off"><input id="item" aria-label="New item" placeholder="Add an item" maxlength="100" enterkeyhint="done"><button>Add</button></form>
      ${full(l) ? '<button class="primary" data-a="party">All set</button>' : ''}
      <button class="link" data-a="uncheck">Uncheck all</button></div>`;
  },
  bin() {
    return `${back}<h1>Bin</h1><p class="muted">Lists are removed for good after 30 days.</p>
    ${data.bin.map(l => `<div class="panel between" data-id="${esc(l.id)}"><span style="flex:1;overflow-wrap:anywhere">${esc(l.name)}<br><span class="small muted">${Math.max(1, Math.ceil(30 - (Date.now() - l.deleted) / DAY))} days left</span></span>
      <button class="link" data-a="restore">Restore</button><button class="link danger" data-a="destroy">Delete</button></div>`).join('') || '<p class="muted">The bin is empty.</p>'}`;
  },
  settings() {
    return `${back}<h1>Settings</h1>
    <p class="muted">${data.lastBackup ? 'Last backup: ' + new Date(data.lastBackup).toLocaleString('en-GB') : 'No backup yet'}</p>
    <button data-a="export">Export backup</button><button data-a="import">Import backup</button>
    <input type="file" id="file" accept=".json,application/json" hidden>`;
  }
};

function render() {
  if (view.screen === 'list' && !current()) view.screen = 'home';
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

function party() {
  const box = document.createElement('div'), colors = ['#5eead4', '#f5dc9a', '#ff9b9b', '#a5b4fc', '#ffffff'];
  box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  for (let n = 0; n < 90; n++) {
    const p = document.createElement('i');
    p.style.cssText = `left:${Math.random() * 100}%;width:${6 + Math.random() * 5}px;height:${9 + Math.random() * 8}px;background:${colors[n % 5]};animation-duration:${1.8 + Math.random() * 1.5}s;animation-delay:${Math.random() * .6}s`;
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4200);
}

const actions = {
  home: () => go('home'), new: () => go('new'), bin: () => go('bin'), settings: () => go('settings'),
  open: id => go('list', id),
  dismiss: () => { view.missed = null; render(); },
  later: () => { data.snooze = Date.now() + 3 * DAY; commit(); },
  export: () => exportBackup(),
  import: () => document.getElementById('file').click(),
  edit: () => { view.edit = !view.edit; view.undo = null; render(); },
  leave: () => {
    const l = current(), missing = l.items.filter(i => !i.done);
    if (!missing.length) return go('home');
    ask('Not checked yet', missing.map(i => i.text).join(', '), 'Leave anyway', () => go('home'));
  },
  toggle: id => { const i = current().items.find(x => x.id === id); i.done = !i.done; commit(); },
  uncheck: () => { current().items.forEach(i => i.done = false); commit(); },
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
    const copy = { ...l, id: uid(), name: l.name + ' copy', lastReset: Date.now(), items: l.items.map(i => ({ id: uid(), text: i.text, done: false })) };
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
  actions[b.dataset.a](holder && holder.dataset.id);
});
$app.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'newForm') {
    const name = document.getElementById('n').value.trim();
    if (!name) return;
    const l = { id: uid(), name, daily: document.getElementById('daily').checked, time: document.getElementById('t').value || '00:00', lastReset: Date.now(), deleted: 0, items: [] };
    data.lists.push(l); save(); go('list', l.id);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } else {
    const text = document.getElementById('item').value.trim();
    if (!text) return;
    current().items.push({ id: uid(), text, done: false });
    commit(); document.getElementById('item').focus();
  }
});
// Text fields save while typing, without redrawing, so taps on other buttons are not lost.
$app.addEventListener('input', e => {
  const c = e.target.dataset.c;
  if (c !== 'listName' && c !== 'itemName') return;
  const value = e.target.value.trim();
  if (!value) return;
  if (c === 'listName') current().name = value;
  else current().items.find(i => i.id === e.target.closest('[data-id]').dataset.id).text = value;
  save();
});
$app.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'daily') document.getElementById('timeRow').hidden = !t.checked;
  if (t.id === 'file' && t.files[0]) { importBackup(t.files[0]); t.value = ''; }
  if (t.dataset.c === 'daily') { const l = current(); l.daily = t.checked; l.lastReset = Date.now(); commit(); }
  if (t.dataset.c === 'time' && t.value) { const l = current(); l.time = t.value; l.lastReset = Date.now(); save(); }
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
