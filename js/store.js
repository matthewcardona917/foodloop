// store.js - data, localStorage, and shared helpers for every page.
// There is no server. All demo data is stored in the browser's localStorage under KEY.
var KEY = 'foodloop_v1';
var CATEGORIES = ['Prepared meals', 'Bakery', 'Produce', 'Packaged / canned', 'Dairy', 'Frozen'];
var STORAGES = ['Room temperature', 'Refrigerated', 'Frozen'];
var PLACE_TYPES = ['Community fridge', 'Food bank / pantry', 'Shelter', 'Soup kitchen', 'Other nonprofit'];

// Escape text before inserting it into innerHTML to prevent user-entered HTML from being interpreted.
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function uid(p) { return p + Math.random().toString(36).slice(2, 9); }
// A datetime-local string (e.g. "2026-11-17T18:00") some hours from now
function hoursFromNow(h) {
  var d = new Date(Date.now() + h * 36e5); d.setMinutes(0, 0, 0);
  return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
}
function fmtTime(t) { // "17:30" -> "5:30 PM"
  if (!t) return '';
  var p = t.split(':'), h = +p[0];
  return ((h + 11) % 12 + 1) + ':' + p[1] + ' ' + (h >= 12 ? 'PM' : 'AM');
}
function fmtDT(s) {
  if (!s) return '';
  return new Date(s).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function seed() {
  return {
    suppliers: [
      { id: 's1', name: 'Maple Street Bakery', type: 'Bakery', hood: 'Five Points', zip: '29205', contact: 'sample@example.org', status: 'approved', sample: true },
      { id: 's2', name: 'Riverside Grocery', type: 'Grocery store', hood: 'Riverbanks', zip: '29201', contact: 'sample@example.org', status: 'approved', sample: true },
      { id: 's3', name: 'Corner Cafe', type: 'Restaurant', hood: 'Downtown', zip: '29201', contact: 'sample@example.org', status: 'approved', sample: true }
    ],
    places: [
      { id: 'p1', name: 'Eastside Community Fridge', type: 'Community fridge', hood: 'Eastover', zip: '29204', accepts: ['Prepared meals', 'Bakery', 'Produce', 'Dairy'], storage: ['Refrigerator'], open: '08:00', close: '20:00', need: 'Medium', contact: 'sample@example.org', address: '', status: 'approved', sample: true },
      { id: 'p2', name: 'Harvest Food Bank', type: 'Food bank / pantry', hood: 'Rosewood', zip: '29205', accepts: ['Packaged / canned', 'Produce', 'Frozen', 'Bakery'], storage: ['Refrigerator', 'Freezer'], open: '10:00', close: '16:00', need: 'High', contact: 'sample@example.org', address: '', status: 'approved', sample: true },
      { id: 'p3', name: 'Hope Haven Shelter', type: 'Shelter', hood: 'Downtown', zip: '29201', accepts: ['Prepared meals', 'Bakery', 'Packaged / canned', 'Dairy'], storage: ['Refrigerator'], open: '15:00', close: '21:00', need: 'High', contact: 'sample@example.org', address: '', status: 'approved', sample: true },
      { id: 'p4', name: 'Northgate Pantry', type: 'Food bank / pantry', hood: 'Northeast', zip: '29210', accepts: ['Packaged / canned', 'Produce'], storage: [], open: '09:00', close: '13:00', need: 'Low', contact: 'sample@example.org', address: '', status: 'approved', sample: true }
    ],
    listings: [
      { id: 'l1', supplierId: 's3', supplierName: 'Corner Cafe', food: 'Chicken alfredo + side salad', servings: 24, category: 'Prepared meals', storage: 'Refrigerated', details: 'Made today, unused catering order. Packed in foil trays.', hood: 'Downtown', zip: '29201', address: '', start: '15:00', end: '18:00', bestBefore: hoursFromNow(20), contact: 'sample@example.org', allergens: 'Contains dairy, wheat. Salad has no nuts.', status: 'approved', requests: [], sample: true },
      { id: 'l2', supplierId: 's1', supplierName: 'Maple Street Bakery', food: 'Day-old bread and bagels', servings: 40, category: 'Bakery', storage: 'Room temperature', details: 'Sliced loaves and plain/sesame bagels, bagged.', hood: 'Five Points', zip: '29205', address: '', start: '19:00', end: '20:30', bestBefore: hoursFromNow(36), contact: 'sample@example.org', allergens: 'Contains wheat, sesame.', status: 'approved', requests: [], sample: true },
      { id: 'l3', supplierId: 's2', supplierName: 'Riverside Grocery', food: 'Canned soup and boxed pasta', servings: 120, category: 'Packaged / canned', storage: 'Room temperature', details: 'Dented cans (no bulges), sealed boxes. 6 cases.', hood: 'Riverbanks', zip: '29201', address: '', start: '10:00', end: '15:00', bestBefore: hoursFromNow(24 * 60), contact: 'sample@example.org', allergens: 'Some soups contain wheat or dairy; check labels.', status: 'approved', requests: [], sample: true }
    ],
    prospects: [], // Scout's outreach list (filled on the Scout page)
    applications: [
      { id: 'a1', role: 'receiver', name: 'Grace Church Meal Program', type: 'Soup kitchen', hood: 'Elmwood', zip: '29204', accepts: ['Prepared meals', 'Produce'], storage: ['Refrigerator', 'Freezer'], open: '11:00', close: '14:00', need: 'High', contact: 'sample@example.org', note: 'We serve about 80 lunches a day.', status: 'pending', sample: true },
      { id: 'a2', role: 'supplier', name: 'Green Fork Restaurant', type: 'Restaurant', hood: 'Vista', zip: '29201', contact: 'sample@example.org', note: 'We have extra prepared food most Sundays.', status: 'pending', sample: true }
    ]
  };
}
function load() {
  var raw = localStorage.getItem(KEY);
  if (raw) { try { return JSON.parse(raw); } catch (e) { } }
  var db = seed(); save(db); return db;
}
function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }
function resetDemo() { localStorage.removeItem(KEY); sessionStorage.removeItem('fl_admin'); }
function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

