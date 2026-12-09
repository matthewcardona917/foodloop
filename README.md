# FoodLoop

**FoodLoop helps connect surplus food with people and organizations that need it.** This food-rescue matching prototype was built by the AI Club for the International AI Startup Challenge.

## Project status

**Demo only.** FoodLoop is a front-end prototype built with plain HTML, CSS, and JavaScript. It does not have a server, user accounts, or payment processing. Data is stored in the visitor's browser using `localStorage`; the demo does not contact suppliers, receivers, or other organizations.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Browse food listings and receiving locations, filter by ZIP code or category, and submit food or receiving-place information. |
| `apply.html` | Apply to join FoodLoop as a food supplier or receiver. |
| `supplier.html` | Post surplus food and provide pickup windows. |
| `receiver.html` | Update receiving hours and food needs, and request available food. |
| `admin.html` | Review applications and listings, manage organizations, keep the schedule calendar, and match food with receiving locations using explainable recommendations. The AI Matching Agent tab ranks a recommended match for every waiting donation and explains it; a person still confirms every match. |
| `scout.html` | Run Scout, the club's discovery agent: it searches the live web for nearby food businesses (with a sample-data fallback), scores their fit with explanations, drafts outreach emails for human review, and practices calls. |

The demo admin passcode is `foodloop-demo`. This is a browser-only demonstration check, not real authentication or security.

## How the AI Matching Agent works

The agent tab in the admin dashboard (`js/agent.js`) is a transparent, rules-based helper, not a generative AI model and not an external service. For every approved donation it ranks approved receivers with the same explainable scoring as the matcher (food category 35, ZIP estimate 25, pickup-hours overlap 20, cold storage 10, urgency 10), never recommends a candidate with a compatibility blocker, and lets explicit receiver requests break ties. It only recommends: an administrator clicks to confirm each match, and the confirmation code refuses any match with a blocker even by accident. It never contacts suppliers or receivers.

## How Scout works

Scout (`js/scout.js`) finds businesses that might donate food and helps a human do outreach, without ever contacting anyone itself. Research is real: clicking "Run the Scout" asks our own small Vercel function (`api/scout.js`) to search the live web for food businesses near a ZIP code. It geocodes the ZIP with OpenStreetMap's free Nominatim service, then searches with the Firecrawl Search API. Real results are badged **Live web result** and link to the business's own site so a person can verify it. If live search isn't set up (or fails), Scout falls back to a built-in directory of made-up businesses badged **Sample**. Because the site is public, `api/scout.js` also protects the free credit budget: each visitor gets a few searches a minute, the whole site gets 8 live searches a day, and repeat searches for the same ZIP are remembered for 6 hours. When the budget is hit, the page says so and uses sample data.

Every business, live or sample, gets a fit score out of 100 with a plain-language explanation for every point. Scout drafts an outreach email that a person edits and approves; nothing is ever emailed from the site (the Copy button is how a draft would leave), and the practice call is a scripted transcript with no phone involved. If a business "joins," it appears in the admin review queue like any other application.

### Turning on live search (one-time setup)

1. Make a free account at [firecrawl.dev](https://www.firecrawl.dev/) and copy the API key. The free plan is 1,000 credits a month with no credit card, and one Scout run uses 4 credits, so it is plenty for a school project.
2. In the Vercel dashboard, open the project and go to **Settings > Environment Variables**. Add a variable named `FIRECRAWL_API_KEY` with the key as the value, then redeploy.
3. Done: "Run the Scout" now returns real businesses. Without the key it keeps working with sample data.

The key lives only in Vercel's environment variables and is used only by `api/scout.js` on the server. Never paste it into any file in this repo or send it in a chat.

## How food matching works

The matcher in `js/match.js` uses a rules-based scoring system, not machine learning. Each potential match receives a score out of 100:

- Food category accepted: 35 points
- ZIP-code proximity estimate: 25 points
- Pickup and receiving-hours overlap: 20 points
- Appropriate cold-storage availability: 10 points
- Urgency: 10 points

The admin page explains each score in plain language so a person can review the recommendation and make the final decision. Distance is estimated by comparing ZIP codes; the prototype does not use a mapping or geocoding service.

## Run locally

Open `index.html` in a browser, or run the following command from the project folder:

```bash
python3 -m http.server
```

Then visit `http://localhost:8000`.

## Deployment

The project can be hosted as a static site on GitHub Pages, Vercel, or another static hosting provider. No build command or framework is required.

For Vercel, import the GitHub repository and keep the framework preset set to **Other**. No build command is needed.

## Possible next steps

- Use a geocoding service to calculate more accurate distances.
- Add a real backend, such as Supabase or Firebase, with secure user authentication.
- Build a discovery assistant that finds food banks and shelters and drafts outreach messages for a person to review and send.
- Explore surplus-food forecasting.

## Important limitations

FoodLoop is a demonstration, not an operational food-rescue service. Sample listings are examples, matching recommendations are estimates, and the browser-only admin check is not secure. Do not use the prototype to coordinate real food donations or share sensitive contact information.
