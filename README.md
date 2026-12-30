# New Bilal Motors

Vehicle inventory and installment management app (Dera Ghazi Khan) with a
React/Vite client and an Express/MongoDB API.

## Requirements

- Node.js 20.19+ or 22.12+ (required by the current Vite version)
- MongoDB, either local or a hosted service such as MongoDB Atlas

## First-time setup

1. In `server`, copy `.env.example` to `.env` and set:
   - `MONGO_URI` – your database link
   - `JWT_SECRET` – a long random value, **at least 32 characters**
   - `CLIENT_ORIGIN` – the website address allowed to call the API
     (for local work: `http://localhost:5173`)
   - `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET` and
     `TWILIO_VERIFY_SERVICE_SID` – Twilio Verify settings used to send and
     verify customer phone OTPs for optional registration verification and
     SMS password recovery. Registration works when Twilio is not configured.
   - `OWNER_NAME`, `OWNER_EMAIL`, `OWNER_PASSWORD` (12+ characters) for the
     first owner account
2. Install and start the API:

   ```powershell
   cd server
   npm install
   npm run dev
   ```

3. In a second terminal, install and start the client:

   ```powershell
   cd client
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite. The client uses
   `http://localhost:5000/api` in development and the Bilal Motors Vercel API
   in production by default. To use a different hosted API, set `VITE_API_URL`
   in `client/.env` to its full API base URL, such as
   `https://example.com/api`, then rebuild the client. The Vercel API project
   uses `server/vercel.json` to route nested API paths to the Express handler.

Car photos can be uploaded as JPEG, PNG, or WebP files (up to 5 MB each, 8
photos per car). They are stored in MongoDB GridFS. If the API is behind a
reverse proxy or public hostname, set `PUBLIC_API_ORIGIN` in `server/.env` to
the externally reachable API origin, such as `https://api.example.com`.
If hosted behind one trusted reverse proxy, set `TRUST_PROXY=true` so login
rate limits use the client address supplied by that proxy.

After updating an existing database, run `npm run migrate-customer-phones`
from `server` once. It canonicalizes existing phone numbers and stops for
manual review if two records resolve to the same number. Back up the database
before running migrations.

## Create the owner account

After MongoDB is running and the server environment values are set, run once:

```powershell
cd server
npm run create-owner
```

The owner creation script stops if the configured email already belongs to an
account; it does not silently promote an existing customer.

After signing in, open **Settings → Password recovery phone** and verify a
mobile number you control. Password recovery uses that number through Twilio
Verify. An owner account without a verified recovery phone cannot use SMS
password recovery.

## Pages

| Page | Who can open it |
| --- | --- |
| Home (available cars, WhatsApp button) | Everyone |
| Login / Register | Everyone |
| My Account (sales, balance, receipts, password change) | Customer |
| Dashboard, Inventory, Add/Edit Car, Customers, Sales, Receipts, Installment reports, Due tracker, Follow-ups | Owner only |

Business name, owner, phone and address are set in one place:
`client/src/config.js`.

## Security notes

- `server/.env` contains local credentials and is ignored by Git. Never share
  or upload it. If its credentials were exposed, rotate the database password
  and replace `JWT_SECRET`.
- Customers and visitors never receive purchase price or expenses; the API
  only sends those to a logged-in owner.
- Login is limited to 10 attempts per 15 minutes per connection.
- A customer can optionally verify their phone by SMS OTP during registration.
  SMS password recovery requires phone verification. If that
  number belongs to a walk-in record, registration promotes that same record,
  preserving its sales and payment history.
- Voided payments, down payments, and cancelled sales remain stored with the
  owner, timestamp, and reason. Voided amounts are omitted from current totals.
- `.env`, `.env.*`, and local environment files are ignored by Git. Never put
  real credentials in source code, documentation, or a shared archive.

## Production client build

```powershell
cd client
npm run build
```

The generated static site is in `client/dist`. Deploy it behind a web server
that serves `index.html` for client-side routes, and set `VITE_API_URL`
before building.

## Google Search visibility

The public site includes page titles and descriptions, dealership structured
data, `robots.txt`, and a sitemap. After deploying SEO changes, verify
`https://new-bilal-motors.vercel.app` in Google Search Console and submit
`https://new-bilal-motors.vercel.app/sitemap.xml`. A verified Google Business
Profile for the showroom's real address and phone also helps local search.
Google controls when pages are indexed and what search result text or position
is shown; submission does not guarantee a particular ranking or display.

## Checks and backups

Run the server unit tests with `npm test` from `server`, and run
`npm run build` from `client` before deploying.

Schedule regular MongoDB backups and verify that a backup can be restored.
For self-managed MongoDB, install MongoDB Database Tools and schedule
`server/scripts/backupMongo.ps1` once per day in Windows Task Scheduler. The
script reads `MONGO_URI` from the process environment or `server/.env`, writes
compressed, timestamped archives under `server/backups` and checks that each
archive is present and non-empty. It does not delete old archives; choose and
apply a retention period that fits available storage. Keep another copy
outside this computer and restrict access because backups
contain customer and financial records. For Atlas, configure Atlas automated
backups as well.

To schedule it, create a daily Task Scheduler task with **Start a program**:
use `powershell.exe` as the program and pass
`-NoProfile -ExecutionPolicy Bypass -File "C:\path\to\Bilal-Motors\server\scripts\backupMongo.ps1"`
as arguments. Run it under the Windows account that can read `server/.env`
and access MongoDB; set the start-in folder to the project’s `server` folder.

At least quarterly, restore a recent archive into an isolated test MongoDB
instance or a uniquely named test database. Point `RESTORE_TEST_URI` at that
test environment and run:

```powershell
mongorestore --gzip --archive="path-to-backup.archive.gz" --nsFrom="bilal-motors.*" --nsTo="bilal-motors-restore-check.*" --uri="$env:RESTORE_TEST_URI"
```

Confirm the collections and sample records are present, then remove the test
database. Never restore into the production database.
