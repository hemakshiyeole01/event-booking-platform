# ARTHAUS: Event Discovery & Ticket Booking

A full-stack ticket booking platform for concerts, theatre, conferences, sports and exhibitions across India. Visitors see a public landing page; logged-in users search events, book tickets and cancel bookings; admins manage events and seats from a dashboard. Built for the Incubyte *TDD Kata: Event Ticket Booking System*.

![Home](docs/screenshots/03-home-events.png)

## Features

**Users**
- Register and log in (JWT)
- Browse upcoming events; search and filter by name, venue, category, date range and price range
- Book tickets from a quick-book popup on each card or from the event page. The Book button is disabled for sold-out and already-started events
- My bookings: upcoming, past and cancelled tabs. Cancel before the event starts and the seats go back on sale

**Admins**
- Dashboard numbers calculated from the database
- Create, edit and delete events, and add seats

**Engineering**
- Backend built test-first: 89 automated tests, including concurrent-booking tests
- No overselling: seats are taken with one conditional update inside a database transaction
- Prices stored as integer paise, and every booking keeps the price it was made at
- Events are soft-deleted, so booking history is never lost

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios |
| Backend | Node.js, Express 5, TypeScript, Zod validation |
| Database | SQLite via Prisma 6 (a file database, not in-memory) |
| Auth | JWT, bcryptjs |
| Tests | Vitest, Supertest |

## Getting started

Requirements: Node.js 20 or newer (22 LTS recommended) and npm.

### 1. Backend (http://localhost:4000)
```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```
Open `backend/.env` and set `JWT_SECRET` and `ADMIN_PASSWORD`. To generate a secret:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Then create the database and demo data, and start the API:
```bash
npx prisma migrate dev
npm run db:seed
npm run dev
```

### 2. Frontend (http://localhost:5173)
```bash
cd frontend
npm install
cp .env.example .env        # optional; defaults to http://localhost:4000/api
npm run dev
```

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | the `ADMIN_EMAIL` in `backend/.env` (default `admin@arthaus.in`) | your `ADMIN_PASSWORD` |
| User | `demo@arthaus.in` | `Demo@12345` (development only) |

### Environment variables

