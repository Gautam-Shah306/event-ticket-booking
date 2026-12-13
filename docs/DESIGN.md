# System Design — Event Ticket Booking System

## 1. Overview & Stack

- **Backend:** Node.js 24.x, TypeScript (strict), Express, Prisma ORM, PostgreSQL, Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Jest, Supertest
- **Frontend:** React, Vite, TypeScript (strict), Tailwind CSS, Vitest, React Testing Library
- **Database:** PostgreSQL 16 (via Docker Compose for local `dev` and `test` databases, and PostgreSQL service in GitHub Actions CI)
- **Design Governance:** Frontend follows `docs/frontend-design-rules.md` and `docs/frontend-design-system.json` ("Calm Functional Minimalism")

## 2. Architecture

### 2.1 Backend Layered Architecture (R5)

```text
HTTP Request
  -> Express Middleware (CORS, JSON parser, Auth JWT, Error handler)
  -> Routes (endpoint mapping & middleware wiring)
  -> Controllers (Zod input parsing, HTTP status/response formatting)
  -> Services (all business rules, clock injection, transaction orchestration)
  -> Repositories (interfaces in services; Prisma implementations only here)
  -> PostgreSQL
```

- **Strict boundaries:**
  - Business rules live **only** in `services/`.
  - `services/` depend only on repository interfaces and an injected `Clock` (`() => Date`), never directly on `PrismaClient` or Express `req`/`res`.
  - All Prisma calls live **only** inside `repositories/`.
  - All monetary values are integer paise (`pricePaise`, `totalPricePaise`).
  - All timestamps are UTC (`Date` / ISO-8601 UTC strings).

### 2.2 Frontend Architecture

- Single-page application (`frontend/src`) organized by pages, reusable UI components, API client, and auth context.
- Semantic design tokens (surface, text, border, accent, status, typography scale, spacing, radii) defined in Tailwind/CSS tokens before UI implementation, strictly avoiding unnecessary shadows, gradients, or decorative chrome.
- Client handles JWT persistence, role-aware UI controls (`USER` vs `ADMIN`), loading/empty/error states, and accessibility (WCAG 2.2 AA). Server remains the source of truth for all authorization and validation.

## 3. Entity-Relationship (ER) Model

```mermaid
erDiagram
    User ||--o{ Booking : places
    Event ||--o{ Booking : receives

    User {
        string id PK "UUID"
        string email UK "lowercase trimmed"
        string name
        string passwordHash
        enum role "USER | ADMIN (default USER)"
        datetime createdAt "UTC"
        datetime updatedAt "UTC"
    }

    Event {
        string id PK "UUID"
        string eventCode UK "uppercase, case-insensitive unique"
        string name
        string venue
        string category
        datetime startsAt "UTC"
        int pricePaise "integer >= 0"
        int seatsAvailable "integer >= 0"
        datetime createdAt "UTC"
        datetime updatedAt "UTC"
    }

    Booking {
        string id PK "UUID"
        string userId FK
        string eventId FK
        int tickets "integer >= 1"
        int totalPricePaise "pricePaise * tickets at booking time"
        enum status "CONFIRMED | CANCELLED"
        datetime bookedAt "UTC"
        datetime cancelledAt "UTC nullable"
    }
```

### Data Integrity & Concurrency Rules

