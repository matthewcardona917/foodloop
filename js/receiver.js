renderChrome('receiver');
var who = document.getElementById('who');
function fillWho() { var keep = who.value; who.innerHTML = load().places.filter(function (p) { return p.status === 'approved'; }).map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join(''); if (keep) who.value = keep; }
function draw() {
  var db = load(), p = byId(db.places, who.value), el = document.getElementById('body');
  if (!p) { el.innerHTML = '<div class="empty">No approved places yet. Apply on the Join page, then approve it on the Admin page.</div>'; return; }
  var avail = db.listings.filter(function (l) { return l.status === 'approved'; });
  var mine = db.listings.filter(function (l) { return l.status === 'matched' && l.matchedPlaceId === p.id; });
  var h = '<h2>Food coming to you</h2><div class="grid">' + (mine.map(function (l) { return listingCard(l, '<p><span class="badge ok">Matched to you</span></p><p class="meta">Pickup window ' + fmtTime(l.start) + ' to ' + fmtTime(l.end) + '. Inspect before serving.</p>'); }).join('') || '<div class="empty">Nothing matched yet.</div>') + '</div>';
  h += '<h2>Request food</h2><p class="meta">Asking does not guarantee a match. The admin sees your request next to the matcher suggestions.</p><div class="grid">';
  h += avail.map(function (l) {
    var asked = (l.requests || []).indexOf(p.id) > -1;
    return listingCard(l, asked ? '<p><span class="badge ok">You requested this</span> <button class="btn alt sm" data-un="' + l.id + '">Cancel</button></p>' : '<button class="btn sm" data-ask="' + l.id + '">Request this food</button>');
  }).join('') + '</div>' + (avail.length ? '' : '<div class="empty">No food available right now.</div>');
  h += '<h2>Your place details</h2><div class="card" style="max-width:600px"><form id="prof">' + placeFields(p) + '<div class="row" style="margin-top:14px"><button class="btn">Save changes</button><span id="saved" class="meta" hidden>Saved.</span></div></form></div>';
  el.innerHTML = h;
  el.querySelectorAll('[data-ask]').forEach(function (b) { b.onclick = function () { var d = load(), l = byId(d.listings, b.dataset.ask); l.requests = l.requests || []; l.requests.push(p.id); save(d); draw(); }; });
  el.querySelectorAll('[data-un]').forEach(function (b) { b.onclick = function () { var d = load(), l = byId(d.listings, b.dataset.un); l.requests = l.requests.filter(function (x) { return x !== p.id; }); save(d); draw(); }; });
  document.getElementById('prof').onsubmit = function (e) {
    e.preventDefault(); var d = load(), f = readForm(e.target), q = byId(d.places, p.id);
    ['name', 'type', 'hood', 'zip', 'open', 'close', 'need', 'contact'].forEach(function (k) { q[k] = f[k]; }); q.accepts = f.accepts || []; q.storage = f.storage || [];
    save(d); fillWho(); document.getElementById('saved').hidden = false;
  };
}
who.onchange = draw; fillWho(); draw();
