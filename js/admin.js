renderChrome('admin');
var PASS = 'foodloop-demo'; // demo only! Anyone can read this in the source. Not real security.
var tab = 'match', selId = null;
var calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
var calendarDay = localDateKey(new Date());
function localDateKey(d) { var y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,'0'), day=String(d.getDate()).padStart(2,'0'); return y+'-'+m+'-'+day; }
function gate() {
  var ok = sessionStorage.getItem('fl_admin') === '1';
  document.getElementById('gate').hidden = ok; document.getElementById('app').hidden = !ok;
  if (ok) render();
}
document.getElementById('gf').onsubmit = function (e) {
  e.preventDefault();
  if (document.getElementById('pw').value === PASS) { sessionStorage.setItem('fl_admin', '1'); gate(); }
  else document.getElementById('err').hidden = false;
};
function render() {
  var db = load();
  var pend = db.applications.filter(function (a) { return a.status === 'pending'; }).length + db.listings.filter(function (l) { return l.status === 'pending'; }).length + db.places.filter(function (p) { return p.status === 'pending'; }).length;
  var tabs = [['match', 'Match food'], ['queue', 'Review queue' + (pend ? ' (' + pend + ')' : '')], ['listings', 'All listings'], ['orgs', 'Places & suppliers'], ['calendar', 'Schedule calendar']];
  document.getElementById('tabs').innerHTML = tabs.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '<button data-t="out" style="margin-left:auto">Log out</button>';
  var v = document.getElementById('view');
  v.innerHTML = tab === 'match' ? matchView(db) : tab === 'queue' ? queueView(db) : tab === 'listings' ? listingsView(db) : tab === 'calendar' ? calendarView(db) : orgsView(db);
  if (tab === 'calendar') bindCalendarForm();
}
document.getElementById('tabs').onclick = function (e) {
  var t = e.target.dataset.t; if (!t) return;
  if (t === 'out') { sessionStorage.removeItem('fl_admin'); gate(); return; }
  tab = t; render();
};
// ---------- MATCH TAB (the star)
function matchView(db) {
  var ls = db.listings.filter(function (l) { return l.status === 'approved' || l.status === 'matched'; });
  var left = ls.map(function (l) {
    return '<div class="card pick' + (l.id === selId ? ' sel' : '') + '" data-pick="' + l.id + '"><div>' + statusBadge(l.status === 'matched' ? 'matched' : 'Needs a match') + '<span class="badge">' + esc(l.category) + '</span></div><b>' + esc(l.food) + '</b><div class="meta">' + esc(l.servings) + ' servings &middot; ' + esc(l.hood) + ' ' + esc(l.zip) + '<br>Pickup ' + fmtTime(l.start) + '-' + fmtTime(l.end) + '</div></div>';
  }).join('') || '<div class="empty">No approved donations yet. Approve some in the Review queue.</div>';
  var l = byId(db.listings, selId), right = '<div class="empty">Pick a donation on the left to see suggested recipients and why they fit.</div>';
  if (l && (l.status === 'approved' || l.status === 'matched')) {
    right = '<div class="card"><h3>' + esc(l.food) + '</h3><div class="meta">From ' + esc(l.supplierName) + ' &middot; ' + esc(l.servings) + ' servings &middot; ' + esc(l.storage) + ' &middot; best before ' + fmtDT(l.bestBefore) + '</div>' + (l.allergens ? '<p class="meta"><b>Allergens:</b> ' + esc(l.allergens) + '</p>' : '') + '</div>';
    if (l.status === 'matched') {
      var mp = byId(db.places, l.matchedPlaceId);
      right += '<div class="card" style="margin-top:12px"><span class="badge ok">Matched</span><h3>' + esc(mp ? mp.name : 'Unknown location') + '</h3><p>Approved by admin' + (l.matchedScore != null ? ' (matcher score ' + l.matchedScore + '/100)' : '') + '. In a real pilot, a volunteer driver would now be assigned. Demo: nothing is sent to anyone.</p><button class="btn danger sm" data-undo="' + l.id + '">Undo match</button></div>';
    } else {
      right += '<h2 style="margin-top:20px">Suggested recipients</h2><p class="meta">Rules-based scoring out of 100: food type 35, distance 25, hours 20, storage 10, urgency 10. Distance is estimated from ZIP codes in this demo.</p>';
      right += rankPlaces(db, l).map(function (m, i) {
        var p = m.place;
        return '<div class="card' + (i === 0 && m.blockers === 0 ? ' top3' : '') + '" style="margin-bottom:12px"><div class="row"><div>' + (i === 0 && m.blockers === 0 ? '<span class="badge ok">Best fit</span>' : '') + (m.blockers ? '<span class="badge bad">' + m.blockers + ' problem' + (m.blockers > 1 ? 's' : '') + '</span>' : '') + (m.requested ? '<span class="badge warn">They requested this</span>' : '') + '<h3 style="margin:0">' + esc(p.name) + '</h3><div class="meta">' + esc(p.type) + ' &middot; ' + esc(p.hood) + ' ' + esc(p.zip) + '</div></div><div class="big" style="margin-left:auto">' + m.total + '<span class="meta">/100</span></div></div>' +
          '<div class="score"><div class="bar"><i style="width:' + m.total + '%"></i></div></div><div class="meta"><b>Why:</b></div><ul class="why">' +
          m.parts.map(function (x) { return '<li class="' + (x.cls === 'yes' ? '' : x.cls) + '">' + esc(x.text) + ' <span class="meta">(' + x.pts + '/' + x.max + ')</span></li>'; }).join('') +
          '</ul><button class="btn sm" data-approve="' + p.id + '">Approve this match</button></div>';
      }).join('') || '<div class="empty">No approved receiving places yet.</div>';
    }
  }
  return '<div class="split"><div>' + left + '</div><div>' + right + '</div></div>';
}
// ---------- QUEUE
function queueView(db) {
  var h = '<h2 style="margin-top:0">Join requests</h2>', any = false;
  db.applications.forEach(function (a) {
    if (a.status !== 'pending') return; any = true;
    h += '<div class="card" style="margin-bottom:10px"><span class="badge">' + esc(a.role) + '</span>' + (a.sample ? '<span class="badge sample">Sample</span>' : '') + '<h3>' + esc(a.name) + '</h3><div class="meta">' + esc(a.type) + ' &middot; ' + esc(a.hood) + ' ' + esc(a.zip) + ' &middot; ' + esc(a.contact) + '</div>' + (a.note ? '<p>' + esc(a.note) + '</p>' : '') + (a.role === 'receiver' ? '<p class="meta">Accepts: ' + esc((a.accepts || []).join(', ')) + ' &middot; Hours ' + fmtTime(a.open) + '-' + fmtTime(a.close) + '</p>' : '') + '<div class="row"><button class="btn sm" data-app="' + a.id + '" data-v="approved">Approve</button><button class="btn danger sm" data-app="' + a.id + '" data-v="declined">Decline</button></div></div>';
  });
  if (!any) h += '<div class="empty">No pending join requests.</div>';
  h += '<h2>Food posts waiting for review</h2>'; any = false;
  db.listings.forEach(function (l) {
    if (l.status !== 'pending') return; any = true;
    h += listingCard(l, '<p class="meta">Private: ' + esc(l.address || 'no address') + ' &middot; ' + esc(l.contact) + '</p><div class="row"><button class="btn sm" data-lst="' + l.id + '" data-v="approved">Approve</button><button class="btn danger sm" data-lst="' + l.id + '" data-v="declined">Decline</button></div>');
  });
  if (!any) h += '<div class="empty">No food posts waiting.</div>'; else h = h.replace('<h2>Food posts', '<h2>Food posts');
  h += '<h2>Receiving places waiting for review</h2>'; any = false;
  db.places.forEach(function (p) {
    if (p.status !== 'pending') return; any = true;
    h += placeCard(p, '<p class="meta">Private: ' + esc(p.contact) + '</p><div class="row"><button class="btn sm" data-plc="' + p.id + '" data-v="approved">Approve</button><button class="btn danger sm" data-plc="' + p.id + '" data-v="declined">Decline</button></div>');
  });
  if (!any) h += '<div class="empty">No places waiting.</div>';
  return h;
}
function listingsView(db) {
  var rows = db.listings.map(function (l) {
    return '<tr><td>' + esc(l.food) + (l.sample ? ' <span class="badge sample">Sample</span>' : '') + '</td><td>' + esc(l.supplierName) + '</td><td>' + esc(l.servings) + '</td><td>' + esc(l.zip) + '</td><td>' + statusBadge(l.status) + '</td><td>' + (l.status !== 'withdrawn' && l.status !== 'declined' ? '<button class="btn danger sm" data-lst="' + l.id + '" data-v="withdrawn">Remove</button>' : '') + '</td></tr>';
  }).join('');
  return '<div class="tablewrap"><table><tr><th>Food</th><th>Supplier</th><th>Servings</th><th>ZIP</th><th>Status</th><th></th></tr>' + rows + '</table></div>';
}
function orgsView(db) {
  var r1 = db.suppliers.map(function (s) { return '<tr><td>' + esc(s.name) + (s.sample ? ' <span class="badge sample">Sample</span>' : '') + '</td><td>Supplier</td><td>' + esc(s.zip) + '</td><td>' + statusBadge(s.status) + '</td></tr>'; }).join('');
  var r2 = db.places.map(function (p) { return '<tr><td>' + esc(p.name) + (p.sample ? ' <span class="badge sample">Sample</span>' : '') + '</td><td>Receiver</td><td>' + esc(p.zip) + '</td><td>' + statusBadge(p.status) + '</td></tr>'; }).join('');
  return '<div class="tablewrap"><table><tr><th>Name</th><th>Role</th><th>ZIP</th><th>Status</th></tr>' + r1 + r2 + '</table></div>' +
    '<div class="banner" style="margin-top:20px"><b>Coming next:</b> a discovery agent that finds real food banks and shelters and drafts an outreach email for a human to review and send. Not built yet, and it will never contact anyone on its own.</div>';
}
// ---------- SCHEDULE CALENDAR
function calendarView(db) {
  db.events = db.events || [];
  var y=calendarMonth.getFullYear(), m=calendarMonth.getMonth();
  var first=new Date(y,m,1), start=new Date(y,m,1-first.getDay());
  var days=[];
  for(var i=0;i<42;i++){ var d=new Date(start); d.setDate(start.getDate()+i); days.push(d); }
  var events=db.events.slice().sort(function(a,b){return (a.date+(a.time||'')).localeCompare(b.date+(b.time||''));});
  var cells=days.map(function(d){
    var key=localDateKey(d), list=events.filter(function(e){return e.date===key;});
    return '<button type="button" class="cal-day'+(d.getMonth()!==m?' outside':'')+(key===calendarDay?' selected':'')+(key===localDateKey(new Date())?' today':'')+'" data-day="'+key+'"><span class="cal-num">'+d.getDate()+'</span>'+list.slice(0,2).map(function(e){return '<span class="cal-dot '+esc(e.type)+'">'+esc(e.title)+'</span>';}).join('')+(list.length>2?'<span class="cal-more">+'+(list.length-2)+' more</span>':'')+'</button>';
  }).join('');
  var selected=events.filter(function(e){return e.date===calendarDay;});
  var agenda=selected.length?selected.map(function(e){return '<div class="cal-event"><div class="cal-event-top"><span class="cal-type '+esc(e.type)+'">'+esc(e.type.replace('-',' '))+'</span><button type="button" class="btn danger sm" data-event-delete="'+esc(e.id)+'">Delete</button></div><b>'+esc(e.title)+'</b><div class="meta">'+(e.time?fmtTime(e.time)+' · ':'')+esc(e.location||'Location not set')+'</div>'+(e.companyName?'<div class="meta"><b>Company:</b> '+esc(e.companyName)+'</div>':'')+(e.phone?'<div class="meta"><b>Phone:</b> '+esc(e.phone)+'</div>':'')+((e.opens||e.closes)?'<div class="meta"><b>Open hours:</b> '+(e.opens?fmtTime(e.opens):'Not set')+' – '+(e.closes?fmtTime(e.closes):'Not set')+'</div>':'')+(e.organization?'<div class="meta">'+esc(e.organization)+'</div>':'')+(e.notes?'<p>'+esc(e.notes)+'</p>':'')+'</div>';}).join(''):'<div class="empty">No events scheduled for this date yet.</div>';
  return '<section class="calendar-head"><div><h2 style="margin:0">FoodLoop schedule</h2><p class="meta">Keep pickups, drop-offs, collections, and other operations in one place.</p></div><div class="row"><button class="btn alt sm" type="button" data-month="-1">←</button><b class="cal-month">'+calendarMonth.toLocaleDateString([], {month:'long',year:'numeric'})+'</b><button class="btn alt sm" type="button" data-month="1">→</button><button class="btn alt sm" type="button" data-month="today">Today</button></div></section>'+
  '<div class="cal-legend"><span class="cal-type pickup">Pickup</span><span class="cal-type drop-off">Drop-off</span><span class="cal-type collection">Collection</span><span class="cal-type other">Other</span></div>'+
  '<div class="calendar-layout"><div class="calendar-grid"><div class="cal-weekdays">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(function(x){return '<span>'+x+'</span>';}).join('')+'</div>'+cells+'</div>'+
  '<aside class="cal-side"><h3>'+new Date(calendarDay+'T12:00:00').toLocaleDateString([], {weekday:'long',month:'long',day:'numeric'})+'</h3>'+agenda+
  '<form id="eventForm" class="cal-form"><h3>Add schedule event</h3><label>Event title<input name="title" required maxlength="90" placeholder="e.g. Bakery donation pickup"></label><label>Event type<select name="type"><option value="pickup">Pickup</option><option value="drop-off">Drop-off</option><option value="collection">Collection</option><option value="other">Other</option></select></label><label>Date<input name="date" type="date" required value="'+calendarDay+'"></label><label>Time<input name="time" type="time"></label><label>Location<input name="location" maxlength="120" placeholder="Pickup or drop-off location"></label><label>Company name<input name="companyName" maxlength="100" placeholder="Business or organization name"></label><label>Company phone number<input name="phone" type="tel" maxlength="30" placeholder="Phone number"></label><div class="two"><div><label>Company opens<input name="opens" type="time"></label></div><div><label>Company closes<input name="closes" type="time"></label></div></div><label>Additional contact / organization<input name="organization" maxlength="100" placeholder="Optional contact person"></label><label>Notes<textarea name="notes" rows="2" maxlength="300" placeholder="Food, quantity, driver, instructions…"></textarea></label><button class="btn" type="submit">Add to calendar</button></form></aside></div>'+
  '<p class="meta" style="margin-top:12px">Events are saved in this browser’s FoodLoop demo data. Add a separate event for each confirmed pickup or drop-off.</p>';
}
function bindCalendarForm(){
  var form=document.getElementById('eventForm'); if(!form)return;
  form.onsubmit=function(e){e.preventDefault();var db=load();db.events=db.events||[];var f=readForm(form);db.events.push({id:uid('ev'),title:f.title,type:f.type,date:f.date,time:f.time,location:f.location,organization:f.organization,companyName:f.companyName,phone:f.phone,opens:f.opens,closes:f.closes,notes:f.notes});save(db);calendarDay=f.date;calendarMonth=new Date(f.date+'T12:00:00');render();};
}
// ---------- Clicks
document.getElementById('view').onclick = function (e) {
  var t = e.target, db = load(), card = t.closest('[data-pick]'), dayButton=t.closest('[data-day]');
  if (dayButton) { calendarDay=dayButton.dataset.day; render(); return; }
  if (t.dataset.month) { if(t.dataset.month==='today'){calendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);calendarDay=localDateKey(new Date());} else calendarMonth.setMonth(calendarMonth.getMonth()+Number(t.dataset.month)); render(); return; }
  if (t.dataset.eventDelete) { db.events=(db.events||[]).filter(function(ev){return ev.id!==t.dataset.eventDelete;}); save(db); render(); return; }
  if (t.dataset.approve) {
    var l = byId(db.listings, selId), p = byId(db.places, t.dataset.approve);
    l.status = 'matched'; l.matchedPlaceId = p.id; l.matchedScore = scoreMatch(l, p).total; save(db);
  } else if (t.dataset.undo) { var u = byId(db.listings, t.dataset.undo); u.status = 'approved'; delete u.matchedPlaceId; delete u.matchedScore; save(db); }
  else if (t.dataset.app) {
    var a = byId(db.applications, t.dataset.app); a.status = t.dataset.v;
    if (t.dataset.v === 'approved') {
      if (a.role === 'supplier') db.suppliers.push({ id: uid('s'), name: a.name, type: a.type, hood: a.hood, zip: a.zip, contact: a.contact, status: 'approved' });
      else db.places.push({ id: uid('p'), name: a.name, type: a.type, hood: a.hood, zip: a.zip, accepts: a.accepts, storage: a.storage, open: a.open, close: a.close, need: a.need, contact: a.contact, address: '', status: 'approved' });
    }
    save(db);
  } else if (t.dataset.lst) { byId(db.listings, t.dataset.lst).status = t.dataset.v; save(db); }
  else if (t.dataset.plc) { byId(db.places, t.dataset.plc).status = t.dataset.v; save(db); }
  else if (card) { selId = card.dataset.pick; }
  else return;
  render();
};
gate();
