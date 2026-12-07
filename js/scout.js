// scout.js - "Scout", the FoodLoop discovery agent (SIMULATED).
// The club asked for an agent that finds businesses and does outreach.
// This page shows how that would work WITHOUT doing anything real:
//   - "Research" reads a built-in directory of made-up businesses (no web access).
//   - "Outreach" writes a draft email a human reads and edits (nothing is sent).
//   - "Calls" play a scripted, fake phone call (no phone is used).
// A human approves every step. If a business "joins", it lands in the Admin
// review queue like any other join request.

renderChrome('scout');

// ---------- Sample directory: made-up businesses, no real ones.
var DIRECTORY = [
  { name: 'Sunrise Bagel Co.', type: 'Bakery', hood: 'Five Points', zip: '29205', surplus: 'day-old bagels and bread most evenings', donates: true, weekly: 60 },
  { name: 'Green Market Deli', type: 'Restaurant', hood: 'Downtown', zip: '29201', surplus: 'unsold lunch trays after 2 PM', donates: false, weekly: 45 },
  { name: 'Harvest Moon Grocer', type: 'Grocery store', hood: 'Rosewood', zip: '29205', surplus: 'produce and dented cans weekly', donates: true, weekly: 200 },
  { name: 'The Bread Basket', type: 'Bakery', hood: 'Elmwood', zip: '29204', surplus: 'surplus loaves on weekends', donates: false, weekly: 30 },
  { name: 'Campus Corner Cafe', type: 'Restaurant', hood: 'Downtown', zip: '29201', surplus: 'catering leftovers after events', donates: false, weekly: 80 },
  { name: 'Fresh Field Market', type: 'Grocery store', hood: 'Northeast', zip: '29210', surplus: 'near-date dairy and packaged goods', donates: true, weekly: 150 },
  { name: "Nonna's Kitchen", type: 'Restaurant', hood: 'Riverbanks', zip: '29201', surplus: 'extra prepared meals on Sundays', donates: false, weekly: 50 },
  { name: 'Daily Grind Coffeehouse', type: 'Cafe', hood: 'Five Points', zip: '29205', surplus: 'pastries and sandwiches at closing time', donates: true, weekly: 25 }
];

// Status flow: found -> drafted -> approved -> sent -> called -> joined / declined / later
var STAGE_LABELS = { found: 'Found', drafted: 'Draft ready', approved: 'Draft approved', sent: 'Sent (simulated)', called: 'Call done (simulated)', joined: 'Joined', later: 'Call back later', declined: 'Declined' };

function stageBadge(s) {
  var c = { found: '', drafted: 'warn', approved: 'warn', sent: 'warn', called: 'ok', joined: 'ok', later: 'warn', declined: 'bad' }[s] || '';
  return '<span class="badge ' + c + '">' + esc(STAGE_LABELS[s] || s) + '</span>';
}

// ---------- Fit score: explainable, out of 100, same idea as the matcher.
// surplus 35 + distance 25 + donation habits 15 + volume 25
function scoreProspect(b, zip) {
  var parts = [];
  // 1. How steady is the surplus? Groceries and bakeries have it daily.
  var sp = b.type === 'Grocery store' ? 35 : b.type === 'Bakery' ? 30 : b.type === 'Restaurant' ? 25 : 15;
  parts.push({ pts: sp, max: 35, cls: sp >= 30 ? 'yes' : sp >= 25 ? 'mid' : 'no', text: b.type + 's usually have ' + b.surplus + '.' });
  // 2. Distance from the searched ZIP (zipCloseness comes from match.js)
  var z = zipCloseness(zip, b.zip), zp = [5, 12, 20, 25][z];
  parts.push({ pts: zp, max: 25, cls: z >= 2 ? 'yes' : z === 1 ? 'mid' : 'no', text: z >= 2 ? 'Close to the search area (' + b.hood + ', ZIP ' + b.zip + ').' : 'In ' + b.hood + ' (ZIP ' + b.zip + '), a longer trip from ' + zip + '.' });
  // 3. Already donates somewhere? That means they know the drill.
  parts.push({ pts: b.donates ? 15 : 5, max: 15, cls: b.donates ? 'yes' : 'mid', text: b.donates ? 'Already donates sometimes, so the idea will not be new to them.' : 'No donation habit listed; the pitch would need to start from zero.' });
  // 4. Volume: more weekly surplus means more food rescued per signup.
  var vp = b.weekly >= 150 ? 25 : b.weekly >= 50 ? 18 : 10;
  parts.push({ pts: vp, max: 25, cls: vp >= 18 ? 'yes' : 'mid', text: 'Estimated surplus around ' + b.weekly + ' servings a week.' });
  var total = parts.reduce(function (s, x) { return s + x.pts; }, 0);
  return { total: total, parts: parts };
}

