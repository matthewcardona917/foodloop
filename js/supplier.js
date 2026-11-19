renderChrome('supplier');
var who = document.getElementById('who'), dlg = document.getElementById('dNew');
function sups() { return load().suppliers.filter(function (s) { return s.status === 'approved'; }); }
function fillWho() { var keep = who.value; who.innerHTML = sups().map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join(''); if (keep) who.value = keep; }
function draw() {
  var db = load(), s = byId(db.suppliers, who.value);
  if (!s) { document.getElementById('body').innerHTML = '<div class="empty">No approved suppliers yet. Apply on the Join page, then approve it on the Admin page.</div>'; return; }
  var mine = db.listings.filter(function (l) { return l.supplierId === s.id && l.status !== 'withdrawn'; });
  var html = '<div class="row"><h2 style="margin:0">Your listings</h2><button class="btn" id="add" style="margin-left:auto">+ Post surplus food</button></div><div class="grid" style="margin-top:14px">';
  html += mine.map(function (l) {
    var extra = '<p>' + statusBadge(l.status) + '</p>';
    if (l.status === 'matched') { var p = byId(db.places, l.matchedPlaceId); extra += '<p><b>Matched to ' + esc(p ? p.name : 'a receiver') + '.</b> Have it ready for pickup ' + fmtTime(l.start) + ' to ' + fmtTime(l.end) + '.</p>'; }
    if (l.status === 'pending') extra += '<p class="meta">Waiting for team review.</p>';
    if (l.status !== 'matched') extra += '<button class="btn danger sm" data-w="' + l.id + '">No longer available</button>';
    return listingCard(l, extra);
  }).join('') + '</div>';
  if (!mine.length) html = html.replace('</div>', '</div>') + '<div class="empty">No listings yet. Post your first surplus food.</div>';
  document.getElementById('body').innerHTML = html;
  document.getElementById('add').onclick = function () { dlg.showModal(); };
  document.querySelectorAll('[data-w]').forEach(function (b) { b.onclick = function () { var d = load(); byId(d.listings, b.dataset.w).status = 'withdrawn'; save(d); draw(); }; });
}
dlg.querySelector('[data-close]').onclick = function () { dlg.close(); };
document.getElementById('fNew').onsubmit = function (e) {
  var d = load(), s = byId(d.suppliers, who.value), l = newListing(readForm(e.target), s);
  l.status = 'approved'; d.listings.push(l); save(d); e.target.reset(); draw();
};
who.onchange = draw; fillWho(); draw();