| Variable | App | Purpose |
|---|---|---|
| `DATABASE_URL` | backend | SQLite file, e.g. `file:./dev.db` |
| `JWT_SECRET` | backend | Signs login tokens. Keep it private |
| `JWT_EXPIRES_IN` | backend | Token lifetime (default `1d`) |
| `PORT` | backend | API port (default 4000) |
| `FRONTEND_URL` | backend | Allowed CORS origin (default `http://localhost:5173`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | backend | The admin account created by the seed script |
| `VITE_API_URL` | frontend | API base URL |

### Useful commands

| Command (in `backend/`) | Does |
|---|---|
| `npm test` | Run the test suite (uses its own `test.db`) |
| `npm run test:coverage` | Tests with a coverage report |
| `npm run typecheck` / `npm run build` | Type-check / compile |
| `npm run db:seed` | Create or refresh the admin and the demo data (safe to re-run) |
| `npm run db:reset -- --force` | Rebuild `dev.db` from scratch and re-seed |

### Seed data and production
`npm run db:seed` creates the admin account plus 18 Indian events (concerts, theatre, conferences, sports, exhibitions: upcoming, nearly sold out, sold out and past), a demo user and sample bookings. Dates are relative to today. With `NODE_ENV=production` the seed creates **only the admin account**, never demo data. Development, tests and production use separate databases (`dev.db`, `test.db`, your own `DATABASE_URL`).

## Architecture

```
Routes -> Middleware (auth, validation) -> Controllers -> Services -> Prisma -> SQLite
```
The backend is organised by feature (`auth/`, `events/`, `bookings/`), each with routes, controller, service and schema. Controllers only translate HTTP; business rules live in services.

```
backend/   prisma/ (schema, migrations, seed)  src/ (auth, events, bookings, middleware, lib)  tests/
frontend/  src/ (components, pages, context, lib)
docs/      screenshots, test and coverage reports, design reference
prompts/   AI chat histories
```

## API reference

All amounts are in **paise** (150000 = ₹1,500). Send `Authorization: Bearer <token>` on every request except register and login. Errors look like `{ "error": "message", "details": [{ "field": "...", "message": "..." }] }`.

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | public | `{ name, email, password }`, always creates a USER. 201, 400, 409 (email taken) |
| POST | `/api/auth/login` | public | `{ email, password }`. 200, 401 |
| GET | `/api/auth/me` | user | Current user |
| GET | `/api/events` | user | Upcoming events. Admins can add `?includePast=true` |
| GET | `/api/events/search` | user | `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| GET | `/api/events/:id` | user | One event. 404 if missing or deleted |
| POST | `/api/events` | admin | Create. 201, 400, 409 (duplicate event code) |
| PUT | `/api/events/:id` | admin | Partial update. 409 on a duplicate code, 400 if total seats go below the seats already booked |
| DELETE | `/api/events/:id` | admin | Soft delete, 204 |
| POST | `/api/events/:id/add-seats` | admin | `{ "seats": 50 }` |
| GET | `/api/events/stats` | admin | Totals for the dashboard |
| POST | `/api/events/:id/book` | user | `{ "tickets": 2 }`. 201, 400 (invalid count, too many, sold out, started), 404 |
| GET | `/api/bookings/me` | user | The caller's bookings with event details |
| POST | `/api/bookings/:id/cancel` | owner | 200, 400 (event started), 403 (not yours), 404, 409 (already cancelled) |

## Business rules

- Event codes are unique (case-insensitive); duplicates are rejected with a clear error
- Tickets must be a whole number of at least 1 and no more than the seats available; invalid requests change nothing
- Events that have started cannot be booked
- A booking stores user, event, tickets, the ticket price at booking time, the total, the booking time and a status (CONFIRMED or CANCELLED)
- Only the owner can cancel, only before the event starts, and only once; cancelling returns the tickets to the seats available

## Testing

The backend was built test-first: for authentication, events and bookings the failing tests were committed before the implementation (see `git log` for `test:` commits followed by `feat:` commits, and a `refactor:` commit).

| Suite | Tests | Covers |
|---|---|---|
| `auth.test.ts` | 16 | Registration, hashing, duplicate emails, role protection, login, JWT and role guards |
| `events.test.ts` | 49 | Create, update, soft delete, unique codes, search filters, add-seats, stats, access control |
| `bookings.test.ts` | 22 | Ticket validation, seat limits, past events, price snapshot, cancellation rules, concurrent bookings and cancels |
| `health.test.ts` | 2 | API basics |
| **Total** | **89, all passing** | |

Full output: [docs/test-report.txt](docs/test-report.txt) and [docs/coverage-report.txt](docs/coverage-report.txt).

[EDIT: paste the coverage summary table from docs/coverage-report.txt here]

The frontend has a small test file for its formatting and filter helpers (`npm test` in `frontend/`), written after the code. Screens were verified manually against the seeded data. [EDIT: delete this paragraph if you skipped step 2.]

## Screenshots

| | |
|---|---|
| ![Landing](docs/screenshots/01-landing.png) | ![Login](docs/screenshots/02-login.png) |
| ![Search and filters](docs/screenshots/04-search-filters.png) | ![Quick book](docs/screenshots/05-quick-book.png) |
| ![Event details](docs/screenshots/06-event-details.png) | ![My bookings](docs/screenshots/07-my-bookings.png) |
| ![Cancel](docs/screenshots/08-cancel-dialog.png) | ![Admin dashboard](docs/screenshots/09-admin-dashboard.png) |
| ![Event form](docs/screenshots/10-admin-event-form.png) | ![Mobile](docs/screenshots/11-mobile.png) |

## Design decisions

- **Login required for event APIs**, following the assessment's "Protected" label. The landing page is public; any click that needs data goes to login and returns afterwards.
- **Money in paise** as integers, so there are no rounding errors. Prices are shown in ₹ with Indian digit grouping.
- **Seats are never read-then-written.** Booking and cancelling use one conditional update inside a transaction, so concurrent requests cannot oversell or double-restore.
- **Soft delete** keeps bookings pointing at a real event.
- **India time (IST)** is used for displaying and entering event times.
- **The JWT is stored in localStorage**, which is simple but readable by injected scripts. HTTP-only cookies would be the next step.

## Limitations and future work

No payment gateway, email notifications, seat maps, QR tickets or revenue analytics. The SQLite file suits a demo; a hosted database would be needed for deployment. There are no refresh tokens or rate limiting. Frontend component tests are minimal.

## My AI Usage

### Tools

| Tool | What I used it for |
|---|---|
| ChatGPT | Requirements analysis, stack and architecture choices, database design, API and test planning, the two-day schedule |
| Claude | Generating the backend, tests and frontend phase by phase from that plan; explaining the code; debugging build and test errors; drafting this README |
| Gemini | Generating the ArtHaus UI mockup used as the design reference; the colours, typography and screen layouts follow it and error explaination|

### How I worked

1. I planned with ChatGPT, then brought the plan to Claude and agreed a leaner folder structure.
2. I generated the mockup in Gemini and used it as the source of truth for the look.
3. Claude built one phase at a time. For the backend it wrote failing tests first; I ran them, saw them fail, committed, then implemented until they passed.
4. After every phase I ran the tests, tried the feature in the browser against the seeded data, and only then committed.
5. Every commit where AI helped carries a `Co-authored-by` trailer. The complete, unedited chat histories are in `prompts/`.

### What I wrote and decided myself

Most of the application code, the tests and the commit messages were generated by Claude, and I did not write the application by hand. My part was directing the work and checking it:

- **Planning:** I planned the project with ChatGPT and approved the final stack and architecture.
- **Design:** I generated the ArtHaus mockup in Gemini and made it the source of truth for the look.
- **Requirements beyond the PDF:** I specified the seed data (15 to 20 realistic Indian events in INR, across five categories, with low-availability, sold-out and past events, unique event codes, kept separate from production data).
- **Product decisions:**
  - Login is required for every event API, following the PDF's "Protected" label, while the landing page stays public and sends visitors to login on any click.
  - I chose feature-based folders over layer-based folders.
  - When I saw that the PDF asks for a Book button on each event, I asked for one on the event cards, and it opens a quick-book popup.
- **Verification:** After every phase I ran the test suite and tried the feature in the browser against the seeded data using a checklist. I reported the errors that appeared on my machine so they could be fixed.
- **Honest attribution:** Every commit names the tools that helped. I noticed my first commit had left out ChatGPT, which drafted the plan behind it, so I corrected it.
- [ADD ONLY IF TRUE: any test, function or file you typed or changed yourself, named specifically, for example "I wrote the DELETE tests in events.test.ts and the toEventFilters function myself". Delete this line if there is none.]

### Problems I found in AI output

- `prisma@latest` pulled an unstable major version that did not match the client, so I pinned Prisma 6.
- The newest TypeScript major removed the `moduleResolution: node` option, which broke the build and showed in the editor. I pinned TypeScript 5 and split the type-check config from the build config.
- Vitest also tried to run compiled copies of the tests in `dist/`, so I limited it to `tests/**/*.test.ts`.
- The first version of the event cards only linked to the details page. The assessment asks for a Book button on each event that is disabled for sold-out and started events, so I asked for it and it was added.

### Reflection

AI made the biggest difference to speed. I'm still learning JavaScript and TypeScript, and I built a full-stack app with authentication, database transactions and an admin dashboard in a few days. Working test-first gave me a way to trust the generated code: I watched each set of tests fail, then pass, and I could re-run them after every change. Because I did not write most of the code line by line, I focused on understanding the parts that matter most: how a booking takes seats with one conditional update inside a transaction so it cannot oversell, how the JWT and role checks protect each endpoint, and why events are soft-deleted. The AI was not always right. Version mismatches in Prisma, TypeScript and Vitest, and a missing Book button, only came to light because I ran the builds, the tests and every screen myself instead of trusting the output. Next time I would write more of the tests and service logic myself first and use AI to review and extend them, so more of the learning is hands-on. I would also write the frontend tests before the components and try deploying with a hosted database.