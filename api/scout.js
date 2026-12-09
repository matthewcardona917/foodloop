// api/scout.js - the Scout page's REAL web research, running on Vercel.
//
// Why does this file live here instead of in js/? Two reasons:
//   1. The Firecrawl API key is a secret. Code in js/ is public - anyone can
//      open it in a browser. Code in api/ runs on Vercel's servers, where the key
//      stays hidden in an Environment Variable.
//   2. Browsers block pages from calling some websites directly (CORS). A small
//      server function like this one is allowed to.
//
// How it works when someone clicks "Run the Scout":
//   GET /api/scout?zip=29201
//   1. Turn the ZIP into a city and state (OpenStreetMap Nominatim, free, no key).
//   2. Ask the Firecrawl Search API for food businesses in that city.
//   3. Send back a tidy JSON list the Scout page can score and show.
//
// Setup (one time, by whoever owns the Vercel project):
//   1. Make a free account at https://www.firecrawl.dev/ and copy the API key.
//      The free plan is 1,000 credits a month, no credit card needed. A Scout
//      run uses 4 credits (two searches), so that's plenty for a school project.
//   2. In the Vercel dashboard: your project > Settings > Environment Variables.
//      Add FIRECRAWL_API_KEY with the key as the value, then redeploy.
//   Never paste the key into any file in this repo, and never send it in chat.
//
// If the key is missing, this returns a 503 with a plain-English reason and the
// Scout page falls back to its built-in sample directory instead of breaking.

// ---------- Soft guard: the site is public, so anyone could hammer this
// endpoint and spend the 1,000 free monthly Firecrawl credits. Slow that down:
//   - each visitor (by IP) can search at most 3 times a minute,
//   - the whole site can do at most 8 live searches a day (32 credits),
//   - repeat searches for the same ZIP are remembered for 6 hours (free).
// When the guard trips, the Scout page falls back to its sample directory.
// Honest limitation: Vercel can run several copies of this function at once,
// and each copy keeps its own counters, which reset when a copy restarts.
// So this is a speed bump, not a wall. A real launch would keep counts in a
// shared store (like Vercel KV) or use Vercel's firewall rules.
var PER_MINUTE = 3;
var PER_DAY = 8;
var CACHE_MS = 6 * 60 * 60 * 1000;
var ipHits = {}; // ip -> { count, windowStart }
var daily = { day: '', count: 0 };
var cache = {}; // zip -> { at, payload }

// Websites that are directories or delivery apps, not a business's own site.
// Scout skips these so results are real businesses a human could contact.
var AGGREGATORS = ['yelp.', 'tripadvisor.', 'doordash.', 'ubereats.', 'grubhub.',
  'postmates.', 'facebook.', 'instagram.', 'yellowpages.', 'mapquest.',
  'foursquare.', 'zomato.', 'opentable.', 'seamless.', 'wikipedia.',
  'indeed.', 'glassdoor.', 'linkedin.', 'reddit.', 'nextdoor.'];

function isAggregator(url) {
  try {
    var host = new URL(url).hostname.toLowerCase();
    return AGGREGATORS.some(function (a) { return host.includes(a); });
  } catch (e) { return true; } // a URL we can't read is no use to us
}

// Guess the kind of food business from its title and description.
function guessType(text) {
  var t = text.toLowerCase();
  if (/bakery|bagel|bread|pastry|donut|doughnut/.test(t)) return 'Bakery';
  if (/coffee|cafe|café|espresso/.test(t)) return 'Cafe';
  if (/grocery|supermarket|food market|farmers market|produce/.test(t)) return 'Grocery store';
  if (/deli|sandwich/.test(t)) return 'Deli';
  if (/restaurant|pizza|grill|kitchen|diner|bistro|taqueria|bbq|barbecue|sushi|thai|mexican|italian/.test(t)) return 'Restaurant';
  if (/cater/.test(t)) return 'Caterer';
  return 'Food business';
}

