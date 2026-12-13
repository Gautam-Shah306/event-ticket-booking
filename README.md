# Event Ticket Booking System

A full-stack Event Ticket Booking System built with strict Test-Driven Development (TDD), clean layered architecture, and transactional PostgreSQL persistence.

## Overview

The system enables users to register, authenticate via JWT, browse and search upcoming events, book tickets with atomic seat-availability guarantees, view their bookings, and cancel eligible bookings before an event begins. Administrators (provisioned exclusively via seed scripts) can create, update, and delete events and replenish seat capacity.

- **Architecture & API Contract:** See [`docs/DESIGN.md`](docs/DESIGN.md).
- **Governance & Rules:** See [`docs/AGENT-RULES.md`](docs/AGENT-RULES.md) and [`docs/frontend-design-rules.md`](docs/frontend-design-rules.md).

## Tech Stack

- **Backend:** Node.js 24.x, TypeScript (strict), Express 5, Prisma ORM, PostgreSQL 16, Zod, JSON Web Tokens, bcryptjs, Jest, Supertest
- **Frontend:** React 19, Vite, TypeScript (strict), Tailwind CSS v4, Vitest, React Testing Library
- **Infrastructure & CI:** Docker Compose (PostgreSQL with `event_booking_dev` and `event_booking_test`), GitHub Actions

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

- **Claude:** Used for upfront architectural planning, breaking requirements into incremental TDD prompts, and reviewing contracts, security boundaries, and edge cases.
- **Antigravity:** Used for repository scaffolding, writing design documentation, implementing tests and application code under strict Red-Green-Refactor discipline, and running local verification checks.

### How AI Was Used

1. **Planning & Prompt Structuring (Claude):** Reviewed requirements and structured the work into incremental milestones (foundation, auth, events, bookings, frontend UI, verification) with explicit architecture and security guardrails.
2. **Design & Implementation (Antigravity):** Authored `docs/DESIGN.md`, configured PostgreSQL via Docker Compose, pinned exact npm dependencies with lockfiles, created the GitHub Actions CI pipeline, and implemented the walking skeleton (`GET /api/health`, 404, and sanitized 500 handling) following Red-Green-Refactor commits.

### Reflection on Workflow Impact

Separating planning/review (Claude) from step-by-step TDD implementation (Antigravity) kept each change small, verifiable, and grounded in explicit API contracts. Enforcing Red-before-Green test runs prevented speculative code and ensured every endpoint behavior and error boundary was verified directly against Supertest and PostgreSQL.
