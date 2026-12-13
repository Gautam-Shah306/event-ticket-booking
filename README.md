# Event Ticket Booking System

A full-stack Event Ticket Booking System built with strict Test-Driven Development (TDD), clean layered architecture, and PostgreSQL persistence.

## Current Scope

Implemented so far:

- **Database & Migrations:** PostgreSQL 16 via Docker Compose (`event_booking_dev` and `event_booking_test`) with committed Prisma `User`, `Event`, and `Booking` migrations, case-insensitive uniqueness indexes, `RESTRICT` foreign keys, `BIGINT` booking totals, and database `CHECK` constraints (`pricePaise <= 10000000`, `seatsAvailable <= 100000`, `tickets >= 1`).
- **Authentication & Seed:** `POST /api/auth/register`, `POST /api/auth/login`, bcrypt password hashing (8 char min, 72 byte max), HS256-only JWT verification, `requireAdmin` guard, and idempotent `prisma/seed.ts` admin seeding from env vars.
- **Events API:** `POST /api/events`, `GET /api/events` (upcoming, soonest first), `GET /api/events/search` (`name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`), `PUT /api/events/:id` (partial updates without modifying seats), `DELETE /api/events/:id` (returns `409` if any confirmed or cancelled booking exists), and `POST /api/events/:id/add-seats` (atomic increment capped at `100000`).
- **Bookings API:** `POST /api/events/:id/book` (transactional conditional seat decrement + `totalPricePaise` locked at booking time), `GET /api/bookings/me` (caller's bookings newest first with event details), and `POST /api/bookings/:id/cancel` (atomic owner-only cancellation before event start restoring seats once).
- **Error Handling & Security:** Startup env validation (`src/config/env.ts`), `CORS_ORIGIN` restriction, JSON `400 VALIDATION_ERROR` (including malformed JSON), `401`/`403`/`404`/`409`, `413 PAYLOAD_TOO_LARGE` (100kb limit), and sanitized `500 INTERNAL_ERROR` with injectable server-side logging.
- **Frontend & CI:** React + Vite + Tailwind CSS v4 + Vitest scaffold and GitHub Actions CI running `npm ci`, Prisma generate/migrate, lint, typecheck, test coverage gates (80% global, 90% backend services), and build.

- **Architecture & API Contract:** See [`docs/DESIGN.md`](docs/DESIGN.md).
- **Governance & Rules:** See [`docs/AGENT-RULES.md`](docs/AGENT-RULES.md) and [`docs/frontend-design-rules.md`](docs/frontend-design-rules.md).

## Tech Stack

- **Backend:** Node.js 24.x, TypeScript (strict), Express 5, Prisma ORM, PostgreSQL 16, Zod, JSON Web Tokens, bcryptjs, Jest, Supertest
- **Frontend:** React 19, Vite, TypeScript (strict), Tailwind CSS v4, Vitest, React Testing Library
- **Infrastructure & CI:** Docker Compose, GitHub Actions

## Local Setup

### Prerequisites

- Node.js **24.x** and npm
- Docker Desktop (running)

### 1. Start PostgreSQL

From the repository root:

```bash
docker compose up -d
```

This starts PostgreSQL 16 on `127.0.0.1:5432` and provisions both `event_booking_dev` and `event_booking_test` databases.

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
npm ci
npx prisma generate
npx prisma migrate deploy
npx tsx prisma/seed.ts
```

Available scripts in `backend/`:

- `npm run dev` — Start the development server (`tsx watch src/server.ts`)
- `npm run build` — Compile TypeScript into `dist/`
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run `tsc --noEmit`
- `npm test` — Run Jest test suite (uses `TEST_DATABASE_URL` ending in `_test`)
- `npm run test:coverage` — Run Jest with R9 coverage thresholds

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env
npm ci
```

Available scripts in `frontend/`:

- `npm run dev` — Start the Vite dev server
- `npm run build` — Typecheck and build production bundle into `dist/`
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run `tsc --noEmit`
- `npm test` — Run Vitest test suite
- `npm run test:coverage` — Run Vitest with V8 coverage thresholds

## Screenshots

_Application UI screenshots will be added once the frontend feature pages are implemented._

## My AI Usage

### Tools Used

- **Claude:** Used for upfront architectural planning, breaking requirements into incremental TDD prompts, and reviewing contracts and security boundaries.
- **Antigravity:** Used for repository scaffolding, writing design documentation, implementing tests and application code under Red-Green-Refactor discipline, and running local verification checks.

### How AI Was Used

1. **Planning & Prompt Structuring (Claude):** Reviewed requirements and structured the work into incremental milestones with explicit architecture and security guardrails.
2. **Design & Implementation (Antigravity):** Authored `docs/DESIGN.md`, configured PostgreSQL via Docker Compose and Prisma migrations, implemented Auth, seed, Events, and transactional Bookings endpoints under TDD, configured Jest/Vitest coverage gates, and verified builds and CI.

### Reflection on Workflow Impact

TODO: Repository owner to add personal reflection on how AI tools impacted the development workflow.
