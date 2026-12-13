# Frontend Architecture & Design System

Governing specs: [`docs/frontend-design-rules.md`](./frontend-design-rules.md) and [`docs/frontend-design-system.json`](./frontend-design-system.json) ("Calm Functional Minimalism", v1.0.0).

## 1. Product Understanding & Principle Mapping

- **Product Purpose:** An Event Ticket Booking SPA where attendees register, sign in, browse and filter upcoming events, book tickets with clear pricing and seat availability feedback, and manage or cancel eligible bookings.
- **Target Users:** Event attendees (desktop & mobile from `360px` upward) performing quick search, booking, and cancellation workflows.
- **How "Calm Functional Minimalism" Maps to This Product:**
  - **Content first & Visual restraint:** Neutral warm-stone canvas (`#FAFAF9`) with crisp white surfaces (`#FFFFFF`) and `1px` borders (`#E7E5E4`). No drop shadows, background gradients, or decorative hero banners.
  - **Contextual functionality:** Search/filter controls sit directly above the event list; each event row/card keeps metadata scannable and places the **Book** action inline next to seat availability and price; **Cancel** sits directly on eligible booking rows.
  - **Progressive disclosure:** Ticket quantity selection + total calculation and destructive cancel confirmation live inside focused accessible dialogs (`BookDialog`, `ConfirmCancelDialog`) rather than cluttering every list item with permanent form inputs.
  - **Purposeful feedback & error recovery:** Loading skeletons/indicators, clear empty states with reset actions, actionable error banners with retry, and form-level error alerts that preserve typed input values on failure.
  - **Information density:** Moderate density using `tabular-nums` for rupee prices, seat counts, and timestamps so users can compare events effortlessly.

### Documented Product Adaptations

1. **Non-color status communication:** Sold-out (`0 seats`), started events, `CONFIRMED`, and `CANCELLED` states always pair semantic surface/text tokens with explicit text badges/reasons (`Sold out`, `Event started`, `Confirmed`, `Cancelled`) so status never relies on color alone.
2. **Rupees & Local Time Formatting:** Backend stores `pricePaise`/`totalPricePaise` (integer paise) and UTC ISO timestamps. Frontend renders `₹` rupees (`en-IN` formatting) and local date/time, converting back to integer paise and UTC ISO strings strictly at the API boundary.
3. **Token Storage Trade-off:** Prompt 4 specifies storing the JWT in `localStorage`. Trade-off: persists across page reloads without backend cookie changes, at the cost of XSS exposure compared to `HttpOnly` cookies; mitigated by React's automatic JSX escaping, zero `dangerouslySetInnerHTML`, strict backend CORS, and clearing storage on `401` or logout.

## 2. Concrete Design Tokens

All tokens are defined in `frontend/src/index.css` via CSS custom properties and Tailwind v4 `@theme` mappings, and reused across all components.

### 2.1 Color System (WCAG 2.2 AA Contrast Verified)

| Semantic Token | Hex Value | Role | Contrast Notes |
| --- | --- | --- | --- |
| `surface-primary` | `#FAFAF9` | Page canvas | Warm neutral foundation |
| `surface-secondary` | `#F5F5F4` | Filter bar / subtle wells / table headers | Subtle grouping |
| `surface-elevated` | `#FFFFFF` | Cards, inputs, dialogs, app bar | Crisp content container |
| `text-primary` | `#1C1917` | Primary headings, event titles, values | ~16.8:1 on `#FFFFFF` |
| `text-secondary` | `#44403C` | Body copy, labels, metadata | ~9.8:1 on `#FFFFFF` |
| `text-muted` | `#57534E` | Helper text, secondary timestamps | ~7.3:1 on `#FFFFFF` (passes AA 4.5:1) |
| `border-subtle` | `#E7E5E4` | Card/section/input resting dividers | Restrained 1px structure |
| `border-strong` | `#A8A29E` | Input hover/active & strong dividers | Clear control boundaries |
| `accent-primary` | `#1D4ED8` | Primary buttons, active links | 6.7:1 with `#FFFFFF` text |
| `accent-hover` | `#1E40AF` | Primary button/link hover | 8.6:1 with `#FFFFFF` text |
| `focus-indicator` | `#1D4ED8` | 2px visible keyboard focus ring (`ring-offset-2`) | High-visibility focus |
| `status-success` | `#166534` / `#DCFCE7` | Confirmed booking / success feedback | 7.1:1 text on bg |
| `status-warning` | `#92400E` / `#FEF3C7` | Low seats / started event notice | 6.8:1 text on bg |
| `status-error` | `#991B1B` / `#FEE2E2` | Validation/API errors, destructive actions | 7.7:1 text on bg |
| `status-info` | `#1E40AF` / `#DBEAFE` | Neutral info/loading hints | 7.6:1 text on bg |