// ---------- The fake activity log: types out lines one by one.
var logTimer = null;
function typeLog(lines, done) {
  var box = document.getElementById('log');
  box.hidden = false; box.innerHTML = '';
  var i = 0;
  clearInterval(logTimer);
  logTimer = setInterval(function () {
    if (i >= lines.length) { clearInterval(logTimer); done(); return; }
    box.innerHTML += '<div>&rsaquo; ' + esc(lines[i]) + '</div>';
    box.scrollTop = box.scrollHeight;
    i++;
  }, 450);
}

// ---------- Step 1: research
document.getElementById('run').onclick = function () {
  var zip = document.getElementById('zip').value.trim() || '29201';
  document.getElementById('results').innerHTML = '';
  typeLog([
    'Scout starting. Simulation only - no web browsing is happening.',
    'Reading the built-in sample directory of local food businesses...',
    'Filtering to businesses that could have surplus food near ZIP ' + zip + '...',
    'Scoring fit: surplus type, distance, donation habits, weekly volume...',
    'Explaining every point so a human can check the reasoning...',
    'Done. Top prospects below. Nothing was contacted.'
  ], function () {
    var scored = DIRECTORY.map(function (b) {
      var f = scoreProspect(b, zip);
      return { b: b, fit: f };
    }).sort(function (a, b) { return b.fit.total - a.fit.total; }).slice(0, 4);
    document.getElementById('results').innerHTML = '<h2>Top prospects</h2>' + scored.map(function (s, i) {
      return '<div class="card' + (i === 0 ? ' top3' : '') + '" style="margin-bottom:12px">' +
        '<div class="row"><div>' + (i === 0 ? '<span class="badge ok">Best prospect</span>' : '') + '<span class="badge sample">Sample</span><h3 style="margin:0">' + esc(s.b.name) + '</h3><div class="meta">' + esc(s.b.type) + ' &middot; ' + esc(s.b.hood) + ' ' + esc(s.b.zip) + '</div></div><div class="big" style="margin-left:auto">' + s.fit.total + '<span class="meta">/100</span></div></div>' +
        '<div class="score"><div class="bar"><i style="width:' + s.fit.total + '%"></i></div></div>' +
        '<div class="meta"><b>Why this score:</b></div><ul class="why">' +
        s.fit.parts.map(function (x) { return '<li class="' + (x.cls === 'yes' ? '' : x.cls) + '">' + esc(x.text) + ' <span class="meta">(' + x.pts + '/' + x.max + ')</span></li>'; }).join('') + '</ul>' +
        '<button class="btn sm" data-add="' + i + '">Add to outreach list</button></div>';
    }).join('');
    // Stash the scored list so the Add button can find it
    window._scored = scored;
  });
};

// Clicking "Add to outreach list" copies the prospect into the saved db
document.getElementById('results').onclick = function (e) {
  var i = e.target.dataset.add;
  if (i == null) return;
  var s = window._scored[+i], db = load();
  db.prospects = db.prospects || [];
  if (db.prospects.some(function (p) { return p.name === s.b.name; })) { e.target.textContent = 'Already on the list'; e.target.disabled = true; return; }
  db.prospects.push({
    id: uid('pr'), name: s.b.name, type: s.b.type, hood: s.b.hood, zip: s.b.zip,
    surplus: s.b.surplus, fit: s.fit.total, status: 'found', draft: '', callOutcome: null, sample: true
  });
  save(db);
  e.target.textContent = 'Added'; e.target.disabled = true;
  renderPipeline();
};

// ---------- Steps 2 & 3: the pipeline of saved prospects
function draftEmail(p) {
  return 'Subject: Extra food at ' + p.name + '? FoodLoop can help it reach neighbors\n\n' +
    'Hi ' + p.name + ' team,\n\n' +
    "I'm a student volunteer with FoodLoop, a school project that matches extra food with local shelters and food banks the same day. We noticed businesses like yours often have " + p.surplus + ", and we'd love to help that food reach people instead of the trash.\n\n" +
    'Joining is free and takes a few minutes. When you have extra food, you post it, and a nearby receiving place picks it up during a window you choose.\n\n' +
    'Would you be open to a short chat this week?\n\n' +
    'Thank you,\nThe FoodLoop team';
}

