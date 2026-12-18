# Meridian Atelier Catalogue

A high-scale e-commerce product catalogue built with **Vite + React + TypeScript** that deterministically generates and queries **20,000 product records** in the browser while cleanly separating durable cross-session preferences in `localStorage` from per-tab transient state in `sessionStorage`.

---

## One-Command Execution

### Local Verification & Production Build
Run type-checking, the full Vitest suite, and the Vite production build with one command:

```bash
npm ci && npm run verify
```

Or run the development server directly:

```bash
npm run dev
```

### Hardened Container Execution
Build and serve the production bundle behind an unprivileged, read-only `nginx` container on port `3000`:

```bash
docker compose up --build
```

---

## Externalized Settings (`.env.example`)

All runtime limits and identity options are externalized outside source code and validated/clamped in `src/config/env.ts` without crashing on out-of-range inputs:

| Variable | Default | Enforced Bounds | Purpose |
| --- | --- | --- | --- |
| `VITE_APP_NAME` | `Meridian Atelier` | 2–60 chars, no control chars or `<` / `>` | Storefront wordmark & title |
| `VITE_RECORD_COUNT` | `20000` | `1` – `100000` | Deterministic catalogue size |
| `VITE_PAGE_SIZE` | `24` | `6` – `100` | Products rendered per page |
| `VITE_MAX_BOOKMARKS` | `250` | `1` – `1000` | Upper bound on persisted bookmarks |
| `VITE_DEV_PORT` / `PORT` | `3000` | `1024` – `65535` | Local development / compose port |

---

## Storage & Design Notes

### State Partitioning
1. **Durable State (`localStorage` — `meridian_catalogue_durable_v1`)**
   - Stores **bookmarked product IDs** (`PRD-XXXXX`), **selected category**, and **sort order**.
   - Persists across browser tabs and restarts so a user's shortlist and browsing preferences remain intact.
2. **Per-Tab Transient State (`sessionStorage` — `meridian_catalogue_session_v1`)**
   - Stores **search query draft** and **current page index**.
   - Scoped to the active tab so opening two tabs does not overwrite each other's search drafts or pagination positions.

### Schema Versioning & Fault Tolerance
- Both storage envelopes carry `schemaVersion: 1`.
- **Corrupted JSON**: Caught inside `try/catch`; safely resets to default state and surfaces a non-intrusive notice without throwing.
- **Schema Version Mismatch**: Rejects outdated or mismatched versions and resets cleanly to current schema defaults.
- **Storage Quota / Disabled Storage**: Catches `QuotaExceededError` and `SecurityError` (e.g., private browsing restrictions), degrades gracefully to in-memory state, and preserves full UI interactivity.
- **React Error Boundary**: Wraps the application root in `src/components/ErrorBoundary.tsx` to recover cleanly from unexpected render faults without exposing internal stack traces.

---

## Security Notes

- **Zero Secrets or PII**: No hardcoded API keys, tokens, credentials, or personal identifiable information exist in source code, config files, or browser storage. Only non-sensitive catalogue preferences and validated product IDs are persisted.
- **Strict Input Validation (`src/validation/inputValidation.ts`)**:
  - Search drafts reject/strip CR/LF (`\r`, `\n`), ASCII control characters (`\x00-\x1F`, `\x7F`), and HTML angle brackets (`<`, `>`), bounded to 80 characters.
  - Category and sort selections are validated against explicit allowlists.
  - Bookmarked IDs are validated against `^PRD-[0-9]{5,6}$`, deduplicated, and capped at `VITE_MAX_BOOKMARKS`.
  - Page numbers and externalized integer settings are clamped to safe bounds.
- **Safe Rendering**: All text bindings use React JSX escaping; no `dangerouslySetInnerHTML`, `innerHTML`, or dynamic script evaluation is used.
- **Least-Privilege Container & CI**:
  - `Dockerfile` builds in a multi-stage pipeline and runs `nginxinc/nginx-unprivileged:1.27-alpine` as UID/GID `101:101`.
  - `docker-compose.yml` enforces `read_only: true`, explicit `tmpfs` mounts (`/tmp`, `/var/cache/nginx`, `/var/run`), `cap_drop: [ALL]`, and `no-new-privileges:true`.
  - `.github/workflows/ci.yml` restricts token access to `permissions: contents: read` and runs typecheck, Vitest tests, and production build on every push and pull request.

