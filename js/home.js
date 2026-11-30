renderChrome('home');
var db = load();
document.getElementById('fCat').insertAdjacentHTML('beforeend', opts(CATEGORIES));
function draw() {
  db = load();
  var zip = document.getElementById('fZip').value.trim().toLowerCase(), cat = document.getElementById('fCat').value;
  var ls = db.listings.filter(function (l) { return l.status === 'approved' && (!cat || l.category === cat) && (!zip || (l.zip + ' ' + l.hood).toLowerCase().indexOf(zip) > -1); });
  var ps = db.places.filter(function (p) { return p.status === 'approved' && (!cat || (p.accepts || []).indexOf(cat) > -1) && (!zip || (p.zip + ' ' + p.hood).toLowerCase().indexOf(zip) > -1); });
  document.getElementById('listings').innerHTML = ls.map(function (l) { return listingCard(l); }).join('') || '<div class="empty">No food matches those filters right now.</div>';
  document.getElementById('places').innerHTML = ps.map(function (p) { return placeCard(p); }).join('') || '<div class="empty">No places match those filters.</div>';
}
document.getElementById('fZip').oninput = draw; document.getElementById('fCat').onchange = draw;
function wire(btn, dlg, form, onSubmit) {
  document.getElementById(btn).onclick = function () { document.getElementById(dlg).showModal(); };
  document.getElementById(dlg).querySelector('[data-close]').onclick = function () { document.getElementById(dlg).close(); };
  document.getElementById(form).onsubmit = function (e) {
    var f = e.target; db = load(); onSubmit(readForm(f)); save(db); f.reset();
    alert('Thank you! Your submission is awaiting review. In this demo, open the Admin page to approve it.');
  };
}
wire('openFood', 'dFood', 'fFood', function (f) { db.listings.push(newListing(f, null)); });
wire('openPlace', 'dPlace', 'fPlace', function (f) { f.id = uid('p'); f.status = 'pending'; db.places.push(f); });
draw();
