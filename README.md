# Ops Queue

Request triage and assignment application built with Next.js (App Router), TypeScript, Tailwind CSS, Prisma 7 (SQLite via `@prisma/adapter-better-sqlite3`), Zod, and Vitest.

## Setup

Install dependencies:

```bash
npm install
```

Generate the Prisma client, apply migrations, and seed the SQLite database from `seed.json`:

```bash
npm run db:setup
```

By default the database file is created at `./dev.db`. Set `DATABASE_URL` (e.g. `file:./dev.db`) to override the location. Both `*.db` files and the generated Prisma client (`src/generated/prisma/`) are gitignored.

Re-running `npm run db:setup` (or `npx prisma db seed`) is safe: `prisma/seed.ts` uses `upsert` with `update: {}`, so existing rows and assignments are not duplicated or overwritten.

## Run

Development server (runs `npm run db:setup` first, then `next dev`):

```bash
npm run dev
```

Production build and start:

```bash
npm run build
npm run start
```

## Tests

```bash
npm test
```

Runs `vitest run` across:

- `src/lib/assign.test.ts` — assignment rules and `seed.json` scenario
- `src/lib/validation.test.ts` — Zod schema validation, `getNextRequestId`, and `POST /api/requests` `400` error handling
- `src/lib/run-assignment.test.ts` — transactional `runAssignment` persistence and rerun idempotency against a temporary SQLite database

## API Routes

### `GET /api/agents`

Returns all agents ordered by `id` ascending as a JSON array:

```json
[
  {
    "id": "A1",
    "name": "Anika",
    "skills": ["api", "ui"],
    "capacityPoints": 4
  }
]
```

### `GET /api/requests`

Returns all requests ordered by `priority` ascending, `createdAt` ascending, then `id` ascending as a JSON array:

```json
[
  {
    "id": "R101",
    "title": "Production API timeout",
    "priority": 1,
    "createdAt": "2026-11-10T09:00:00.000Z",
    "skill": "api",
    "effortPoints": 3,
    "assignedAgentId": null,
    "unassignedReason": null
  }
]
```

### `POST /api/requests`

Creates a new unassigned request. The server generates `createdAt` (ISO-8601 string) and `id` (`R<n>`, incrementing the largest existing numeric suffix matching `/^R(\d+)$/`, starting at `R1` if none exist; `R110` after the initial seed).

Request body:

| Field          | Validation                                 |
| -------------- | ------------------------------------------ |
| `title`        | String, trimmed, 3–120 characters          |
| `priority`     | `1`, `2`, or `3`                           |
| `skill`        | `"api"`, `"ui"`, `"data"`, or `"security"` |
| `effortPoints` | Integer from `1` to `5`                    |

Responses:

- `201 Created` — the created request object.
- `400 Bad Request` — `{ "error": "Invalid JSON body." }` for malformed JSON, or `{ "error": "Validation failed.", "fieldErrors": { ... } }` for invalid fields.

### `POST /api/assignments/run`

Executes `runAssignment(prisma)` inside a single Prisma transaction: loads agents and requests, calls `assign(agents, requests)` from `src/lib/assign.ts`, persists updates only for requests that were not previously assigned, and returns:

```json
{
  "assignedCount": 0,
  "unassignedIds": ["R105"],
  "unassigned": [{ "id": "R105", "reason": "no_matching_skill" }]
}
```

`assignedCount` counts only requests assigned during that run.

## Screenshots

### Desktop (after running assignment)

![Desktop queue after running assignment](screenshots/01-desktop-assigned.png)

### Mobile card layout

![Mobile card layout](screenshots/02-mobile-cards.png)

### Unassigned filter and validation

![Unassigned filter and form validation](screenshots/03-filter-and-validation.png)

## Design Notes

I used SQLite with Prisma 7 and two models: `Agent` (`id`, `name`, `skills` as a JSON string, `capacityPoints`) and `Request` (`id`, `title`, `priority`, `skill`, `effortPoints`, `createdAt`, nullable `assignedAgentId`, nullable `unassignedReason`).

The `assign` function is pure and does not touch the database. It starts from each agent's capacity minus already assigned requests, copies the requests, and sorts unassigned ones by priority, then `createdAt`, then numeric-aware ID. For each one, it filters agents with the skill (`no_matching_skill` if none), then those with enough capacity (`no_capacity` if none), and picks the agent with the most capacity left (lowest ID on a tie). `POST /api/assignments/run` runs this inside one transaction and only updates previously unassigned rows.

Assumptions: unassigned requests are retried on every run, and a smaller or different-skill request can still be assigned after a higher-priority one could not be. New requests show `Pending` until assignment runs, and IDs increment the largest `R<n>` suffix.

One improvement would be letting coordinators mark requests as completed to free agent capacity.

## Time spent

About 3 hours (setup and schema, API and validation, assignment rules and tests, queue UI, screenshots, and README).

## Incomplete items

None.

## Generative AI

No generative AI tools were used in the development of this project.