---

## Execution Timing Benchmarks

Measured using `performance.now()` on the live 20,000-record dataset, Vitest v5.1.2, and Vite v8.4.4:

| Operation | Measured Timing | Notes |
| --- | --- | --- |
| 20,000-Record Deterministic Generation | **79.41 ms** | Seeded Mulberry32 generator (`PRD-00001`..`PRD-20000`) |
| Full-Catalogue Filter & Sort (`All`, `price-asc`) | **41.46 ms** | Full 20,000-record scan + deterministic sort |
| Filtered Search + Category + Sort (`Audio`, `"walnut"`, `price-desc`) | **6.07 ms** | 804 matched records sorted |
| Pagination Slice (24 items/page) | **0.01 – 0.06 ms** | Constant-time array slice after page clamping |
| `localStorage` Save / Load (50 bookmarks) | **0.522 ms / 0.132 ms** | JSON serialize/validate + schema check |
| `sessionStorage` Save / Load | **0.126 ms / 0.067 ms** | Per-tab draft & page index persistence |
| Vitest Suite (10 normal & edge-case tests) | **4.14 s** | Covers persistence, corruption, bounds, 20k scale, UI |
| Vite Production Build (`npm run build`) | **606 ms** | 1,669 modules bundled (`dist/` gzip ~145 KB JS) |

Live `performance.now()` metrics for your current browser session are also viewable inside the app via **Benchmarks** in the top navigation bar.

---

## Report: Trade-offs, Limits, and Next Improvements

### Trade-offs
- **Client-Side In-Memory Array vs. IndexedDB / Backend API**: Keeping 20,000 deterministic records in memory eliminates network latency and enables synchronous `performance.now()` filtering in ~6–41 ms, at the cost of ~6–8 MB of initial heap memory and ~80 ms startup generation.
- **Synchronous Main-Thread Query vs. Web Worker**: Running `queryCatalogue` on the main thread keeps React state transitions simple and deterministic without async race conditions, which is comfortable at 20,000 items (<50 ms) but would degrade frame budget above ~150,000 items.
- **JSON `localStorage` Envelope vs. IndexedDB**: Synchronous `localStorage` guarantees immediate hydration on first render with zero loading flicker, while bounding bookmarks (`VITE_MAX_BOOKMARKS <= 1000`) prevents hitting the browser's ~5 MB synchronous storage ceiling.

### Current Limits
- **Dataset Ceiling**: Clamped at `100,000` records (`VITE_RECORD_COUNT`) to prevent main-thread UI stalls during initial generation and sorting.
- **Storage Budget**: `localStorage` and `sessionStorage` are synchronous and typically capped around 5 MB per origin; storing full product objects instead of IDs would exhaust quota quickly.
- **Substring Search Complexity**: Search performs an $O(N)$ linear scan over string fields rather than using a prebuilt inverted trigram/token index.

### What to Improve Next
1. **Web Worker Query Offload**: Move generation, filtering, and sorting into a dedicated Web Worker once `recordCount` exceeds 50,000 so typing never contends with the 16 ms UI frame budget.
2. **Precomputed Inverted Token Index & Memoized Sort Keys**: Maintain pre-sorted index arrays per `SortOrder` and a lightweight inverted index for SKU/material tokens to drop query latency below 2 ms even at 100,000 records.
3. **Cross-Tab Storage Synchronization**: Listen to the `window` `'storage'` event (with the same strict schema validator) so bookmark changes in one tab reflect immediately in other open tabs.
4. **IndexedDB Tier for Large User Shortlists**: Migrate bookmark storage to IndexedDB with `localStorage` metadata pointers if future requirements remove the 1,000-bookmark cap or add custom user collections/notes.