// One polite call to a website, with a timeout so a slow site can't hang Scout.
async function getJSON(url, headers, timeoutMs) {
  var ctrl = new AbortController();
  var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 8000);
  try {
    var res = await fetch(url, { headers: headers || {}, signal: ctrl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// One Firecrawl search. POSTs the query and returns the web results array.
// Docs: https://docs.firecrawl.dev/features/search
async function firecrawlSearch(query, key) {
  var ctrl = new AbortController();
  var timer = setTimeout(function () { ctrl.abort(); }, 10000);
  try {
    var res = await fetch('https://api.firecrawl.dev/v2/search', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query: query, limit: 10 }),
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error('Firecrawl said HTTP ' + res.status);
    var data = await res.json();
    return data && data.data && data.data.web ? data.data.web : [];
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  // 0. Check the ZIP early so mistakes get a friendly message.
  var zip = String((req.query && req.query.zip) || '').trim();
  if (!/^\d{5}$/.test(zip)) {
    res.status(400).json({ error: 'Please pass a 5-digit ZIP code, like /api/scout?zip=29201' });
    return;
  }

  var key = process.env.FIRECRAWL_API_KEY;
  if (!key) {
    res.status(503).json({ error: 'Live search is not set up yet: FIRECRAWL_API_KEY is missing in Vercel environment variables. See README ("How Scout works") for the setup steps.' });
    return;
  }

  // ---------- Guard checks, before anything spends a credit.
  var ip = String((req.headers && (req.headers['x-forwarded-for'] || '')).split(',')[0] || 'unknown').trim();
  var now = Date.now();

  // A remembered answer for this ZIP is free - serve it without counting.
  var remembered = cache[zip];
  if (remembered && now - remembered.at < CACHE_MS) {
    res.status(200).json(remembered.payload);
    return;
  }

  // Per-visitor throttle: at most PER_MINUTE searches a minute.
  var hits = ipHits[ip];
  if (!hits || now - hits.windowStart > 60000) { hits = ipHits[ip] = { count: 0, windowStart: now }; }
  if (hits.count >= PER_MINUTE) {
    res.status(429).json({ error: 'Whoa, slow down - Scout allows a few searches a minute per person. Try again in a moment.' });
    return;
  }

  // Whole-site daily budget: at most PER_DAY live searches a day.
  var today = new Date().toISOString().slice(0, 10);
  if (daily.day !== today) { daily = { day: today, count: 0 }; }
  if (daily.count >= PER_DAY) {
    res.status(429).json({ error: 'Scout hit today\'s live-search budget (the free plan is small). It will use practice data - live search resets tomorrow.' });
    return;
  }
  hits.count++;
  daily.count++;

  // Keep the counters from growing forever if thousands of people visit.
  if (Object.keys(ipHits).length > 5000) { ipHits = {}; }
  if (Object.keys(cache).length > 500) { cache = {}; }

  try {
    // 1. ZIP -> city, state. Nominatim is free; its usage policy asks for a
    //    clear User-Agent naming the project, so we send one.
    var geo = await getJSON(
      'https://nominatim.openstreetmap.org/search?postalcode=' + zip + '&countrycodes=us&format=json&limit=1',
      { 'User-Agent': 'FoodLoop school project (github.com/matthewcardona917/foodloop)' }
    );
    if (!geo.length) {
      res.status(404).json({ error: 'Could not find that ZIP code. Check it and try again.' });
      return;
    }
    // display_name looks like "29201, Columbia, Richland County, South Carolina, United States"
    var parts = geo[0].display_name.split(', ');
    var city = parts.length >= 4 ? parts[1] : zip;
    var state = parts.length >= 3 ? parts[parts.length - 2] : '';

    // 2. Two Firecrawl searches: one for prepared-food places, one for stores.
    //    Two searches per run (4 credits) keeps us well inside the free plan.
    var queries = [
      'restaurants cafes bakeries in ' + city + ' ' + state,
      'grocery store food market in ' + city + ' ' + state
    ];
    var found = [];
    for (var i = 0; i < queries.length; i++) {
      var results = await firecrawlSearch(queries[i], key);
      results.forEach(function (r) { found.push(r); });
    }

    // 3. Clean up: drop aggregators, drop duplicates, guess each type.
    var seen = {};
    var businesses = [];
    found.forEach(function (r) {
      if (!r.url || isAggregator(r.url)) return;
      var name = (r.title || '').replace(/\s*[|\u2013\u2014-]\s*(Home|Official Site|Menu|Order Online).*$/i, '').trim();
      if (!name) return;
      var dedupeKey = name.toLowerCase();
      if (seen[dedupeKey]) return;
      seen[dedupeKey] = true;
      var description = (r.description || '').replace(/\s+/g, ' ').trim();
      businesses.push({
        name: name,
        url: r.url,
        description: description,
        type: guessType(name + ' ' + description)
      });
    });

    var payload = {
      zip: zip,
      city: city,
      state: state,
      businesses: businesses.slice(0, 12)
    };
    cache[zip] = { at: now, payload: payload }; // remember repeat searches, free
    res.status(200).json(payload);
  } catch (err) {
    // Any failure (network, Firecrawl over quota, timeout) lands here. The Scout
    // page shows this reason and falls back to sample data.
    res.status(502).json({ error: 'Live search failed: ' + String(err && err.message ? err.message : err) });
  }
}