// Add the shared header and footer to each page.
function renderChrome(active) {
  var links = [['index.html', 'Listings', 'home'], ['apply.html', 'Join', 'apply'], ['supplier.html', 'Supplier', 'supplier'], ['receiver.html', 'Receiver', 'receiver'], ['scout.html', 'Scout', 'scout'], ['admin.html', 'Admin', 'admin']];
  var nav = links.map(function (l) { return '<a href="' + l[0] + '"' + (l[2] === active ? ' class="on"' : '') + '>' + l[1] + '</a>'; }).join('');
  document.body.insertAdjacentHTML('afterbegin', '<header class="top"><div class="wrap"><a class="logo" href="index.html">Food<span>Loop</span></a><nav>' + nav + '</nav></div></header>');
  document.body.insertAdjacentHTML('beforeend', '<footer>FoodLoop is a first version built by the AI Club for the International AI Startup Challenge. Demo only: no accounts, no payments, nothing here contacts anyone. Data stays in your browser. <a href="#" id="resetDemo">Reset demo data</a></footer>');
  document.getElementById('resetDemo').onclick = function (e) { e.preventDefault(); if (confirm('Erase all data you added and restore the sample data?')) { resetDemo(); location.reload(); } };
}

// Shared form builders used by the public dialogs and supplier/receiver pages.
function opts(list, sel) { return list.map(function (o) { return '<option' + (o === sel ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join(''); }
function checks(name, list, picked) {
  return '<div class="checks">' + list.map(function (o) { return '<label><input type="checkbox" name="' + name + '" value="' + esc(o) + '"' + ((picked || []).indexOf(o) > -1 ? ' checked' : '') + '> ' + esc(o) + '</label>'; }).join('') + '</div>';
}
function listingFields() {
  return '<label>What food is it?<input name="food" required maxlength="80" placeholder="e.g. 20 trays of pasta"></label>' +
    '<div class="two"><div><label>Servings<input name="servings" type="number" min="1" required></label></div>' +
    '<div><label>Category<select name="category">' + opts(CATEGORIES) + '</select></label></div></div>' +
    '<div class="two"><div><label>How should it be kept?<select name="storage">' + opts(STORAGES) + '</select></label></div>' +
    '<div><label>Best before<input name="bestBefore" type="datetime-local" required></label></div></div>' +
    '<label>Details <small>(packaging, how much, anything helpful)</small><textarea name="details" rows="2" maxlength="300"></textarea></label>' +
    '<div class="two"><div><label>Neighborhood<input name="hood" required></label></div><div><label>ZIP<input name="zip" required pattern="[0-9]{5}" maxlength="5" inputmode="numeric"></label></div></div>' +
    '<label>Pickup address <small>(private: only the FoodLoop team sees it)</small><input name="address"></label>' +
    '<div class="two"><div><label>Pickup window starts<input name="start" type="time" required></label></div><div><label>Pickup window ends<input name="end" type="time" required></label></div></div>' +
    '<label>Allergens / packing notes<input name="allergens" placeholder="e.g. contains dairy, wheat; packed in sealed trays"></label>' +
    '<label>Contact <small>(private)</small><input name="contact" required placeholder="email or phone"></label>';
}
function placeFields(p) {
  p = p || {};
  return '<label>Place name<input name="name" required value="' + esc(p.name) + '"></label>' +
    '<label>Type<select name="type">' + opts(PLACE_TYPES, p.type) + '</select></label>' +
    '<div class="two"><div><label>Neighborhood<input name="hood" required value="' + esc(p.hood) + '"></label></div><div><label>ZIP<input name="zip" required pattern="[0-9]{5}" maxlength="5" inputmode="numeric" value="' + esc(p.zip) + '"></label></div></div>' +
    '<label>Food we accept</label>' + checks('accepts', CATEGORIES, p.accepts) +
    '<label>Cold storage we have</label>' + checks('storage', ['Refrigerator', 'Freezer'], p.storage) +
    '<div class="two"><div><label>Receiving opens<input name="open" type="time" required value="' + esc(p.open) + '"></label></div><div><label>Receiving closes<input name="close" type="time" required value="' + esc(p.close) + '"></label></div></div>' +
    '<label>How urgent is your need?<select name="need">' + opts(['High', 'Medium', 'Low'], p.need) + '</select></label>' +
    '<label>Contact <small>(private)</small><input name="contact" required value="' + esc(p.contact) + '"></label>';
}
// Read form values into a plain object; checkbox groups become arrays.
function readForm(form) {
  var o = {}, fd = new FormData(form);
  fd.forEach(function (v, k) {
    if (k === 'accepts' || k === 'storage' && form.querySelector('input[type=checkbox][name=storage]')) { (o[k] = o[k] || []).push(v); }
    else o[k] = typeof v === 'string' ? v.trim() : v;
  });
  if (form.querySelector('input[name=accepts]') && !o.accepts) o.accepts = [];
  if (form.querySelector('input[type=checkbox][name=storage]') && !o.storage) o.storage = [];
  return o;
}
function newListing(f, sup) {
  return { id: uid('l'), supplierId: sup ? sup.id : null, supplierName: sup ? sup.name : 'Community donor', food: f.food, servings: +f.servings, category: f.category, storage: f.storage, details: f.details, hood: f.hood, zip: f.zip, address: f.address, start: f.start, end: f.end, bestBefore: f.bestBefore, contact: f.contact, allergens: f.allergens, status: 'pending', requests: [] };
}
function listingCard(l, extra) {
  return '<div class="card"><div>' + (l.sample ? '<span class="badge sample">Sample</span>' : '') + '<span class="badge">' + esc(l.category) + '</span><span class="badge">' + esc(l.storage) + '</span></div>' +
    '<h3>' + esc(l.food) + '</h3><div class="meta">' + esc(l.supplierName) + ' &middot; ' + esc(l.hood) + ' ' + esc(l.zip) + '</div>' +
    '<p><b>' + esc(l.servings) + ' servings</b> &middot; pickup ' + fmtTime(l.start) + ' to ' + fmtTime(l.end) + '</p>' +
    '<p class="meta">Best before ' + fmtDT(l.bestBefore) + '</p>' + (l.details ? '<p>' + esc(l.details) + '</p>' : '') +
    (l.allergens ? '<p class="meta"><b>Allergens / packing:</b> ' + esc(l.allergens) + '</p>' : '') + (extra || '') + '</div>';
}
function placeCard(p, extra) {
  return '<div class="card"><div>' + (p.sample ? '<span class="badge sample">Sample</span>' : '') + '<span class="badge">' + esc(p.type) + '</span>' + (p.need === 'High' ? '<span class="badge warn">High need</span>' : '') + '</div>' +
    '<h3>' + esc(p.name) + '</h3><div class="meta">' + esc(p.hood) + ' ' + esc(p.zip) + '</div>' +
    '<p>Receiving ' + fmtTime(p.open) + ' to ' + fmtTime(p.close) + '</p><p class="meta"><b>Accepts:</b> ' + esc((p.accepts || []).join(', ') || 'none listed') +
    '<br><b>Cold storage:</b> ' + esc((p.storage || []).join(', ') || 'none') + '</p>' + (extra || '') + '</div>';
}
function statusBadge(s) {
  var c = { approved: 'ok', pending: 'warn', declined: 'bad', matched: 'ok', withdrawn: 'bad' }[s] || '';
  return '<span class="badge ' + c + '">' + esc(s) + '</span>';
}
