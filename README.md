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
   - `OWNER_NAME`, `OWNER_EMAIL`, `OWNER_PASSWORD` (12+ characters) for the
     first owner account
2. Install and start the API:

   ```powershell
   cd C:\Users\ut\Bilal-Motors-updated\Bilal-Motors\server
   npm install
   npm run dev
   ```

3. In a second terminal, install and start the client:

   ```powershell
   cd C:\Users\ut\Bilal-Motors-updated\Bilal-Motors\client
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite. The client uses
   `http://localhost:5000/api` by default. For a hosted API, set
   `VITE_API_URL` in `client/.env` to its full API base URL, such as
   `https://example.com/api`, then rebuild the client.

Car photos can be uploaded as JPEG, PNG, or WebP files (up to 5 MB each, 8
photos per car). They are stored in MongoDB GridFS. If the API is behind a
reverse proxy or public hostname, set `PUBLIC_API_ORIGIN` in `server/.env` to
the externally reachable API origin, such as `https://api.example.com`.

## Create the owner account

After MongoDB is running and the server environment values are set, run once:

```powershell
cd C:\Users\ut\Bilal-Motors-updated\Bilal-Motors\server
npm run create-owner
```

The owner creation script stops if the configured email already belongs to an
account; it does not silently promote an existing customer.

## Pages

| Page | Who can open it |
| --- | --- |
| Home (available cars, WhatsApp button) | Everyone |
| Login / Register | Everyone |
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

## Production client build

```powershell
cd C:\Users\ut\Bilal-Motors-updated\Bilal-Motors\client
npm run build
```

The generated static site is in `client/dist`. Deploy it behind a web server
that serves `index.html` for client-side routes, and set `VITE_API_URL`
before building.
