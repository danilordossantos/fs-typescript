# Patientor – Development Log

Running log of the work done with Claude Code, stage by stage (see `STAGES.md`), and of every problem found along the way (what broke, why, and how it was fixed).

Notes:
- The repository root (`fs-typescript`) is outside the ai-jail sandbox, so Claude Code does not commit. At the end of each stage it proposes a Conventional Commit message, and the developer reviews and commits by hand. The hashes and messages below are taken from `git log`.
- Claude Code never connects to the database. Migrations, seeding and anything that needs Neon are run by the developer outside the sandbox.

## Stages

### Stage 0 – Plan
Read the project and proposed the tables, routes and screens. No files changed.

Decisions taken here:
- Patients are shared. Any logged-in user can see and edit every patient, and patients have no `createdBy`.
- Entries record their author.
- Sign-up asks for username, email and password. Login uses email and password.

**Commit:** none for this stage. Two housekeeping commits made by the developer come before Stage 1:
```
e210de7 chore: ignore backend .env file
7acd8e6 chore: ignore backend dist folder
```

### Stage 1 – Database
- Added Drizzle (`drizzle-orm/neon-http` with `@neondatabase/serverless`) and `drizzle.config.ts`.
- Schema:
  - `users`: case-insensitive unique username and email, plus a CHECK for the username rules.
  - `patients` and `diagnoses`.
  - `entries`: a single table for the three entry types, with per-type CHECK constraints and a nullable `created_by`.
  - `entry_diagnoses`: the join table between entries and diagnoses.
- Added an idempotent seed script with the existing patients and diagnoses data.
- Generated the first migration (`0000_lean_havok.sql`).
- Added the `db:generate`, `db:migrate` and `db:seed` scripts and `.env.example`.

**Commit:**
```
6b9abe7 feat(backend): add Drizzle schema, Neon client, seed script and initial migration
```

### Stage 2 – CRUD
- Patient services and routes now use the database.
- Added patient CRUD and nested entry CRUD (`/api/patients/:id/entries`), plus `GET /api/diagnoses`.
- Entries are returned with their diagnosis codes and author (only `id` and `username`).
- Validation with Zod:
  - malformed ids return 400;
  - unknown diagnosis codes return 400;
  - missing resources return 404.
- Every error response is JSON (`{ error: string }`), produced by an app-level error handler.
- Fixed the seed data (duplicated entry id).
- `dev` and `start` load `.env` with `node --env-file`.
- Removed the `uuid` dependency.

**Commit:**
```
d2045f9 feat(backend): persist patients, entries and diagnoses with Drizzle
```

### Stage 3 – Authentication
- Sign-up (`POST /api/users`):
  - bcrypt-hashed passwords;
  - case-insensitive unique username and email;
  - reserved usernames are rejected.
- `GET /api/users/availability` returns `{ available, reason }`.
- `POST /api/login` returns a JWT that expires after 1 hour.
- `tokenExtractor` and `userExtractor` protect every patient, entry and diagnosis route. Entries record their author.
- Roles (`user` and `admin`) and a `disabled` flag, added by migration `0001_robust_riptide.sql`.
- Admin-only actions:
  - list, disable, enable and delete users;
  - delete patients and entries;
  - create and edit diagnoses.
- The `created_by` FK changed to `ON DELETE RESTRICT`.
- Added a `make-admin` script and `requests/users.rest`.

**Commit:**
```
1a42b67 feat(backend): add JWT authentication, roles and admin permissions
```

### Stage 4 – Frontend authentication and CRUD
- Login and sign-up pages built with Material UI. Sign-up shows whether the username is available.
- The logged-in user is stored in localStorage, and the JWT is sent in the `Authorization` header.
- Protected routes redirect to `/login`. Added a logout button.
- Create and edit for patients and entries. Delete is admin-only.
- Entries show "Created by".
- Added a reusable `ConfirmDialog`.

**Commits:**
```
182ea68 feat(frontend): add authentication and patient/entry CRUD
5e7ab0a fix(frontend): show "Username available" on sign-up when the username is free
```

### Stage 5 – Patient page fix
- An unknown or malformed patient id shows "Patient not found" with a link back to the list. Other errors show an error state.
- Added a shared axios client (`apiClient.ts`) whose interceptors are registered when the module loads. Any 401 from an authenticated request logs the user out and redirects to `/login` with a session message.
- Loading and error states, with "Try again", replace the empty lists that appeared when a request failed.

**Commit:** `dc7fb1b`, together with Stage 6 (see problem 34).