- **`User.role`:** Always `USER` on public registration. `ADMIN` accounts are created only via a database seed script (`prisma/seed.ts`).
- **Implemented scope:** All backend endpoints (`GET /api/health`, `POST /api/auth/*`, `/api/events*`, and `/api/bookings*`) and Prisma models (`User`, `Event`, `Booking`) with migrations and `prisma/seed.ts` are implemented. The frontend SPA feature pages remain planned for upcoming prompts.
- **Database constraints:** PostgreSQL migrations enforce unique `User.email` (`LOWER("email")`), unique `Event.eventCode` (`UPPER("eventCode")`), `CHECK ("pricePaise" >= 0 AND "pricePaise" <= 10000000)`, `CHECK ("seatsAvailable" >= 0 AND "seatsAvailable" <= 100000)`, `CHECK ("tickets" >= 1)`, `CHECK ("totalPricePaise" >= 0)`, `BIGINT` `totalPricePaise` (returned as a safe JSON number), `ON DELETE RESTRICT` foreign keys on `Booking`, and indexes on `Booking(userId)` and `Booking(eventId)`.
- **Startup & Test DB Guards:** `src/config/env.ts` validates required env vars at server startup (`PORT`, `DATABASE_URL`, `JWT_SECRET` min 16 chars, `JWT_EXPIRES_IN`, `CORS_ORIGIN`). Integration tests enforce `assertTestDatabaseUrl` (`*_test` database only) and truncate tables between tests.
- **`Event.eventCode`:** Normalized to trimmed uppercase before uniqueness checks and persistence, guaranteeing case-insensitive uniqueness.
- **`Event.startsAt`:** Stored in UTC. Creating or updating an event with `startsAt <= now` is rejected with `400 VALIDATION_ERROR`. Booking an event or cancelling a booking when `startsAt <= now` is rejected with `409 CONFLICT`.
- **Atomic seat decrement on booking:** Executed inside a single database transaction using a conditional update (`UPDATE "Event" SET "seatsAvailable" = "seatsAvailable" - :tickets WHERE id = :id AND "seatsAvailable" >= :tickets AND "startsAt" > :now`) so concurrent requests cannot oversell seats or book started events, and booking insert failures roll back the seat decrement.
- **Atomic cancellation:** Executed inside a single database transaction that conditionally transitions `status` from `CONFIRMED` to `CANCELLED` (`WHERE id = :id AND status = 'CONFIRMED'`) and increments `seatsAvailable` by `tickets`. Prevents double-cancellation races.
- **Event deletion guard:** Deleting an event that has **any** booking record (whether `CONFIRMED` or `CANCELLED`) returns `409 CONFLICT`.

## 4. Folder Structure

```text
event-ticket-booking/
├── .github/
│   └── workflows/
│       └── ci.yml
├── docs/
│   ├── AGENT-RULES.md
│   ├── DESIGN.md
│   ├── frontend-design-rules.md
│   └── frontend-design-system.json
├── prompts/
│   └── antigravity/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── repositories/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── integration/
│   │   └── unit/
│   ├── .env.example
│   ├── eslint.config.mjs
│   ├── jest.config.ts
│   ├── package.json
│   ├── package-lock.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── styles/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── tests/
│   ├── .env.example
│   ├── eslint.config.mjs
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── docker-compose.yml
├── AGENTS.md
└── README.md
```

## 5. API Contract

### 5.1 Conventions, Auth & Error Envelope

- **Base prefix:** `/api`
- **Content-Type:** `application/json`
- **Authentication:** `Authorization: Bearer <jwt>`
  - **Public routes:** `GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`
  - **Protected routes:** All `/api/events*` and `/api/bookings*` endpoints require a valid JWT (`401 UNAUTHORIZED` if missing, malformed, or expired).
  - **Admin-only routes:** `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats` require `role === 'ADMIN'` (`403 FORBIDDEN` otherwise).
  - **JWT claims:** `{ sub: userId, email, role }`. Server derives `userId` and `role` solely from the verified token.
- **Standard Error Shape:**

```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | INTERNAL_ERROR",
    "message": "Human-readable explanation",
    "details": {}
  }
}
```

- **Status Code Policy:**
  - `400` — Schema/input validation failure (Zod) or malformed JSON request body (`VALIDATION_ERROR`)
  - `401` — Missing/invalid/expired JWT or wrong login credentials (`UNAUTHORIZED`)
  - `403` — Authenticated user lacks required role or ownership (`FORBIDDEN`)
  - `404` — Route or target resource not found (`NOT_FOUND`)
  - `409` — Business rule conflict (duplicate email/eventCode, insufficient seats, past event operation, already cancelled, event has bookings) (`CONFLICT`)
  - `413` — Request body exceeds size limit (`PAYLOAD_TOO_LARGE`)
  - `500` — Unexpected internal error (`{ error: { code: "INTERNAL_ERROR", message: "Internal server error" } }`, logged server-side via an injectable logger and never leaking stack traces or DB internals)