### 2.2 Typography Scale

- **Sans family:** `'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif`
- **Mono family (`code`):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
- **Roles:**
  - `display`: `1.5rem` (`24px`, `line-height: 2rem`, `font-weight: 600`, `letter-spacing: -0.02em`) — Page titles
  - `heading`: `1.125rem` (`18px`, `line-height: 1.625rem`, `font-weight: 600`) — Section/dialog/event titles
  - `body`: `0.9375rem` (`15px`, `line-height: 1.5rem`, `font-weight: 400`) — Form copy, descriptions
  - `label`: `0.875rem` (`14px`, `line-height: 1.25rem`, `font-weight: 500`) — Form labels, buttons, nav items
  - `metadata`: `0.8125rem` (`13px`, `line-height: 1.125rem`, `font-weight: 400`) — Dates, venue, codes, seat counts (`tabular-nums`)
  - `code`: `0.8125rem` (`13px`, `line-height: 1.125rem`) — Event codes (`CONF-2027`)

### 2.3 Spacing, Borders & Radii

- **Spacing scale:** 4px base unit (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`), max content width `64rem` (`1024px`), horizontal padding `16px` (`360px` mobile) to `24px` (`sm+`).
- **Border width:** `1px` solid (`border-subtle` / `border-strong`), zero heavy shadows.
- **Radii:**
  - `radius-sm`: `6px` (`0.375rem`) — Buttons, inputs, badges
  - `radius-md`: `8px` (`0.5rem`) — Cards, panels, alert banners
  - `radius-lg`: `12px` (`0.75rem`) — Dialogs

### 2.4 Component States

Every interactive control explicitly supports:
- `default`, `hover`, `focus` (`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-indicator`), `active`, `disabled` (`opacity-50 cursor-not-allowed`), `loading` (disabled + busy label/spinner indicator), `empty`, `success`, `warning`, and `error` (`aria-invalid="true"`, `aria-describedby` pointing to error text).

## 3. Routes & Information Architecture

| Route | Access | Page | Purpose |
| --- | --- | --- | --- |
| `/` | Redirect | — | Redirects to `/events` (or `/login` via `ProtectedRoute` when signed out) |
| `/login` | Public | `LoginPage` | Sign in with email & password |
| `/register` | Public | `RegisterPage` | Create attendee account and sign in |
| `/events` | Protected | `EventsPage` | Browse upcoming events, filter/search, book tickets |
| `/bookings` | Protected | `BookingsPage` | View caller's bookings and cancel eligible bookings |

## 4. Reusable Component Architecture

- `src/api/client.ts`: Typed HTTP client (`VITE_API_URL`), Bearer token header, `ApiError` normalization, `401` sign-out callback.
- `src/context/AuthContext.tsx`: Session state (`token`, `user`), `localStorage` persistence, `login`, `register`, `logout`, `handleUnauthorized`.
- `src/components/layout/AppShell.tsx`: Single-row responsive header (`360px` safe), primary navigation (`Events`, `My Bookings`), active link indicator (`aria-current="page"`), user identity + `Logout` button.
- `src/components/layout/ProtectedRoute.tsx`: Guards `/events` and `/bookings`, redirecting signed-out users to `/login`.
- `src/components/ui/`:
  - `Button`: `primary`, `secondary`, `danger`, `ghost` variants; loading & disabled states; min `40px` touch target (`44px` on mobile actions).
  - `Input`: Labelled input with required/error association (`htmlFor`, `aria-invalid`, `aria-describedby`).
  - `Dialog`: Accessible modal dialog (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`), traps Tab/Shift+Tab focus inside, closes on `Escape` (when not busy), restores focus to opener on close.
  - `LoadingState`, `EmptyState`, `ErrorBanner`, `StatusBadge`: Standardized feedback primitives.
- Feature components: `EventFilters`, `EventCard`, `BookDialog`, `BookingCard`, `ConfirmCancelDialog`.