### Stage 6 – UI improvements
- Gender and entry-type icons from `@mui/icons-material`. Both icons have accessible labels.
- `AddEntryForm` now saves its own data. It receives `patientId`, `diagnoses`, `onSuccess`, `onCancel` and `initialEntry` as props, and `PatientPage` only fetches and displays data.
- Admin-only `/admin/users` page:
  - user list with disable/enable and delete actions, each with confirmation;
  - delete shows the 409 message when the user has entries;
  - a create-user dialog;
  - an "Admin" link in the header, visible only to admins.
- "The server is unavailable. Try again in a moment." replaces the raw "Network Error" text.
- Seeded entries show "Imported (sample data)".
- `GET /api/patients` returns `latestHealthCheckRating`, which the list now displays.

**Commit (Stages 5 and 6 together):**
```
dc7fb1b feat: handle sessions and errors, add admin users page and health ratings
```

### Stage 6.5 – Automated tests and CI
First reviewed the existing tests and workflows and listed what the database and authentication had broken (problem 35). The developer approved the plan before any change.

- **Testing routes** (Full Stack Open part 5 pattern), in `src/routes/testing.ts`:
  - `POST /api/testing/reset` empties every table (users included) with a single `TRUNCATE ... CASCADE` and reseeds patients, entries and diagnoses;
  - `POST /api/testing/make-admin` (`{ email, username? }`) promotes a user, so tests create an admin through the API.
  - The router is only registered when `NODE_ENV=test`, and it checks `NODE_ENV` again on every request (it answers 404 `unknown endpoint` otherwise).
  - The server prints a clear warning at startup when the testing routes are enabled.
- **Shared logic instead of copies:**
  - the seed logic moved to `src/db/seeder.ts` (`seedDatabase()`), used by `npm run db:seed` and by the reset;
  - the make-admin logic moved to `userService.promoteToAdmin`, used by the `make-admin` script and by the testing route.
- **Scripts:** `start:test` (forces `NODE_ENV=test`) and `db:migrate:test`. Both load `.env.test` with `--env-file-if-exists`, never `.env`. `.env.example` explains `.env.test`.
- **API tests** (`patientor-api-tests`), rewritten. Each test resets the database and creates a user and an admin through the API. They cover:
  - 401 without a token, with an invalid token and for a disabled account;
  - 403 for regular users on admin-only actions;
  - CRUD for patients and entries, including the entry author and the health rating in the list;
  - sign-up, username availability and reserved names;
  - the reset itself.
- **E2E tests** (`patientor-tests`), rewritten. They cover:
  - sign-up (availability, taken and reserved names), login, wrong password and logout;
  - the patient list and adding a patient;
  - the patient page and adding an entry ("Created by");
  - no delete buttons or admin link for regular users;
  - the admin users page;
  - an admin deleting a patient, cancelling first and then confirming.
- **Tests run one at a time** (`workers: 1`, `fullyParallel: false`), because every test resets the shared database.
- **Workflows:**
  - Node 24;
  - a step that fails early when the `PATIENTOR_DATABASE_URL` or `PATIENTOR_SECRET` secrets are missing;
  - migrations and a reset run against the test database (a dedicated Neon branch, never production);
  - the backend is started with `NODE_ENV=test`, and CI waits for it with `wait-on`;
  - the backend log is shown when a step fails;
  - both workflows share one concurrency group.

**Verification:** the developer ran every test locally against the test database: 39 API tests and 14 E2E tests passed.

**How to run the tests:** the step-by-step guide written during this stage (`REVIEW.md`) is kept out of the repository (excluded locally). The test commands are in the README's "Testing" section instead.

**Commit:** `e342874`.

### Stage 7 – README
- Rewrote `patientor/README.md` in English: problem statement, features and tech stack, getting started, testing (local and CI), screenshots, AI-assisted development, and a summary of the problems solved (linking back to this log).
- Created `docs/images/README.md`, listing the screenshots and the GIF the developer captures by hand.
- Corrected the README's "AI-assisted development" table (files and commits per stage) from the real `git log --stat`, since the sandbox cannot read `.git`.
- The sign-up username check now runs while typing, debounced (400 ms), as originally specified, instead of on blur (problem 43).

