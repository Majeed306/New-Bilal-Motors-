# What was changed

## Security (server)
- Keep the local `server/.env` private; it is excluded by `.gitignore`. Use
  `server/.env.example` as the placeholder template and rotate credentials if
  the local file was shared.
- `JWT_SECRET` must now be 32+ characters; server refuses to start otherwise.
- Added `helmet` security headers and login/register rate limits.
- CORS can be restricted with `CLIENT_ORIGIN`.
- Public `GET /api/cars` no longer exposes purchase price, expenses or
  purchase date, and only lists Available cars. Owner token gets everything.
- Passwords now need 8+ characters; login no longer crashes on accounts
  without a password; error messages no longer leak internals.

## Money correctness (server)
- Payments are added atomically: two payments at once can no longer push a
  sale over its price.
- Selling a car claims it atomically (no double sale) and puts it back in
  stock if saving the sale fails.
- A car with a sale record can no longer be deleted.
- Payment minimum aligned with the database rule (Rs. 1).

## New features
- Public catalogue with search, car photos and a WhatsApp enquiry button.
- Owner Inventory page (search, filter, cost, expected profit, Edit, Delete).
- Edit Car (`PUT /api/cars/:id` + `/edit-car/:id`).
- Dashboard money cards: still to collect, collected this month, overdue
  installments, unsold stock cost.
- Duplicate phone check for walk-in customers.
- Owner pages are protected on the client; expired logins are cleared.
- Car photos upload to MongoDB GridFS and are limited to eight files per car.
- Walk-in customers are created with their sale and removed if saving the sale fails.
- New and legacy installment plans share one schedule calculation helper.
- `/api/health` check, 404 page, unknown-route handling.

## Cleanup
- Owner name, phone and address live in `client/src/config.js` only.
- Login/Register use on-page error messages instead of pop-ups.
- Database indexes on sales by customer and car.