### 5.2 Endpoints

#### Health

- **`GET /api/health`** (Public)
  - **Response `200`:**
    ```json
    { "status": "ok" }
    ```

#### Auth

- **`POST /api/auth/register`** (Public)
  - **Request:**
    ```json
    { "name": "Alice", "email": "alice@example.com", "password": "Password123!" }
    ```
    - `name`: non-empty trimmed string (1–100 chars)
    - `email`: valid email, normalized lowercase
    - `password`: string (min 8 chars, max 72 UTF-8 bytes)
    - Any client-supplied `role` is ignored; created user always has `role: "USER"`.
  - **Response `201`:**
    ```json
    {
      "token": "<jwt>",
      "user": { "id": "<uuid>", "name": "Alice", "email": "alice@example.com", "role": "USER" }
    }
    ```
  - **Errors:** `400` (`VALIDATION_ERROR`), `409` (`CONFLICT` — email already registered)

- **`POST /api/auth/login`** (Public)
  - **Request:**
    ```json
    { "email": "alice@example.com", "password": "Password123!" }
    ```
  - **Response `200`:**
    ```json
    {
      "token": "<jwt>",
      "user": { "id": "<uuid>", "name": "Alice", "email": "alice@example.com", "role": "USER" }
    }
    ```
  - **Errors:** `400` (`VALIDATION_ERROR`), `401` (`UNAUTHORIZED` — invalid credentials)

#### Events (All require JWT)

Event response DTO shape:
```json
{
  "id": "<uuid>",
  "eventCode": "CONF-2027",
  "name": "Tech Summit 2027",
  "venue": "Bengaluru Convention Center",
  "category": "conference",
  "startsAt": "2027-03-15T10:00:00.000Z",
  "pricePaise": 150000,
  "seatsAvailable": 200,
  "createdAt": "2026-12-13T10:00:00.000Z",
  "updatedAt": "2026-12-13T10:00:00.000Z"
}
```

- **`POST /api/events`** (JWT, `ADMIN` only)
  - **Request:**
    ```json
    {
      "eventCode": "conf-2027",
      "name": "Tech Summit 2027",
      "venue": "Bengaluru Convention Center",
      "category": "conference",
      "startsAt": "2027-03-15T10:00:00.000Z",
      "pricePaise": 150000,
      "seatsAvailable": 200
    }
    ```
    - `eventCode`: non-empty trimmed string, stored uppercase
    - `startsAt`: ISO-8601 UTC datetime strictly in the future (`startsAt > now`)
    - `pricePaise`: JSON integer `0 <= pricePaise <= 10000000`
    - `seatsAvailable`: JSON integer `1 <= seatsAvailable <= 100000`
  - **Response `201`:** `{ "event": <EventDTO> }`
  - **Errors:** `400` (invalid payload or `startsAt <= now`), `401`, `403`, `409` (duplicate `eventCode`, case-insensitive)

- **`GET /api/events`** (JWT)
  - Lists all upcoming events (`startsAt > now`), sorted by `startsAt ASC`.
  - **Response `200`:** `{ "events": [<EventDTO>, ...] }`
  - **Errors:** `401`

- **`GET /api/events/search`** (JWT)
  - **Query Parameters (all optional, combinable with AND, upcoming only `startsAt > now`):**
    - `name`: case-insensitive substring match
    - `venue`: case-insensitive substring match
    - `category`: case-insensitive exact or trimmed match
    - `from`: ISO-8601 UTC datetime (`startsAt >= from`)
    - `to`: ISO-8601 UTC datetime (`startsAt <= to`)
    - `minPrice`: integer `>= 0` (`pricePaise >= minPrice`)
    - `maxPrice`: integer `>= 0` (`pricePaise <= maxPrice`)
  - **Response `200`:** `{ "events": [<EventDTO>, ...] }`
  - **Errors:** `400` (invalid date/number query params, `from > to`, or `minPrice > maxPrice`), `401`

