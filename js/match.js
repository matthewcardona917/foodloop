// match.js - the FoodLoop matcher.
// This is a RULES-BASED scorer, not machine learning. Every point is explained in plain words
// so a human admin can see WHY a place was suggested and overrule it.
// Score out of 100:  food type 35 + distance 25 + hours 20 + storage 10 + urgency 10
function toMin(t) { var p = (t || '0:0').split(':'); return +p[0] * 60 + +p[1]; }
function overlapMins(aS, aE, bS, bE) { return Math.max(0, Math.min(toMin(aE), toMin(bE)) - Math.max(toMin(aS), toMin(bS))); }
// We have no map service in this demo, so "distance" is approximated from ZIP codes.
// (Next step: swap in a real geocoder and compute miles.)
function zipCloseness(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 3;
  if (a.slice(0, 4) === b.slice(0, 4)) return 2;
  if (a.slice(0, 3) === b.slice(0, 3)) return 1;
  return 0;
}
function scoreMatch(l, p) {
  var parts = [];
  // 1. Does the place accept this kind of food?
  var accepts = (p.accepts || []).indexOf(l.category) > -1;
  parts.push({ pts: accepts ? 35 : 0, max: 35, cls: accepts ? 'yes' : 'no', text: accepts ? p.name + ' accepts ' + l.category.toLowerCase() + '.' : p.name + ' does not list ' + l.category.toLowerCase() + ' as food it accepts.' });
  // 2. How close are they?
  var z = zipCloseness(l.zip, p.zip), zp = [0, 8, 15, 25][z];
  var zt = ['Different areas (ZIP ' + l.zip + ' vs ' + p.zip + '), a longer trip.', 'Same general region (ZIP ' + l.zip + ' vs ' + p.zip + ').', 'Nearby ZIP codes (' + l.zip + ' and ' + p.zip + ').', 'Same ZIP code (' + l.zip + '), a very short trip.'][z];
  parts.push({ pts: zp, max: 25, cls: z >= 2 ? 'yes' : z === 1 ? 'mid' : 'no', text: zt });
  // 3. Can they receive during the pickup window?
  var ov = overlapMins(l.start, l.end, p.open, p.close);
  var hp = ov >= 60 ? 20 : ov > 0 ? 10 : 0;
  parts.push({ pts: hp, max: 20, cls: ov >= 60 ? 'yes' : ov > 0 ? 'mid' : 'no', text: ov > 0 ? 'Pickup window ' + fmtTime(l.start) + '-' + fmtTime(l.end) + ' overlaps their hours ' + fmtTime(p.open) + '-' + fmtTime(p.close) + ' by ' + ov + ' min.' : 'Pickup window ' + fmtTime(l.start) + '-' + fmtTime(l.end) + ' does not overlap their hours ' + fmtTime(p.open) + '-' + fmtTime(p.close) + '.' });
  // 4. Can they store it safely?
  var need = l.storage === 'Refrigerated' ? 'Refrigerator' : l.storage === 'Frozen' ? 'Freezer' : null;
  var okStore = !need || (p.storage || []).indexOf(need) > -1;
  parts.push({ pts: okStore ? 10 : 0, max: 10, cls: okStore ? 'yes' : 'no', text: !need ? 'Food keeps at room temperature, so no cold storage needed.' : okStore ? 'Has a ' + need.toLowerCase() + ' for this ' + l.storage.toLowerCase() + ' food.' : 'Needs a ' + need.toLowerCase() + ' and this place has none listed.' });
  // 5. Urgency: food that expires soon, or a place with high need, gets priority (only if pickup is possible)
  var hrs = (new Date(l.bestBefore) - Date.now()) / 36e5;
  var soon = hrs <= 24, high = p.need === 'High';
  var up = ov > 0 ? ((soon || high) ? 10 : 5) : 0;
  var ut = [];
  if (soon) ut.push('food is best before ' + fmtDT(l.bestBefore) + ' (under 24h)');
  if (high) ut.push(p.name + ' reports high need');
  parts.push({ pts: up, max: 10, cls: up === 10 ? 'yes' : up === 5 ? 'mid' : 'no', text: up === 0 ? 'Pickup window does not fit their hours, so no urgency boost.' : ut.length ? 'Priority: ' + ut.join(' and ') + '.' : 'Not urgent, so no priority boost.' });
  var total = parts.reduce(function (s, x) { return s + x.pts; }, 0);
  var blockers = (!accepts ? 1 : 0) + (!okStore ? 1 : 0) + (ov === 0 ? 1 : 0);
  return { total: total, parts: parts, blockers: blockers, requested: (l.requests || []).indexOf(p.id) > -1 };
}
// Rank approved places for one listing; best first. Hard blockers sink to the bottom.
function rankPlaces(db, l) {
  return db.places.filter(function (p) { return p.status === 'approved'; }).map(function (p) {
    var m = scoreMatch(l, p); m.place = p; return m;
  }).sort(function (a, b) { return (a.blockers > 0) - (b.blockers > 0) || b.total - a.total; });
}