function prospectCard(p) {
  var h = '<div class="card" style="margin-bottom:12px"><div>' + stageBadge(p.status) + '<span class="badge sample">Sample</span><span class="badge">' + esc(p.type) + '</span></div>' +
    '<h3>' + esc(p.name) + '</h3><div class="meta">' + esc(p.hood) + ' ' + esc(p.zip) + ' &middot; fit ' + esc(p.fit) + '/100 &middot; surplus: ' + esc(p.surplus) + '</div>';

  // Step 2: outreach draft
  if (p.status === 'found') {
    h += '<div class="row"><button class="btn sm" data-draft="' + p.id + '">Draft outreach email</button><button class="btn danger sm" data-decline="' + p.id + '">Skip this one</button></div>';
  } else if (p.status === 'drafted' || p.status === 'approved') {
    h += '<h2 style="font-size:1.05rem">Outreach draft <span class="meta">(edit freely - a human owns this)</span></h2>' +
      '<textarea rows="9" data-body="' + p.id + '">' + esc(p.draft) + '</textarea>' +
      '<div class="row" style="margin-top:8px">' +
      '<button class="btn sm" data-copy="' + p.id + '">Copy draft</button>' +
      (p.status === 'drafted' ? '<button class="btn sm" data-approve="' + p.id + '">Approve draft</button>' : '<button class="btn sm" data-send="' + p.id + '">Mark as sent (simulated)</button>') +
      '</div>' +
      (p.status === 'approved' ? '<p class="meta">Approved by a human. Nothing is emailed - "sent" only moves the demo forward.</p>' : '<p class="meta">Not approved yet. Scout never sends on its own.</p>');
  } else if (p.status === 'sent') {
    // Step 3: the practice call
    h += '<p class="meta">Outreach "sent" (simulated). Next: practice the follow-up call.</p>' +
      '<div class="row"><button class="btn sm" data-call="' + p.id + '">Simulate the call</button></div><div class="call" id="call-' + p.id + '" hidden></div>';
  } else if (p.status === 'called') {
    h += '<div class="call">' + esc(p.callLog || '').replace(/\n/g, '<br>') + '</div>' +
      '<p class="meta">Call outcome (simulated): <b>' + esc(p.callOutcome) + '</b></p>';
    if (p.callOutcome === 'interested') {
      h += '<button class="btn sm" data-join="' + p.id + '">They joined - send to Admin review</button>';
    } else if (p.callOutcome === 'call back later') {
      h += '<button class="btn sm" data-later="' + p.id + '">Snooze for later</button>';
    }
  } else if (p.status === 'joined') {
    h += '<p class="meta">This business is now a pending join request in the <a href="admin.html">Admin review queue</a>, just like someone who applied themselves.</p>';
  } else if (p.status === 'declined') {
    h += '<p class="meta">Skipped. In a real version, Scout would remember the "no" and never contact them again.</p>';
  } else if (p.status === 'later') {
    h += '<p class="meta">Snoozed. A real Scout would remind the team to try again next week.</p><button class="btn sm" data-call="' + p.id + '">Simulate the call again</button><div class="call" id="call-' + p.id + '" hidden></div>';
  }
  return h + '</div>';
}

function renderPipeline() {
  var db = load();
  var ps = db.prospects || [];
  var el = document.getElementById('pipeline');
  if (!ps.length) { el.innerHTML = '<div class="empty">No prospects yet. Run the Scout above.</div>'; return; }
  // little stage summary
  var counts = {};
  ps.forEach(function (p) { counts[p.status] = (counts[p.status] || 0) + 1; });
  el.innerHTML = '<p>' + Object.keys(STAGE_LABELS).filter(function (s) { return counts[s]; }).map(function (s) { return stageBadge(s) + ' &times;' + counts[s]; }).join(' ') + '</p>' +
    ps.slice().reverse().map(prospectCard).join('');
}

