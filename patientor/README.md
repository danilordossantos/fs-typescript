# Patientor

Patientor is a small patient record system for a medical clinic. It started as the Full Stack Open (Part 9) exercise app, with data held in memory. This version stores data in PostgreSQL and adds authentication, roles, full CRUD, an admin area and automated tests.

## Contents

1. [Problem statement](#problem-statement)
2. [Features and tech stack](#features-and-tech-stack)
3. [Getting started](#getting-started)
4. [Testing](#testing)
5. [Deployment](#deployment)
6. [Screenshots](#screenshots)
7. [AI-assisted development](#ai-assisted-development)
8. [Problems solved during development](#problems-solved-during-development)

## Problem statement

Clinic staff need one place to keep patient records and each patient's history of visits: routine health checks, hospital stays and occupational healthcare visits, each with its diagnoses (ICD-10 codes). The original exercise lost every change when the server restarted, had no login and let anyone change anything.

Patientor is for:

- **Clinic staff** (regular users): sign up, log in, browse patients, add and edit patients and entries. Every entry records who created it.
- **Administrators**: everything staff can do, plus deleting patients and entries and managing user accounts (create, disable, enable, delete).

Patient data is stored in a database and is only visible to logged-in users. Destructive actions are reserved for administrators.

## Features and tech stack

### Features

- **Accounts**
  - Sign-up with username, email and password. Usernames and emails are unique (case-insensitive), and the form checks whether the username is available while you type (400 ms after the last keystroke).
  - Reserved usernames (`admin`, `root`, `system`, …) cannot be registered through sign-up.
  - Login with email and password returns a JWT that expires after 1 hour. An expired or invalid token logs the user out and sends them back to the login page with a message.
  - **Public sign-up always creates regular users.** Admins are created with the `make-admin` script (see [Getting started](#getting-started)). Reviewers will not have admin access, so the admin features are shown in the [screenshots](#screenshots).
- **Patients and entries**
  - Patient list with the latest health check rating of each patient.
  - Create and edit patients; create and edit entries of the three types (HealthCheck, Hospital, OccupationalHealthcare) with diagnosis codes.
  - Patient page with a gender icon, one icon per entry type, and "Created by" on each entry (seeded entries show "Imported (sample data)").
  - Unknown patient ids show "Patient not found" with a link back to the list. Every screen has loading and error states with "Try again".
- **Administration** (admin only)
  - `/admin/users`: list users with role, status and creation date; disable/enable and delete them (with confirmation); create users. A user who has entries cannot be deleted (the API answers 409 and the page shows the reason).
  - Delete patients and entries, with a confirmation dialog.
  - Regular users do not see the "Admin" link or any delete buttons, and the API answers 403 if they try.
- **API**
  - REST routes for patients, nested entries (`/api/patients/:id/entries`), diagnoses, users and login.
  - Zod validation on every request body and id, with consistent JSON errors (`{ "error": "..." }`) and correct status codes (400, 401, 403, 404, 409).

### Tech stack

| Layer | Technologies |
| --- | --- |
| Backend | Node.js, Express 5, TypeScript, Zod |
| Database | PostgreSQL on [Neon](https://neon.tech), Drizzle ORM (`drizzle-orm/neon-http`) and drizzle-kit migrations |
| Authentication | JSON Web Tokens (`jsonwebtoken`), password hashing with `bcryptjs` |
| Frontend | React 19, TypeScript, Vite, Material UI (with `@mui/icons-material`), React Router, axios |
| Testing | Playwright (API tests and E2E tests), GitHub Actions |
| Deployment | Docker (multi-stage, Node 24), [Fly.io](https://fly.io) |

## Getting started

Requirements: Node.js 24 (the test scripts use `node --env-file-if-exists`, available from Node 22.9) and a PostgreSQL database on Neon.

### 1. Environment variables

The backend reads its variables from `backend/.env`. Copy `backend/.env.example` and fill it in:

```bash
cd patientor/backend
cp .env.example .env
```

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `SECRET` | Secret used to sign JWTs (any long random string). The server refuses to start without it. |

`.env` and `.env.test` are git-ignored; only `.env.example` is committed.

### 2. Install, migrate and seed

```bash
cd patientor/backend
npm install
npm run db:migrate   # applies the migrations in backend/drizzle/
npm run db:seed      # inserts the sample patients, entries and diagnoses
```

The seed is idempotent: running it again does not duplicate rows. After changing `src/db/schema.ts`, generate a new migration with `npm run db:generate`.

### 3. Create an admin

Sign up through the app (or `POST /api/users`), then promote that account:

```bash
npm run make-admin -- <email> [--username <username>]
```

`--username` optionally renames the account; it is the only way to give a user a reserved name such as `admin`.

### 4. Run the backend and the frontend

```bash
# terminal 1
cd patientor/backend
npm run dev          # http://localhost:3001 (npm start for a single run)

# terminal 2
cd patientor/frontend
npm install
npm run dev          # http://localhost:5173
```

The frontend always calls the API at the relative `/api` (`frontend/src/constants.ts`). In development, Vite forwards `/api` to `http://localhost:3001` (`server.proxy` in `frontend/vite.config.ts`). `vite preview`, used by the E2E workflow, does the same (`preview.proxy`). In production, Express serves the frontend and the API from the same origin.

## Testing

There are two Playwright test projects at the repository root:

- `patientor-api-tests`: **39 API tests** (authentication, 401/403 rules, CRUD for patients and entries, sign-up, username availability, the reset route).
- `patientor-tests`: **14 E2E tests** in Chromium (sign-up, login and logout, patient list and page, entries, the admin users page, deleting a patient as admin).

Every test resets the database through `POST /api/testing/reset`. That route empties **every table, users included**, and reseeds the sample data. It only exists when the backend runs with `NODE_ENV=test`, and the server prints a warning at startup when it is enabled. **Never point the tests at the production database**: use a dedicated test database, such as a Neon branch.

### Running the tests locally

1. Create `patientor/backend/.env.test` with the test database (see `.env.example`):

   ```
   DATABASE_URL=<connection string of the test database, never production>
   SECRET=<any long random string>
   ```

   `npm run start:test` sets `NODE_ENV=test` itself, so `.env.test` does not need it.

2. Run the migrations on the test database and start the backend in test mode (leave it running):

   ```bash
   cd patientor/backend
   npm run db:migrate:test
   npm run start:test
   ```

   Expected: `*** WARNING: NODE_ENV=test. Testing routes are enabled at /api/testing. ***` and `Server running on port 3001`.

3. API tests (another terminal):

   ```bash
   cd patientor-api-tests
   npm install
   npm test
   ```

4. E2E tests: start the frontend (`cd patientor/frontend && npm run dev`) and, **after the API tests have finished**, run:

   ```bash
   cd patientor-tests
   npm install
   npx playwright install chromium   # first time only
   npm test
   ```

Run the two suites one after the other, never at the same time: both reset the same database. Inside each suite the tests also run one at a time (`workers: 1`). Useful scripts in both projects: `npm run test:headed` (watch the browser), `npm run test:ui` and `npm run report`.

### Continuous integration

Two GitHub Actions workflows run on every push and pull request to `main`/`master`:

- `.github/workflows/patientor-api-tests.yml`: installs and lints the backend, runs the migrations on the test database, starts the backend with `NODE_ENV=test`, waits for it with `wait-on`, resets the database and runs the API tests.
- `.github/workflows/patientor-e2e-tests.yml`: the same backend steps, plus a production build of the frontend served with `vite preview` (whose proxy forwards `/api` to the backend on port 3001), then the E2E tests.

They need two repository secrets that point to the **test** database: `PATIENTOR_DATABASE_URL` and `PATIENTOR_SECRET`. A first step fails with a clear message if either is missing. The secrets and `NODE_ENV=test` are only given to the backend steps, so the frontend build stays a production build. Both workflows share the `patientor-test-database` concurrency group, so they never reset the database at the same time. The backend log is printed when a step fails, and the Playwright report is uploaded as an artifact.

## Deployment

The app is deployed to [Fly.io](https://fly.io) as a **single app**, as in Full Stack Open part 3: one container runs Express, which serves both the API (`/api/...`) and the built frontend.

How it works:

- **`Dockerfile`** (multi-stage, Node 24):
  1. builds the frontend with Vite;
  2. compiles the backend to JavaScript with `tsc -p tsconfig.build.json` and removes the devDependencies;
  3. the runtime image keeps only `node_modules`, `dist/`, the SQL migrations and the frontend build. It runs `node dist/src/index.js` with plain Node, as the unprivileged `node` user.
- **`.dockerignore`** keeps `node_modules`, `dist`, every `.env*` file, tests and docs out of the build.
- **Production mode:** the image and `fly.toml` set `NODE_ENV=production`, so the testing routes (`/api/testing/...`) are never registered.
- **Frontend serving:** `FRONTEND_DIST` points Express to the frontend build. Any `GET` outside `/api` returns `index.html`, so `/patients/:id` and `/admin/users` work on reload. Unknown `/api` routes still return a JSON 404.
- **Migrations:** `fly.toml` runs `npm run db:migrate:prod` as the `release_command`, before each new version goes live. The script uses drizzle-orm's programmatic migrator (drizzle-kit stays a devDependency), applies every pending migration in a single transaction, and shares drizzle-kit's journal table, so migrations already applied with `npm run db:migrate` are skipped. If it fails, the deploy stops.
- **Health check:** `GET /api/health` answers `{ "status": "ok" }` without touching the database.
- **Region and machines:** `gru` (São Paulo), with `min_machines_running = 0`. Idle machines stop, so **the first request after a quiet period can take a few seconds (cold start)**. A sleeping Neon compute can add a little more.

### Secrets

Set with `fly secrets set`. They are never stored in `fly.toml` or in the image.

| Secret | Value |
| --- | --- |
| `DATABASE_URL` | Connection string of the **production** Neon database. Never the test branch: the tests empty their database. |
| `SECRET` | Long random string used to sign the JWTs, for example `openssl rand -hex 32`. Changing it logs everyone out. |

### Commands

Run from the `patientor/` folder, where `fly.toml` and the `Dockerfile` are:

```bash
cd patientor
fly auth login

# 1. Create the app (fly.toml and the Dockerfile already exist, so no `fly launch`)
fly apps create patientor-danilordossantos

# 2. Secrets (production database, never the test branch)
fly secrets set DATABASE_URL='<production Neon connection string>' SECRET="$(openssl rand -hex 32)"

# 3. Build, run the migrations (release_command) and start the app
fly deploy

# 4. Check it
fly status
fly logs
fly open
```

After the first deploy, sign up on the site, then promote that account to admin. The `:prod` scripts read the environment (Fly secrets), not a `.env` file:

```bash
fly ssh console -C "sh -c 'cd /app && npm run make-admin:prod -- you@example.com'"
```

Optional: load the sample patients and diagnoses into production (the seed is idempotent):

```bash
fly ssh console -C "sh -c 'cd /app && node dist/src/db/seed.js'"
```

## Screenshots

The images are stored in [`docs/images/`](docs/images/README.md). Reviewers do not have admin access, so the admin features are shown here.

![Login page with email and password fields](docs/images/login.png)
*Login with email and password.*

![Sign-up page showing "Username available" under the username field](docs/images/signup.png)
*Sign-up checks whether the username is available while you type.*

![Patient list with name, gender, occupation and health rating columns](docs/images/patient-list.png)
*Patient list with the latest health check rating of each patient.*

![Patient page with a gender icon, entry-type icons and "Created by" on each entry](docs/images/patient-page.png)
*Patient page: gender and entry-type icons, and the author of each entry.*

![Admin users page listing users with disable, enable and delete actions](docs/images/admin-users.png)
*Admin users page: role, status and creation date, with disable/enable and delete actions.*

![Animation of an admin disabling a user and then deleting a patient after confirming](docs/images/admin-flow.gif)
*Admin flow: disabling a user, then deleting a patient with confirmation.*

## AI-assisted development

This project was developed with [Claude Code](https://claude.com/claude-code), following a staged plan (`STAGES.md`). Claude Code wrote the code for every stage below. The developer reviewed and tested each stage by hand, then committed it.

How the work was done:

- Claude Code ran inside an **ai-jail sandbox**. It could not read `backend/.env`, connect to the database, push, or commit. Migrations, seeding and every database check were run by the developer outside the sandbox.
- At the end of each stage, Claude Code ran `tsc --noEmit` and lint in both projects, summarized the changes and the problems found, proposed a Conventional Commit message, and stopped for review.
- Every stage was reviewed and tested by a human before the next one started. The full running log is in [`DEVLOG.md`](DEVLOG.md).

Paths are relative to `patientor/`, except the test projects and workflows, which are at the repository root. Lock files are left out.

| Stage | What Claude Code implemented | Main files changed | Commit |
| --- | --- | --- | --- |
| 0 – Plan | Proposed tables, routes and screens | none | — |
| 1 – Database | Drizzle schema (users, patients, entries, diagnoses, join table), Neon client, idempotent seed, first migration | `backend/drizzle.config.ts`, `backend/drizzle/0000_lean_havok.sql` (+ `meta/`), `backend/src/db/` (`index.ts`, `schema.ts`, `seed.ts`), `backend/package.json`, `backend/.env.example`, `.ai-jail` | `6b9abe7` |
| 2 – CRUD | Patient and nested entry CRUD, diagnoses route, Zod validation, JSON error handler, seed fix | `backend/src/routes/` (`patients.ts`, `entries.ts`, `diagnoses.ts`), `backend/src/services/` (`patientService.ts`, `entryService.ts`, `diagnosisService.ts`), `backend/src/db/` (`entryMapper.ts`, `schema.ts`, `seed.ts`), `backend/src/middleware.ts`, `backend/src/errors.ts`, `backend/src/types.ts`, `backend/src/index.ts`, `backend/data/patients.ts`, `backend/requests/patients.rest`, `backend/package.json`; frontend error handling: `frontend/src/utils.ts`, `frontend/src/types.ts`, `frontend/src/components/` (`PatientListPage`, `PatientPage`) | `d2045f9` |
| 3 – Authentication | Sign-up, login, JWT middlewares, roles, disabled accounts, admin-only actions, `make-admin` script | `backend/src/routes/` (`users.ts`, `login.ts`, `diagnoses.ts`, `entries.ts`, `patients.ts`), `backend/src/services/` (`userService.ts`, `diagnosisService.ts`), `backend/src/middleware.ts`, `backend/src/config.ts`, `backend/src/constants.ts`, `backend/src/express.d.ts`, `backend/src/types.ts`, `backend/src/index.ts`, `backend/src/db/` (`schema.ts`, `pgError.ts`), `backend/src/scripts/makeAdmin.ts`, `backend/drizzle/0001_robust_riptide.sql` (+ `meta/`), `backend/requests/users.rest`, `backend/package.json`, `backend/.env.example` | `1a42b67` |
| 4 – Frontend | Login and sign-up pages, token storage, protected routes, logout, patient and entry forms, `ConfirmDialog` | `frontend/src/App.tsx`, `frontend/src/types.ts`, `frontend/src/components/` (`LoginPage`, `SignUpPage`, `PatientPage`, `AddPatientModal`, `AddEntryForm.tsx`, `EntryDetails.tsx`, `ConfirmDialog.tsx`), `frontend/src/services/` (`login.ts`, `users.ts`, `userStorage.ts`, `token.ts`, `patients.ts`, `diagnoses.ts`) | `182ea68` |
| 4 – Fix | "Username available" on sign-up | `frontend/src/components/SignUpPage/index.tsx` | `5e7ab0a` |
| 5 and 6 – Patient page fix and UI improvements | "Patient not found" state, shared axios client that logs out on 401, loading and error states; gender and entry-type icons, standalone `AddEntryForm`, admin users page, health ratings in the list | `frontend/src/App.tsx`, `frontend/src/components/` (`PatientPage`, `PatientListPage`, `AddEntryForm.tsx`, `EntryDetails.tsx`, `AdminUsersPage/` (`index.tsx`, `CreateUserDialog.tsx`), `ConfirmDialog.tsx`, `LoginPage`, `SignUpPage`), `frontend/src/services/` (`apiClient.ts` added, `token.ts` removed, `patients.ts`, `diagnoses.ts`, `login.ts`, `users.ts`), `frontend/src/utils.ts`, `frontend/src/types.ts`, `frontend/src/constants.ts`; backend: `src/routes/patients.ts`, `src/services/patientService.ts`, `src/types.ts` | `dc7fb1b` |
| Development log | Running log of stages and problems | `DEVLOG.md` | `e85848b` |
| 6.5 – Tests and CI | Test-only reset and make-admin routes, shared seeder and `promoteToAdmin`, rewritten API and E2E tests, updated workflows | `backend/src/routes/testing.ts`, `backend/src/services/` (`testingService.ts`, `userService.ts`), `backend/src/db/` (`seeder.ts`, `seed.ts`), `backend/src/scripts/makeAdmin.ts`, `backend/src/config.ts`, `backend/src/index.ts`, `backend/package.json`, `backend/.env.example`, `DEVLOG.md`; `patientor-api-tests/` (`tests/api.test.ts`, `tests/helpers.ts`, `playwright.config.ts`, `package.json`), `patientor-tests/` (`tests/e2e.test.ts`, `tests/helpers.ts`, `playwright.config.ts`), `.github/workflows/` (`patientor-api-tests.yml`, `patientor-e2e-tests.yml`) | `e342874` |
| 7 – Fix | Sign-up username check runs while typing (debounced, 400 ms) instead of on blur; the previous request is aborted | `frontend/src/components/SignUpPage/index.tsx`, `frontend/src/services/users.ts`; `patientor-tests/tests/e2e.test.ts` | `61152ad` |
| 7 – README | This README and `docs/images/README.md` | `README.md`, `docs/images/README.md`, `DEVLOG.md` | — |
| 8 – Deploy | Fly.io single app: Express serves the built frontend with SPA fallback, `/api/health`, backend compiled to JavaScript, transactional production migrations, `make-admin:prod`, relative `/api` with a Vite proxy | `Dockerfile`, `.dockerignore`, `fly.toml`, `backend/src/index.ts`, `backend/src/config.ts`, `backend/src/db/migrate.ts`, `backend/src/scripts/makeAdmin.ts`, `backend/tsconfig.build.json`, `backend/eslint.config.mjs`, `backend/package.json`, `frontend/src/constants.ts`, `frontend/vite.config.ts`, `README.md`, `DEVLOG.md` | — |

Other commits: `e210de7` and `7acd8e6` (ignore the backend `.env` file and `dist` folder, before Stage 1) and `c8b8a12` (ignore backend `.env.*` files except `.env.example`).

**Note:** Stages 5 and 6 share one commit (`dc7fb1b`). Stage 5 was not committed on its own before Stage 6 started, so both went in together.

## Problems solved during development

A summary of the most relevant problems. [`DEVLOG.md`](DEVLOG.md) has the full list (51 items) with every detail.

| Problem | Cause | Fix |
| --- | --- | --- |
| The patient page stayed on "Loading..." forever for an unknown id | The 404 from `getPatient` was never handled, so `patient` stayed `undefined` | `try/catch` with found, not-found and error states; a malformed id (400) also shows "Patient not found", with a link back to the list |
| An expired or tampered token left the app "logged in" but showing empty lists | The 401 interceptor was registered in a `useEffect` that ran after the first requests had been sent | A shared `apiClient` registers its interceptors when the module loads; any 401 on an authenticated request logs out once and redirects to login with a message |
| The seed silently skipped one entry | Two entries in the course data share the same id, so `onConflictDoNothing` dropped one | Gave the duplicate a new UUID; the seed now reports the rows actually inserted |
| Malformed ids caused a 500 | Postgres rejects an invalid uuid | Ids are validated with Zod in `router.param`, returning 400 `malformatted id` |
| Errors were not consistent (plain text `Not Found`, Zod arrays) | `res.sendStatus(404)` and an older error middleware | Routes throw `HttpError`, and one error handler always returns `{ error: string }` |
| Deleting a user who has entries | Entries keep their author | The foreign key uses `ON DELETE RESTRICT`; the API answers 409 and the admin page shows the reason |
| A reload sent logged-in users to the login page | The user was read from localStorage in a `useEffect`, so the first render had no user | Read it in the initial `useState` value |
| Sign-up never showed "Username available" | The form only tracked an error state | Added an availability state and ignored responses for an older value |
| The username was only checked when leaving the field, not while typing as specified | The check was wired to `onBlur` | A debounced check (400 ms) in a `useEffect`; each keystroke cancels the pending timer and aborts the previous request |
| The confirmation dialog went blank or changed its text while closing | The pending action was cleared during the exit animation | Separated "open" from the pending action |
| The Health Rating column showed the same value for every patient | A hard-coded `rating={1}` | The API returns `latestHealthCheckRating`, computed with a subquery whose columns had to be qualified by hand (Drizzle dropped the table name) |
| The old tests and workflows no longer worked after adding the database and auth | Routes now require a token, CI had no `.env` or migrations, and tests depended on leftover data | A test-only reset route, tests rewritten with login, and workflows that migrate, reset and wait for the backend |
| Two workflows would reset the same test database at the same time | Both run on the same push | A shared `concurrency` group runs them one after the other |
| `NODE_ENV=test` would have made the frontend a development build | Vite keeps an existing `NODE_ENV` | `NODE_ENV` and the secrets are only set on the backend steps |
