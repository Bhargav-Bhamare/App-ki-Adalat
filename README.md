# NyaayDrishti

NyaayDrishti is an Express/EJS judicial-workflow demo with role-based lawyer, judge, and court-master portals. MongoDB stores user accounts, cases, and sessions.

## Run locally

Requirements: Node.js 22.18 or newer within Node 22, and MongoDB.

```powershell
npm ci
$env:MONGO_URI = "mongodb://localhost:27017/NyaayDrishti"
$env:SESSION_SECRET = "use-a-long-random-value"
npm start
```

The app listens on `PORT` when set (8080 otherwise). Run `npm test` for the focused scheduling, authentication, health-check, and filing-review tests.

## Deploy on Render

Create a Web Service from this repository and use the included `render.yaml` Blueprint, or configure:

- **Build Command:** `npm ci`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`
- **Environment:** `NODE_ENV=production`
- **Required secrets:** `ATLASDB_URL` (MongoDB Atlas connection string) and `SESSION_SECRET` (long, random, private value)

`MONGO_URI` can be used instead of `ATLASDB_URL`. Production startup intentionally fails when the database URL or session secret is missing. Ensure MongoDB Atlas permits connections from the Render service and the database user has read/write access. Never commit either secret.

For staff access, register an account and have an administrator set its `role` field in the MongoDB `lawyers` collection to `JUDGE` or `COURTMASTER`. Use the corresponding portal login afterward. Lawyer self-registration always creates a `LAWYER` account; it cannot assign a staff role.

To add the bundled sample cases to a specific lawyer account, set `SEED_LAWYER_ID` to that account's MongoDB ID and run `node init/index.js` with the database URL configured. The seed command does not create staff or lawyer accounts.

## Current feature boundaries

Case filing, lawyer-owned case listing, profile updates, court-master scrutiny approval/objections, cause-list generation, case status actions, and schedule extensions use MongoDB. Lawyer notifications and defect alerts are derived from persisted case/hearing data. Document upload, hearing history, real-time messaging, and daily finalization do not yet have persistence/integrations. Judge overview figures and the court-master hearing-coordination/closure panels still contain demonstration-only data.
