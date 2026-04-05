# Finance Data Processing and Access Control Backend

A lightweight Express + SQLite backend for a finance dashboard. It covers user management, role-based access control, financial records, and dashboard summaries with clean, human-readable business logic.

## Quick Start

```bash
npm install
npm start
```

Server starts at `http://localhost:4000` by default.

## Automated Tests

```bash
npm test
```

Tests run against an isolated SQLite file at `tests/test.db` and clean it up automatically.

## API Docs (Swagger UI)

Start the server and open:

- `http://localhost:4000/docs`

## Postman Collection

Import `postman_collection.json` into Postman.

You can also import the included environment file `postman_environment.json`.

Environment variables:

- `baseUrl` = `http://localhost:4000`
- `token_admin` = (auto-filled after login)
- `token_analyst` = (auto-filled after login)
- `token_viewer` = (auto-filled after login)

### Default Admin (auto-seeded)
If the database is empty, a default admin user is created on startup.

- Email: `admin@zorvyn.local`
- Password: `admin123`

You can override these with environment variables.

## Environment Variables

- `PORT` (default: `4000`)
- `JWT_SECRET` (default: `dev-secret`)
- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_PASSWORD`
- `BOOTSTRAP_ADMIN_NAME`

## Role Capabilities

- **Viewer**: dashboard summaries only
- **Analyst**: dashboard summaries + read-only records
- **Admin**: full access (users + records)

## API Overview

### Auth

- `POST /auth/login`
  - Body: `{ "email": "...", "password": "..." }`
  - Returns: `{ token, user }`

- `GET /auth/me`
  - Header: `Authorization: Bearer <token>`

### Users (admin only)

- `POST /users`
- `GET /users`
- `GET /users/:id`
- `PATCH /users/:id`

Example create:

```json
{
  "fullName": "Ava Patel",
  "email": "ava@example.com",
  "password": "securepass",
  "role": "analyst",
  "status": "active"
}
```

### Records

- `POST /records` (admin)
- `GET /records` (analyst, admin)
- `GET /records/:id` (analyst, admin)
- `PATCH /records/:id` (admin)
- `DELETE /records/:id` (admin)

Example record:

```json
{
  "amount": 4200,
  "kind": "income",
  "category": "Consulting",
  "occurredOn": "2026-04-01",
  "notes": "April retainer"
}
```

Filtering for `GET /records`:

- `from`, `to` (ISO dates)
- `category`, `kind`
- `minAmount`, `maxAmount`
- `limit`, `offset`
- `sort` (`date_desc`, `date_asc`, `amount_desc`, `amount_asc`)

### Dashboard

- `GET /dashboard/summary`
  - Optional query: `from`, `to`
  - Returns total income, total expense, net balance, category totals, recent activity, and a 6-month trend.

## Assumptions and Tradeoffs

- Dates are stored as ISO-8601 strings for simple filtering and readability.
- Amounts are positive numbers; `kind` distinguishes income vs. expense.
- SQLite is used for simplicity and local persistence.
- A bootstrap admin is created when the database is empty to keep the setup friction-free.

## Project Layout

- `src/app.js` – Express app wiring and middleware
- `src/server.js` – Startup + DB init + admin bootstrap
- `src/db.js` – SQLite helpers and schema
- `src/routes/` – Auth, Users, Records, Dashboard
- `src/middleware/auth.js` – JWT auth + role checks

## Example Flow

1. Login as the seeded admin.
2. Create analyst and viewer accounts.
3. Create income/expense records as admin.
4. Use analyst token to list records and view summary.
5. Use viewer token to access `/dashboard/summary` only.
