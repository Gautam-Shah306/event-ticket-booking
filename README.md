# Event Ticket Booking System

A full-stack Event Ticket Booking System built with strict Test-Driven Development (TDD), clean layered architecture, and PostgreSQL persistence.

## Current Scope

Implemented so far:

- PostgreSQL 16 Docker Compose setup (`event_booking_dev` and `event_booking_test` databases)
- Backend walking skeleton (`GET /api/health`, JSON `404 NOT_FOUND`, `400 VALIDATION_ERROR` on malformed JSON, `413 PAYLOAD_TOO_LARGE` on oversized bodies, sanitized `500 INTERNAL_ERROR`, and `CORS_ORIGIN` restriction)
- Frontend React + Vite + Tailwind CSS v4 + Vitest scaffold
- GitHub Actions CI pipeline for lint, typecheck, test coverage, and build

- **Planned Architecture & API Contract:** See [`docs/DESIGN.md`](docs/DESIGN.md).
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

This starts PostgreSQL 16 on `localhost:5432` and provisions both `event_booking_dev` and `event_booking_test` databases.

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
npm ci
```

Available scripts in `backend/`:

- `npm run dev` — Start the development server (`tsx watch src/server.ts`)
- `npm run build` — Compile TypeScript into `dist/`
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run `tsc --noEmit`
- `npm test` — Run Jest test suite
- `npm run test:coverage` — Run Jest with coverage report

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
- `npm run test:coverage` — Run Vitest with V8 coverage report

## Screenshots

_Application UI screenshots will be added once the frontend feature pages are implemented._

## My AI Usage

### Tools Used

- **Claude:** Used for upfront architectural planning, breaking requirements into incremental TDD prompts, and reviewing contracts and security boundaries.
- **Antigravity:** Used for repository scaffolding, writing design documentation, implementing tests and application code under Red-Green-Refactor discipline, and running local verification checks.

### How AI Was Used

1. **Planning & Prompt Structuring (Claude):** Reviewed requirements and structured the work into incremental milestones with explicit architecture and security guardrails.
2. **Design & Implementation (Antigravity):** Authored `docs/DESIGN.md`, configured PostgreSQL via Docker Compose, pinned exact npm dependencies with lockfiles, created the GitHub Actions CI pipeline, and implemented the walking skeleton (`GET /api/health`, `400` malformed JSON, `404`, `413`, sanitized `500`, and `CORS_ORIGIN` restriction).

### Reflection on Workflow Impact

TODO: Repository owner to add personal reflection on how AI tools impacted the development workflow.
