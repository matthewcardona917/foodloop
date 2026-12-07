// api/scout.js - the Scout page's REAL web research, running on Vercel.
//
// Why does this file live here instead of in js/? Two reasons:
//   1. The Brave Search API key is a secret. Code in js/ is public - anyone can
//      open it in a browser. Code in api/ runs on Vercel's servers, where the key
//      stays hidden in an Environment Variable.
//   2. Browsers block pages from calling some websites directly (CORS). A small
//      server function like this one is allowed to.
//
// How it works when someone clicks "Run the Scout":
//   GET /api/scout?zip=29201
//   1. Turn the ZIP into a city and state (OpenStreetMap Nominatim, free, no key).
//   2. Ask the Brave Search API for food businesses in that city.
//   3. Send back a tidy JSON list the Scout page can score and show.
//
// Setup (one time, by whoever owns the Vercel project):
//   1. Make a free account at https://brave.com/search/api/ and copy the API key.
//      The free plan is plenty for a school project (~2,000 searches a month).
//   2. In the Vercel dashboard: your project > Settings > Environment Variables.
//      Add BRAVE_API_KEY with the key as the value, then redeploy.
//   Never paste the key into any file in this repo, and never send it in chat.
//
// If the key is missing, this returns a 503 with a plain-English reason and the
// Scout page falls back to its built-in sample directory instead of breaking.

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

export default async function handler(req, res) {
  // 0. Check the ZIP early so mistakes get a friendly message.
  var zip = String((req.query && req.query.zip) || '').trim();
  if (!/^\d{5}$/.test(zip)) {
    res.status(400).json({ error: 'Please pass a 5-digit ZIP code, like /api/scout?zip=29201' });
    return;
  }

  var key = process.env.BRAVE_API_KEY;
  if (!key) {
    res.status(503).json({ error: 'Live search is not set up yet: BRAVE_API_KEY is missing in Vercel environment variables. See README ("How Scout works") for the setup steps.' });
    return;
  }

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

    // 2. Two Brave searches: one for prepared-food places, one for stores.
    //    Two searches per run keeps us well inside the free plan.
    var queries = [
      'restaurants cafes bakeries in ' + city + ' ' + state,
      'grocery store food market in ' + city + ' ' + state
    ];
    var found = [];
    for (var i = 0; i < queries.length; i++) {
      var data = await getJSON(
        'https://api.search.brave.com/res/v1/web/search?count=10&q=' + encodeURIComponent(queries[i]),
        { 'Accept': 'application/json', 'X-Subscription-Token': key }
      );
      (data.web && data.web.results ? data.web.results : []).forEach(function (r) {
        found.push(r);
      });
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

    res.status(200).json({
      zip: zip,
      city: city,
      state: state,
      businesses: businesses.slice(0, 12)
    });
  } catch (err) {
    // Any failure (network, Brave over quota, timeout) lands here. The Scout
    // page shows this reason and falls back to sample data.
    res.status(502).json({ error: 'Live search failed: ' + String(err && err.message ? err.message : err) });
  }
}
