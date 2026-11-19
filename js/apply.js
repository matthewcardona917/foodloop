renderChrome('apply');
var role = document.getElementById('role');
function toggle() { var r = role.value === 'receiver'; document.getElementById('recvBits').hidden = !r; document.getElementById('supType').hidden = r; }
role.onchange = toggle; toggle();
document.getElementById('f').onsubmit = function (e) {
  e.preventDefault();
  var f = readForm(e.target), db = load();
  var a = { id: uid('a'), role: f.role, name: f.name, hood: f.hood, zip: f.zip, contact: f.contact, note: f.note, status: 'pending' };
  if (f.role === 'receiver') { a.type = f.rtype; a.accepts = f.accepts || []; a.storage = f.storage || []; a.open = f.open; a.close = f.close; a.need = f.need; }
  else a.type = f.type;
  db.applications.push(a); save(db); e.target.reset(); toggle();
  document.getElementById('done').hidden = false;
};
