# FoodLoop

Extra food -> people who need it. A food-rescue matching prototype built by the AI Club for the International AI Startup Challenge.

**Demo only.** Plain HTML, CSS and JavaScript. No server, no accounts, no payments. Data is saved in the visitor's browser (localStorage). Nothing contacts anyone.

## Pages
| File | What it does |
|---|---|
| `index.html` | Public listings, ZIP/category filters, "I have extra food" and "We need food" forms |
| `apply.html` | Request to become a supplier or receiver |
| `supplier.html` | Suppliers post surplus food and pickup windows |
| `receiver.html` | Receivers request food and edit their hours/needs |
| `admin.html` | Approve requests, manage listings, and **match food to places with explanations** |

Admin demo passcode: `foodloop-demo` (a browser-only check, not real security).

## How the matcher works (`js/match.js`)
A rules-based scorer, not machine learning. Score out of 100: food type accepted 35, distance 25, hours overlap 20, cold storage 10, urgency 10. Every point has a plain-language reason shown to the admin. Distance is estimated from ZIP codes (no map service yet).

## Try it locally
Open `index.html` in a browser. Or run `python3 -m http.server` in this folder and visit http://localhost:8000.

## Put it on GitHub and Vercel
1. On github.com click **New repository**, name it `foodloop`, leave it empty, click Create.
2. Unzip this folder. In a terminal inside it, run these one at a time:
   - `git init`
   - `git add .`
   - `git commit -m "FoodLoop first version"`
   - `git branch -M main`
   - then copy the two lines GitHub shows under "push an existing repository" (they start with `git remote add origin` and `git push`).
   Or skip the terminal: on the new empty repo page click **uploading an existing file** and drag all the files in.
3. On vercel.com click **Add New > Project** and import the `foodloop` repo.
4. Leave every setting as is (Framework: Other, no build command) and click **Deploy**.
5. Vercel gives you a link. Every push redeploys it.

## Ideas for next steps
- Real distance with a geocoding service
- A real backend (Supabase or Firebase) and real logins
- Discovery agent that finds food banks and drafts outreach emails for a human to send
- Surplus forecasting