// ---------- The scripted, fake phone call. Three possible endings.
var CALL_SCRIPTS = {
  interested: [
    ['You (volunteer)', 'Hi, is this the manager? This is a student volunteer with FoodLoop - we emailed about donating surplus food.'],
    ['Manager', 'Oh yes, I saw that. We throw out trays most nights and I hate it.'],
    ['You (volunteer)', "That's exactly what we fix. You post the extra food, a nearby shelter picks it up in your window."],
    ['Manager', 'Sounds easy. Sign us up and tell me what you need from us.'],
    ['You (volunteer)', "Great - I'll send the join link. Thank you!"]
  ],
  'call back later': [
    ['You (volunteer)', 'Hi, this is a student volunteer with FoodLoop - we emailed about donating surplus food.'],
    ['Manager', 'Ah, you caught me mid-lunch-rush. It sounds interesting though.'],
    ['You (volunteer)', 'No problem! When is a better time to call back?'],
    ['Manager', 'Try me next Tuesday morning.'],
    ['You (volunteer)', 'Will do. Have a good lunch rush!']
  ],
  'not interested': [
    ['You (volunteer)', 'Hi, this is a student volunteer with FoodLoop - we emailed about donating surplus food.'],
    ['Manager', "Thanks, but we already compost everything and we're swamped."],
    ['You (volunteer)', 'Totally understand. If that changes, the door is always open.'],
    ['Manager', 'Appreciate it. Good luck with the project.'],
    ['You (volunteer)', 'Thank you anyway!']
  ]
};
var callTimer = null;
function playCall(p) {
  var box = document.getElementById('call-' + p.id);
  // Rotate the outcome so each call can end differently (it's a script, not a guess about a real business)
  var outcomes = ['interested', 'call back later', 'not interested'];
  var n = (p.callCount || 0) % outcomes.length;
  var outcome = outcomes[n];
  var script = CALL_SCRIPTS[outcome];
  box.hidden = false; box.innerHTML = '<div class="meta">Simulated call - scripted, no phone used.</div>';
  var i = 0;
  clearInterval(callTimer);
  callTimer = setInterval(function () {
    if (i >= script.length) {
      clearInterval(callTimer);
      var db = load(), pr = byId(db.prospects, p.id);
      pr.status = 'called';
      pr.callOutcome = outcome;
      pr.callCount = n + 1;
      pr.callLog = script.map(function (l) { return l[0] + ': ' + l[1]; }).join('\n');
      save(db);
      renderPipeline();
      return;
    }
    box.innerHTML += '<div class="cline"><b>' + esc(script[i][0]) + ':</b> ' + esc(script[i][1]) + '</div>';
    i++;
  }, 700);
}

// ---------- Pipeline button clicks
document.getElementById('pipeline').onclick = function (e) {
  var t = e.target, db = load();
  db.prospects = db.prospects || [];
  var p = byId(db.prospects, t.dataset.draft || t.dataset.approve || t.dataset.send || t.dataset.copy || t.dataset.call || t.dataset.join || t.dataset.later || t.dataset.decline || '');
  if (t.dataset.body) return; // clicks inside the textarea are not buttons
  if (t.dataset.draft) {
    p.draft = draftEmail(p); p.status = 'drafted'; save(db); renderPipeline();
  } else if (t.dataset.approve) {
    var ta = document.querySelector('textarea[data-body="' + p.id + '"]');
    p.draft = ta.value; // keep any human edits
    p.status = 'approved'; save(db); renderPipeline();
  } else if (t.dataset.send) {
    var ta2 = document.querySelector('textarea[data-body="' + p.id + '"]');
    p.draft = ta2.value;
    p.status = 'sent'; save(db); renderPipeline();
  } else if (t.dataset.copy) {
    var ta3 = document.querySelector('textarea[data-body="' + p.id + '"]');
    ta3.select(); document.execCommand('copy');
    t.textContent = 'Copied';
  } else if (t.dataset.call) {
    playCall(p); // playCall saves and re-renders when the script ends
  } else if (t.dataset.join) {
    // The business "joined": create a normal pending supplier application.
    db.applications.push({
      id: uid('a'), role: 'supplier', name: p.name, type: p.type, hood: p.hood, zip: p.zip,
      contact: 'sample@example.org', note: 'Joined after Scout outreach (simulated). Surplus: ' + p.surplus + '.',
      status: 'pending', sample: true
    });
    p.status = 'joined'; save(db); renderPipeline();
  } else if (t.dataset.later) {
    p.status = 'later'; save(db); renderPipeline();
  } else if (t.dataset.decline) {
    p.status = 'declined'; save(db); renderPipeline();
  }
};

renderPipeline();
