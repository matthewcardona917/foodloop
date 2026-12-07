// FoodLoop Matching Agent
// Transparent, rules-based decision support. No external AI service or API key is configured.
// The agent recommends matches; an administrator must approve every donation.
function agentRankPlaces(db, listing) {
  return rankPlaces(db, listing).map(function (m) {
    var requested = (listing.requests || []).indexOf(m.place.id) > -1;
    return Object.assign({}, m, { requested: requested });
  }).sort(function (a, b) {
    // Never recommend a candidate with a food, cold-storage, or pickup-hours blocker.
    if ((a.blockers === 0) !== (b.blockers === 0)) return a.blockers === 0 ? -1 : 1;
    if (a.requested !== b.requested && a.blockers === 0 && b.blockers === 0) return a.requested ? -1 : 1;
    return b.total - a.total;
  });
}
function agentView(db) {
  var active = db.listings.filter(function (l) { return l.status === 'approved'; });
  var receivers = db.places.filter(function (p) { return p.status === 'approved'; });
  var matched = db.listings.filter(function (l) { return l.status === 'matched'; }).length;
  var cards = active.map(function (l) {
    var ranked = agentRankPlaces(db, l);
    var eligible = ranked.filter(function (m) { return m.blockers === 0; });
    var best = eligible[0];
    var requestCount = receivers.filter(function (p) { return (l.requests || []).indexOf(p.id) > -1; }).length;
    var details = best ? '<div class="card" style="margin-top:10px"><div class="row"><div><span class="badge ok">Recommended match</span>' + (best.requested ? '<span class="badge warn">Receiver requested this</span>' : '') + '<h3 style="margin:5px 0">' + esc(best.place.name) + '</h3><div class="meta">' + esc(best.place.type) + ' &middot; ' + esc(best.place.hood) + ' ' + esc(best.place.zip) + '</div></div><div class="big" style="margin-left:auto">' + best.total + '<span class="meta">/100</span></div></div><div class="score"><div class="bar"><i style="width:' + best.total + '%"></i></div></div><ul class="why">' + best.parts.map(function (x) { return '<li class="' + (x.cls === 'yes' ? '' : x.cls) + '">' + esc(x.text) + ' <span class="meta">(' + x.pts + '/' + x.max + ')</span></li>'; }).join('') + '</ul><button class="btn sm" data-agent-match="' + l.id + '" data-agent-place="' + best.place.id + '">Approve recommended match</button></div>' : '<div class="banner" style="margin-top:10px"><b>No safe match found.</b> ' + (receivers.length ? 'Every available receiver has at least one compatibility issue. Review the detailed matching tab instead of forcing a match.' : 'There are no approved receivers yet.') + '</div>';
    var alternatives = ranked.filter(function (m) { return !best || m.place.id !== best.place.id; }).slice(0, 3).map(function (m) {
      return '<li><b>' + esc(m.place.name) + '</b> — ' + m.total + '/100' + (m.requested ? ' · requested this food' : '') + (m.blockers ? ' · ' + m.blockers + ' compatibility issue(s)' : '') + '</li>';
    }).join('');
    return '<article class="card" style="margin-bottom:14px"><div class="row"><div><span class="badge">Supplier donation</span><h3 style="margin:5px 0">' + esc(l.food) + '</h3><div class="meta">From ' + esc(l.supplierName) + ' · ' + esc(l.servings) + ' servings · ' + esc(l.category) + '</div></div><div style="margin-left:auto" class="meta">' + requestCount + ' receiver request(s)</div></div><div class="meta">Pickup ' + fmtTime(l.start) + '–' + fmtTime(l.end) + ' · ' + esc(l.storage) + ' · ZIP ' + esc(l.zip) + '</div>' + details + (alternatives ? '<details style="margin-top:10px"><summary>Other candidates</summary><ul class="why">' + alternatives + '</ul></details>' : '') + '</article>';
  }).join('');
  return '<section class="hero" style="margin-bottom:16px"><h2 style="margin-top:0">FoodLoop Matching Agent</h2><p>The agent continuously evaluates approved donations against approved receiver needs. It explains each recommendation and never confirms a match without an administrator.</p><div class="row"><span class="badge ok">' + active.length + ' donations awaiting match</span><span class="badge">' + receivers.length + ' approved receivers</span><span class="badge">' + matched + ' already matched</span></div></section><div class="banner"><b>How recommendations work:</b> food category (35%), ZIP proximity estimate (25%), pickup-hours overlap (20%), cold-storage compatibility (10%), and urgency (10%). Explicit receiver requests break ties between equally eligible candidates. A food-category, storage, or pickup-hours conflict makes a candidate ineligible for the agent recommendation. ZIP proximity is only an estimate, not verified driving distance.</div>' + (cards || '<div class="empty">No approved donations are waiting for a match. Approve a supplier listing in Review queue to let the agent evaluate it.</div>') + '<p class="meta">Prototype limitation: this version is a transparent rules-based agent running in the browser, not a generative AI model. The current app stores data in this browser and has no server-side AI integration. It does not contact suppliers or receivers.</p>';
}