- **`PUT /api/events/:id`** (JWT, `ADMIN` only)
  - **Request:** Any subset (at least one field) of `{ eventCode, name, venue, category, startsAt, pricePaise }`.
    - `seatsAvailable` is **not** modifiable via `PUT`; if present in body, rejected with `400 VALIDATION_ERROR`.
    - If `startsAt` is provided, must satisfy `startsAt > now`.
    - If `eventCode` is provided, stored uppercase and checked for case-insensitive uniqueness excluding `:id`.
  - **Response `200`:** `{ "event": <EventDTO> }`
  - **Errors:** `400`, `401`, `403`, `404` (event not found), `409` (duplicate `eventCode`)

- **`DELETE /api/events/:id`** (JWT, `ADMIN` only)
  - Deletes an event only if it has zero associated bookings.
  - **Response `204`:** Empty body
  - **Errors:** `401`, `403`, `404`, `409` (`CONFLICT` — event has one or more bookings)

- **`POST /api/events/:id/add-seats`** (JWT, `ADMIN` only)
  - **Request:**
    ```json
    { "seats": 50 }
    ```
    - `seats`: strict JSON integer `1 <= seats <= 100000` (rejects floats, strings, zero, negatives, or `> 100000` with `400`)
    - Atomically refuses to push `seatsAvailable` above `100000` (`409 CONFLICT`)
  - **Response `200`:** `{ "event": <EventDTO> }`
  - **Errors:** `400`, `401`, `403`, `404`, `409` (`CONFLICT` — resulting `seatsAvailable` would exceed `100000`)

#### Bookings (All require JWT)

Booking response DTO shape:
```json
{
  "id": "<uuid>",
  "userId": "<uuid>",
  "eventId": "<uuid>",
  "tickets": 2,
  "totalPricePaise": 300000,
  "status": "CONFIRMED",
  "bookedAt": "2026-12-13T10:15:00.000Z",
  "cancelledAt": null,
  "event": {
    "id": "<uuid>",
    "eventCode": "CONF-2027",
    "name": "Tech Summit 2027",
    "venue": "Bengaluru Convention Center",
    "category": "conference",
    "startsAt": "2027-03-15T10:00:00.000Z",
    "pricePaise": 150000
  }
}
```

- **`POST /api/events/:id/book`** (JWT)
  - **Request:**
    ```json
    { "tickets": 2 }
    ```
    - `tickets`: strict JSON integer `1 <= tickets <= 100000` (rejects floats, strings, zero, negatives)
  - **Transactional Behavior:**
    1. Load event (`404` if not found).
    2. Reject if `event.startsAt <= now` (`409` — event already started/past).
    3. Conditionally decrement `seatsAvailable` (`seatsAvailable >= tickets` and `startsAt > now`) (`409` if insufficient seats or started).
    4. Create `Booking` with `userId` from JWT, `tickets`, `totalPricePaise = event.pricePaise * tickets`, `status = "CONFIRMED"`, `bookedAt = now` (rolled back atomically if insert fails).
  - **Response `201`:** `{ "booking": <BookingDTO> }`
  - **Errors:** `400`, `401`, `404`, `409`

- **`GET /api/bookings/me`** (JWT)
  - Lists bookings belonging to the authenticated user (`userId` from JWT), ordered by `bookedAt DESC`.
  - **Response `200`:** `{ "bookings": [<BookingDTO>, ...] }`
  - **Errors:** `401`

- **`POST /api/bookings/:id/cancel`** (JWT)
  - **Transactional Behavior:**
    1. Load booking with its event (`404` if not found).
    2. Verify `booking.userId === currentUser.id` (`403 FORBIDDEN` otherwise, including for `ADMIN` users who are not the booking owner).
    3. Verify `booking.status === "CONFIRMED"` (`409 CONFLICT` if already `CANCELLED`).
    4. Verify `event.startsAt > now` (`409 CONFLICT` if event already started/past).
    5. Conditionally update booking (`status = "CANCELLED"`, `cancelledAt = now`) and increment `event.seatsAvailable` by `booking.tickets`.
  - **Response `200`:** `{ "booking": <BookingDTO> }`
  - **Errors:** `401`, `403`, `404`, `409`
