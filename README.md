# HerSpot

Find a clean, safe washroom near you, with live status from other women: water, a working lock, light, cleanliness, pad bin, baby changing, whether it felt safe, and whether it's free.

Prototype for user testing in Mumbai, Delhi, Bangalore, Hyderabad, Pune and Goa. Places are real; washroom details and older reports are sample data.

## Run locally

```
npm install
npm run dev      # http://localhost:5173
npm test         # status engine tests
```

Without a Firebase config the app runs in **demo mode**: any number signs in with code `123456`, and reports stay on that device.

## Connect Firebase

1. In the Firebase console, enable **Authentication → Phone** and create a **Realtime Database**.
2. Paste the web app's `firebaseConfig` object into `src/lib/firebaseConfig.js` (it must include `databaseURL`).
3. Paste `database.rules.json` into **Realtime Database → Rules** and publish.
4. Add the live domain (for example `herspot.vercel.app`) under **Authentication → Settings → Authorized domains**.
5. Real SMS codes need the Blaze (pay-as-you-go) plan. On the free plan, add test numbers under **Authentication → Phone → Phone numbers for testing**.

## Deploy (Vercel)

Vercel detects Vite: it runs `npm run build` and serves `dist/`. Pushes to `main` redeploy once the GitHub repo is connected to the Vercel project.

## What the data holds

- `reports/{washroomId}/{reportId}`: `{ uid, t, c }`, where `c` maps a condition to `1` (yes) or `-1` (no). No location, no name, no number.
- `events/{id}`: anonymous usage events for testing (for example `report_submitted` with how long it took).