**Commit:** proposed at the end of the stage (see the developer's `git log`).

### Stage 8 – Deploy to Fly.io
First presented the plan (written to the local `REVIEW.md`). The developer approved it with changes: production migrations through drizzle-orm's programmatic migrator instead of moving drizzle-kit to dependencies, a `make-admin:prod` script, the backend compiled to JavaScript if feasible, the app name `patientor-danilordossantos`, `fly apps create` instead of `fly launch`, and a relative `/api` with a Vite proxy because the E2E workflow uses `vite preview`.

- **Single app (Full Stack Open part 3):** Express serves the API and the built frontend.
  - `FRONTEND_DIST` (set in the Dockerfile) points to the frontend build. It is resolved to an absolute path, and the server refuses to start if `index.html` is missing there.
  - `express.static`, plus an SPA fallback: every `GET` that is not under `/api` returns `index.html`, so `/patients/:id` and `/admin/users` work on reload. Unknown `/api` routes still return the JSON 404.
  - When `FRONTEND_DIST` is unset (development, tests), nothing changes.
- **Health check:** `GET /api/health` returns `{ status: 'ok' }` without querying the database.
- **Port:** `PORT` from the environment, default 3001.
- **Frontend:** `apiBaseUrl` is always the relative `/api`. `vite.config.ts` proxies `/api` to `http://localhost:3001` in both `server.proxy` (`npm run dev`) and `preview.proxy` (`vite preview`, used by the E2E workflow).
- **Backend compiled to JavaScript:** feasible with few changes, so it was done.
  - `tsconfig.build.json` extends the base config with `noEmit: false`, `rewriteRelativeImportExtensions` (rewrites `./x.ts` imports to `./x.js`), `rootDir: "."`, `outDir: "dist"`, and includes `src` and `data`.
  - The output lands in `dist/src/...` and `dist/data/...` (see problem 47).
  - The base `tsconfig.json` stays `noEmit`; development, lint, `start` and `start:test` are unchanged.
  - New scripts: `build`, `start:prod`, `db:migrate:prod` and `make-admin:prod`. The `:prod` scripts run the compiled JavaScript with plain `node` and read the environment (no `--env-file`).
- **Production migrations:** `src/db/migrate.ts` uses `drizzle-orm/neon-serverless/migrator` with a WebSocket `Pool`, so drizzle-kit stays a devDependency.
  - All pending migrations run in a single transaction (problem 45).
  - It uses the same journal table as drizzle-kit (`drizzle.__drizzle_migrations`, checked in drizzle-orm's source), so migrations already applied with `npm run db:migrate` are skipped.
- **`Dockerfile`** (root of `patientor/`, multi-stage, `node:24-slim`):
  - the frontend stage runs `npm ci` and `npm run build`;
  - the backend stage runs `npm ci`, `npm run build` (tsc typechecks and emits) and `npm prune --omit=dev`;
  - the runtime image keeps `node_modules`, `dist`, `drizzle/` and the frontend build in `/app/public`. It sets `NODE_ENV=production`, `PORT=3001` and `FRONTEND_DIST`, runs as the `node` user, and starts with `CMD ["node", "dist/src/index.js"]` (no npm wrapper, so SIGTERM reaches the server).
- **`.dockerignore`:** excludes `node_modules`, `dist`, every `.env*`, tests, `backend/requests`, docs, `*.md`, `gitlog.txt` and the deployment files themselves.
- **`fly.toml`:**
  - `app = 'patientor-danilordossantos'`, `primary_region = 'gru'`;
  - `[env]` with `NODE_ENV = 'production'` and `PORT = '3001'`;
  - `release_command = 'npm run db:migrate:prod'`;
  - `internal_port = 3001`, `force_https`, auto stop/start and `min_machines_running = 0`;
  - an HTTP check on `GET /api/health`;
  - a 256 MB shared VM.
- **Testing routes in production:** they are registered only when `NODE_ENV === 'test'` (Stage 6.5), and both the image and `fly.toml` set `production`. Verified with the compiled server: `POST /api/testing/reset` returns 404 `unknown endpoint`.
- **Secrets** (set by the developer): `DATABASE_URL` (production Neon database, never the test branch) and `SECRET`. Documented in the README's new "Deployment" section, with the exact commands, the cold-start note and `make-admin:prod` through `fly ssh console`.
- **`make-admin`:** the usage message now mentions `make-admin:prod`.

**Verification (no database, no Docker, no flyctl):**
- `tsc --noEmit` and lint passed in the backend. `npm run build` and lint passed in the frontend. The backend build (`npm run build`) emitted `dist/`.
- The compiled server was started with `NODE_ENV=production`, the frontend build in `FRONTEND_DIST`, and a fake `DATABASE_URL` on the `.invalid` domain, which never resolves. Only routes that do not query the database were called:
  - `/api/health` returned 200 JSON;
  - `/`, `/patients/123` and `/admin/users` returned `index.html`, and `/vite.svg` was served as a static file;
  - `/api/nope` and `/api` returned 404 JSON;
  - `POST /api/testing/reset` returned 404;
  - `/api/patients` returned 401 `token missing`.
- `vite preview` on port 4173, with the backend on 3001, forwarded `/api/health` and `/api/testing/reset` to the backend through `preview.proxy`, and served `/patients/123`.
- Failure paths: a missing `FRONTEND_DIST` stops the server; `db:migrate:prod` without `DATABASE_URL` fails with a clear message.
- The frontend bundle no longer contains `localhost:3001`.
- **Not verified here** (the workflows and test projects are outside the sandbox): the E2E workflow itself, the Docker build and the deploy. See "To check" below.

**To check (developer):**
- `.github/workflows/patientor-e2e-tests.yml`: it must start the backend on port 3001 and serve the frontend with `vite preview` from `patientor/frontend`, so `vite.config.ts` (and its proxy) is loaded. If a step sets a `VITE_*` API URL or relies on the frontend calling `localhost:3001` directly, that is no longer used.
- Local E2E: unchanged (`npm run dev` now proxies `/api`). Test helpers that call the backend directly at `http://localhost:3001/api/...` keep working.
- `git diff frontend/src/constants.ts` (problem 51).

**Commit:** proposed at the end of the stage.

### Stage 9 – README for recruiters and reviewers
The app is live at https://patientor-danilordossantos.fly.dev. `README.md` was rewritten so a reviewer understands the project in about 30 seconds, with the technical detail further down. Only facts already in the code, this log and the previous README were used.

- **Top:** name, one-line description, live demo link, CI badges for `patientor-api-tests.yml` and `patientor-e2e-tests.yml` (repository `danilordossantos/fs-typescript`), and `admin-flow.gif`.
- **New sections:**
  - "The problem and the solution" (clinic staff and administrators, in plain language);
  - "Key features", written from the user's point of view;
  - "Try it": public sign-up creates a regular user, admin features are in the screenshots, the cold start, and a request not to enter real personal data, since patients are shared by every logged-in user;
  - a short tech stack table (frontend, backend, database, auth, testing, deploy);
  - "Architecture": a Mermaid diagram (browser → Fly.io app with Express serving the SPA and `/api` → Neon PostgreSQL) and one paragraph;
  - "Author", with a LinkedIn placeholder for the developer to fill in.
- **Shortened:**
  - Getting started, Testing and Deployment are now short summaries in the README;
  - "AI-assisted development" is a short, honest paragraph that links to this log;
  - "Problems solved" lists 5 problems, one line each (24, 27, 5, 33, 45), linking to this log.
- **New `docs/DEVELOPMENT.md`:** the full Getting started, Testing (local and CI) and Deployment sections, moved unchanged from the previous README, plus the live URL, and the stage-by-stage table of files and commits ("Development history", with a Stage 9 row).
- **Screenshots:** four image files had an upper-case `.PNG` extension; the developer renamed them to lowercase `.png`, so the links match (problem 52).

**Verification:** a script checked that every relative link in `README.md`, `docs/DEVELOPMENT.md` and `docs/images/README.md` points to an existing file, with the exact case. The badges and the Mermaid diagram render only on GitHub, so they could not be checked here.

**Commit:** proposed at the end of the stage.

## Problem log

### Stage 1

1. **esbuild install script blocked.** During `npm install -D drizzle-kit`, npm blocked the `esbuild` postinstall script.
   - **Cause:** npm's policy of blocking install scripts.
   - **Fix:** none was needed. The binary ships with the package, and `drizzle-kit generate` worked.
2. **Loading `.env` without reading it.** The sandbox rules forbid reading `backend/.env`, but `drizzle-kit migrate` needs `DATABASE_URL`.
   - **Fix:** `drizzle.config.ts` does not load `.env`. The `db:migrate`, `db:seed`, `dev` and `start` scripts pass it with `node --env-file=.env`. `generate` does not need it.
3. **Testing the seed without a database.** The seed could not be run against Neon from the sandbox.
   - **Fix:** ran it without `DATABASE_URL`. Every import loaded up to the variable check, which stopped with the expected message. This confirmed that the `.ts` imports resolve in Node.
4. **drizzle-kit used Neon's websocket driver.** `drizzle-kit migrate` detected `@neondatabase/serverless` and used its websocket driver instead of `pg`.
   - **Fix:** none was needed. It worked with no extra configuration, and the app still uses `neon-http`.
5. **The seed silently skipped an entry (fixed in Stage 2).** Neon had 5 entries, not 6.
   - **Cause:** two different entries in the course data share the same id (`fcd59fa6-…`), so `onConflictDoNothing` dropped the second one. The seed log printed the array sizes instead of the rows actually inserted.
   - **Fix:** gave the duplicated entry a new UUID. The seed now reports inserted and already-present rows using `.returning()`.
   - **Also:** the "17 diagnoses" count from Stage 0 was a counting error (`grep "code"` matched extra lines). The correct number is 15.

### Stage 2

6. **Malformed ids would cause a 500.** Postgres rejects an invalid uuid with an error.
   - **Fix:** `router.param` validates the id with `z.guid()` and returns 400 `malformatted id`.
7. **`pkill -f` killed the shell during the smoke test.**
   - **Cause:** the shell's own command line also contained `src/index.ts`, so `pkill -f "src/index.ts"` matched it. The server started with `&` died together with the shell.
   - **Fix:** run the server as a background task and stop it by its task id.
8. **Errors were not consistent JSON.** `GET /api/patients/:id` with a valid but unknown id returned plain text `Not Found`. Zod errors came back as an array.
   - **Cause:** `res.sendStatus(404)` sends the status name as text. The Zod error format came from the previous version of the middleware.
   - **Fix:** routes throw `HttpError`, and `errorMiddleware` always responds with `{ error: string }`. The frontend reads the message with `getErrorMessage()`. This also fixed `PatientListPage`, which showed "Unrecognized axios error" for every validation error.
9. **Delete that looked broken.** An apparent delete bug was a test mistake: the REST Client variable pointed to a different patient. The cascade delete of entries was confirmed in Neon.

### Stage 3

10. **Scope change: reserved usernames.** `admin`, `administrator`, `root`, `system` and `support` are reserved, case-insensitively.
    - The availability route returns the reason (`reserved` or `taken`).
    - `POST /api/users` rejects reserved names with 400, even if the frontend is bypassed.
    - The list lives in a single constant, `RESERVED_USERNAMES`.
11. **Scope change: roles and admin permissions.**
    - Added the `role` and `disabled` columns (migration 0001) and the `make-admin` script.
    - `role` goes in the JWT and in the login response. A disabled account gets 401.
    - Admin-only routes return 403 to everyone else.
    - An admin cannot delete or disable their own account.
    - The `created_by` FK changed from `SET NULL` to `RESTRICT`, so the database itself prevents deleting a user who has entries (the API returns 409).
12. **Scope change planned for Stage 4.** An admin area to list, disable, enable and delete users, plus a create-user form. Admin-only buttons are hidden from other users, and deleting a patient asks for confirmation.
13. **Version check failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`.**
    - **Cause:** `require('bcryptjs/package.json')` is not exposed by bcryptjs 3's `exports`.
    - **Fix:** the installation was correct. The versions were checked by reading `package.json` directly from the package folder.
14. **Slow lint.** A combined `tsc` + lint command for both projects went past the 2-minute timeout.
    - **Cause:** type-checked ESLint rules are slow on WSL (about 14 s for the backend alone).
    - **Fix:** run lint in the background or with a longer timeout. The code is not affected.
15. **The dev server reported 11 TypeScript errors: `role` and `disabled` did not exist on the users table type.**
    - **Cause:** the backend dev server was running in watch mode and recompiled while the edits were still in progress. The routes and services that use `role` and `disabled` were saved before the schema change, so the intermediate state did not typecheck.
    - **Fix:** none was needed in the code. Once all the edits were saved, `tsc --noEmit` passed with no errors.
16. **The backend did not start without `SECRET`.**
    - **Cause:** `config.ts` throws `SECRET environment variable is not set` on purpose, so the server never signs tokens with an empty key.
    - **Fix:** the developer added `SECRET` to `.env`. `.env.example` already listed it.
17. **401 "token invalid" in the REST Client.**
    - **Cause:** a protected request was sent before its named login request (`# @name login` / `adminLogin`), so `{{login.response.body.token}}` had no value yet.
    - **Fix:** run the login request first. This was not a backend bug.
18. **Real credentials in `requests/users.rest`.** A real email and password were left in the request file during manual testing.
    - **Fix:** they were replaced with placeholders before committing, and a grep check was added to the commit routine.

### Stage 4

19. **Requests sent without a token.** `App` fetched patients and diagnoses on mount, before login, which would return 401.
    - **Fix:** the fetch moved to a `useEffect` that depends on `user` and only runs when someone is logged in.
20. **A reload redirected to login.**
    - **Cause:** reading the user from localStorage inside a `useEffect` left `user = null` on the first render, so the protected route redirected.
    - **Fix:** read the user in the initial `useState` value.
21. **The entry form showed stale values.**
    - **Cause:** `useState` only uses its initial value once, so switching from one entry to another kept the previous entry's values in the form.
    - **Fix:** `key={entry.id}` remounts the form. The form only resets after creating an entry; after an edit it simply closes.
22. **Requirement change for Stage 7.** Reviewers will not have admin access, so the README must show the admin features with screenshots and a GIF stored in `docs/images/`.
    - **What it revealed:** there was no admin users screen to capture. The `/admin/users` page was added to Stage 6.
    - **Also changed:** "added by" became "Created by" on entries, to match the captions. The file name `admin-flow.git` in the request was a typo and was recorded as `admin-flow.gif`.
23. **Sign-up never showed "Username available".** A free username (e.g. `danilor`) only showed the rules text.
    - **Cause:** the component only kept an error state (`usernameError`). When the check returned `available: true`, the error was cleared and the helper text went back to the rules.
    - **Fix:** added a `usernameAvailable` state, reset on every change, which shows "Username available" in the success color. A `useRef` with the latest value discards responses that arrive after the field has changed. This fix was committed separately.

### Stage 5

24. **The patient page stayed on "Loading..." forever for an unknown id.**
    - **Cause:** `getPatient` rejected with 404 and nothing handled the error, so `patient` stayed `undefined`.
    - **Fix:** a `try/catch` with separate found, not-found and error states. A 400 for a malformed id is also treated as "not found". Responses for an old id that arrive after navigating to another patient are ignored.
25. **An expired or invalid token left the app "logged in" but broken.**
    - **Cause:** requests failed with 401, but the user stayed in localStorage.
    - **Fix:** an axios response interceptor that only acts on requests carrying an `Authorization` header, so a wrong-password login is not turned into a logout. It logs the user out and redirects to `/login` with the reason.
26. **Lint warning when resetting state in `useEffect`.**
    - **Cause:** resetting state synchronously when the `id` changes breaks the `react-hooks/set-state-in-effect` rule (plugin v7).
    - **Fix:** store the id together with the result and derive "Loading..." from it.
27. **A tampered token on reload left an empty list and "Logged in as admin".** `GET /api/patients` and `GET /api/diagnoses` returned 401, but the app did not log out.
    - **Cause:** the interceptor was registered in a `useEffect` declared after the effect that sent the requests. axios builds the interceptor chain when a request starts, so requests from the first render went out without it. The list also started as `[]`, and errors only went to the console.
    - **Fix:** a shared `apiClient` registers its interceptors when the module loads and injects the token. If React is not subscribed yet, the logout message is kept until it is. The session is ended only once when several 401s arrive together. Screens now have explicit loading, error and loaded states with "Try again".
    - **Lesson:** the Stage 5 test registered the interceptor before sending the request, so it did not reproduce the reload. The new test uses the real order.

### Stage 6

28. **Raw "Network Error" when the backend was down.**
    - **Cause:** with no response there is no `{ error }` body, so `getErrorMessage` fell back to axios's `error.message`.
    - **Fix:** when there is no `response`, it returns "The server is unavailable. Try again in a moment.", and every screen uses it.
29. **The confirmation dialog went blank or changed its text while closing.**
    - **Cause:** the action target was cleared on close. During the exit animation the title was empty on the admin page, and it switched to "Delete entry?" when cancelling a patient delete. This would have shown up in `admin-flow.gif`.
    - **Fix:** separated "open" (`confirmOpen`) from the pending action, which is only replaced on the next open.
30. **`AddEntryForm` depended on `PatientPage` to save.**
    - **Cause:** the page made the API calls and handled the form's errors.
    - **Fix:** the form saves on its own and reports the result through `onSuccess`.
31. **Entries from the seed showed no author.**
    - **Cause:** `createdBy` is `null` on purpose for imported data, and the UI only rendered something when there was an author.
    - **Fix:** show "Imported (sample data)" in a muted style. Seeded entries are not assigned to any user.
32. **The Health Rating column showed the same value for every patient.**
    - **Cause:** `rating={1}` was hard-coded, and the list API sent no entries.
    - **Fix:** the backend returns `latestHealthCheckRating`, taken from the most recent HealthCheck by date (on a same-day tie, the worse rating). The frontend applies the same rule when entries change. The column is empty when there is no HealthCheck.
33. **The rating subquery compared the wrong column.**
    - **Cause:** in a single-table query, Drizzle drops the table name, so `"id"` inside the subquery resolved to `entries.id`, and the rating would always be `null`.
    - **Fix:** qualify the columns explicitly. This was caught by inspecting the generated SQL, before running it against the database.
34. **Stages 5 and 6 were committed together.** Stage 5 had not been committed separately, so both stages went into a single commit, together with the fixes made before it. This was not a code problem. The README (Stage 7) will mention it in the AI-assisted development section.

### Stage 6.5

35. **The tests and workflows from before the database and authentication no longer worked.** Found while reviewing them, before any change.
    - **What broke:**
      - In CI, `npm start` loads `.env`, which does not exist there, so the backend never started. There was no `DATABASE_URL` or `SECRET`, and no migration step.
      - Every patient and diagnosis route now returns 401 without a token. `POST /api/patients` returns 201, not 200. The 400 tests got 401, because authentication runs before validation.
      - Every E2E page redirects to `/login`.
      - Tests depended on data left over by earlier runs.
      - The API workflow waited for the server with `sleep 3`, which is too short now that `start` runs `tsc` first.
    - **Fix:** the testing reset, tests rewritten with login, and new workflow steps (see Stage 6.5 above).
36. **`NODE_ENV=test` would have turned the frontend into a development build.**
    - **Cause:** Vite keeps a `NODE_ENV` that is already set. With `NODE_ENV=test` at job level, `vite build` would have bundled React's development build.
    - **Fix:** `NODE_ENV`, `DATABASE_URL` and `SECRET` are set only on the backend steps that need them. This also gives the secrets to fewer steps.
37. **Both workflows would reset the same database at the same time.**
    - **Cause:** both run on the same push, against the same test database.
    - **Fix:** both workflows use the same `concurrency` group (`patientor-test-database`), so GitHub runs them one after the other.
    - **Side effect:** GitHub keeps only one pending run per group, so when pushes arrive quickly, an older queued run is replaced by the newer one.
38. **Loading `.env.test` locally without breaking CI.**
    - **Cause:** `--env-file` fails when the file is missing, and CI has no `.env.test`.
    - **Fix:** `--env-file-if-exists` (Node 22.9+, so the workflows pin Node 24). Variables already present in the environment are not overwritten by the file, so in CI the secrets are used.
    - **Also:** `start:test` sets `NODE_ENV=test` itself, so the testing routes do not depend on what `.env.test` contains.
39. **The reset also had to remove users.**
    - **Cause:** test users would pile up and make sign-up tests fail with 409. Because of `ON DELETE RESTRICT`, users cannot be removed while entries reference them.
    - **Fix:** a single `TRUNCATE ... CASCADE` over every table. A token issued before a reset returns 401 (`user not found`), and a test covers this.
40. **The make-admin logic would have been duplicated.** The test-only route needed the same rules as the script.
    - **Fix:** the logic moved to `userService.promoteToAdmin`, and the script now only parses arguments and prints the result.
41. **`npx tsc` installed an unrelated package.**
    - **Cause:** the test folders have no TypeScript installed, so `npx tsc` downloaded the npm package called `tsc`. It is not the compiler: it only printed a warning, and nothing was compiled.
    - **Fix:** the test files were typechecked with the backend's compiler (`../patientor/backend/node_modules/.bin/tsc`).
42. **Different Playwright versions.** `patientor-api-tests/package.json` asked for `^1.42.1`, while its lock file and the E2E project already used 1.64.1.
    - **Fix:** both now ask for `^1.64.1`.

### Stage 7

43. **The sign-up username check only ran on blur.** Found while writing the README: the feature list said "as you type", but the code checked when the field lost focus, which is not what was originally specified.
    - **Cause:** the check was wired to the field's `onBlur` (Stage 4). The E2E tests clicked the Email field to trigger it, so they passed either way.
    - **Fix:** a `useEffect` on the username starts a 400 ms timer. Each change clears the previous result, and the effect cleanup cancels the pending timer and aborts the in-flight request (`AbortController`; `checkAvailability` now accepts a `signal`), so a slow answer for an older value is never shown. This replaces the `useRef` with the latest value. State is only set inside the timer and request callbacks, so the `react-hooks/set-state-in-effect` rule is respected (see problem 26). The E2E tests no longer click another field, so they now prove the check runs while typing.
    - **Commit:** `61152ad fix(frontend): check username availability while typing (debounced)`.

### Stage 8

44. **drizzle-kit is not in the production image.** The `release_command` must run the migrations, but `npm prune --omit=dev` removes drizzle-kit, a devDependency.
    - **Decision (developer review):** keep drizzle-kit as a devDependency. `src/db/migrate.ts` uses drizzle-orm's programmatic `migrate()`, compiled with the rest of the backend and run by `npm run db:migrate:prod`.
45. **The `neon-http` migrator is not transactional.** Found by reading `drizzle-orm/neon-http/migrator.js` before using it.
    - **Cause:** it sends every SQL statement as a separate HTTP request with no transaction, and writes the journal rows only at the end. A migration failing halfway would leave the schema half-applied, and the next run would fail on the statements that had already run.
    - **Fix:** `migrate.ts` opens a WebSocket `Pool` (`drizzle-orm/neon-serverless`). Its migrator goes through the pg-core dialect, which wraps every pending migration and its journal row in one transaction. Node 22+ has a global `WebSocket`, so the `ws` package is not needed. The app itself still uses `neon-http`.
46. **A relative `/api` would have broken the E2E workflow.** The plan used `import.meta.env.DEV ? 'http://localhost:3001/api' : '/api'`, but the E2E workflow tests a production build served by `vite preview`, so the frontend would call `/api` on the preview server.
    - **Fix (developer review):** the frontend always uses `/api`, and `vite.config.ts` forwards `/api` to `http://localhost:3001` in both `server.proxy` and `preview.proxy` (Full Stack Open part 3). Checked locally with `vite preview`.
47. **Compiling the backend to JavaScript.**
    - **Cause:** the sources import `./x.ts` (`allowImportingTsExtensions`, `noEmit`), and `src/db/seeder.ts` imports `../../data/*.ts`, which is outside `src`. `rootDir: "src"` would reject those imports.
    - **Fix:** `tsconfig.build.json` with `rewriteRelativeImportExtensions` (TypeScript 5.7+), `rootDir: "."` and `include: ["src", "data"]`. The output is `dist/src/...` and `dist/data/...`, so the scripts run `dist/src/index.js`. The seeder is needed in the image because `index.ts` imports the testing router statically, even though it is never registered in production.
48. **The migrations folder path differs between `src` and `dist`.** A path built from `import.meta.dirname` would point to different places in the two layouts.
    - **Fix:** `./drizzle`, relative to the working directory, like `out` in `drizzle.config.ts`. npm scripts always run from the backend folder (`/app` in the image), including the `release_command`.
49. **`res.sendFile` needs an absolute path.** A relative `FRONTEND_DIST` (as in the local smoke test) would make every SPA fallback fail.
    - **Fix:** `config.ts` resolves it with `path.resolve`. The server also refuses to start if `index.html` is missing, instead of returning errors on every page.
50. **ESLint would lint `dist/`.** ESLint does not read `.gitignore`, and the compiled `.js` files now live in `backend/dist`.
    - **Fix:** `ignores: ['dist/']` in `eslint.config.mjs`.
51. **`frontend/src/constants.ts` overwritten by mistake.** While switching `apiBaseUrl` to `/api`, Claude Code rewrote the whole file after reading only its first line, and deleted `USERNAME_PATTERN`, `USERNAME_RULES` and `MIN_PASSWORD_LENGTH`.
    - **Detected by:** `npm run build` (tsc) in the frontend, before anything was committed.
    - **Fix:** restored from the backend rules (`UsernameSchema`, the password `min(8)`) and from the previous production bundle in `frontend/dist`. The developer should still check the file with `git diff` (the original comments may differ).
    - **Lesson:** read the whole file before replacing it.


### Stage 9

52. **Four screenshot links would have been broken on GitHub.** Found while checking the image links for the new README.
    - **Cause:** the files in `docs/images/` were `signup.PNG`, `patient-list.PNG`, `patient-page.PNG` and `admin-users.PNG` (upper-case extension), but the Stage 7 README linked to `.png`. GitHub serves files case-sensitively, so those images would not show.
    - **Fix:** the developer renamed the four files to lowercase `.png` with `git mv`, so the README links and the list in `docs/images/README.md` use `.png` for every screenshot. A script checks every relative link against the files on disk, with the exact case.
