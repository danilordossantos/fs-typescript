# Patientor

**A patient record system for medical clinics: patients, visit history and diagnoses, with user accounts and an admin area.**

**Live demo:** [patientor-danilordossantos.fly.dev](https://patientor-danilordossantos.fly.dev)

[![API tests](https://github.com/danilordossantos/fs-typescript/actions/workflows/patientor-api-tests.yml/badge.svg)](https://github.com/danilordossantos/fs-typescript/actions/workflows/patientor-api-tests.yml)
[![E2E tests](https://github.com/danilordossantos/fs-typescript/actions/workflows/patientor-e2e-tests.yml/badge.svg)](https://github.com/danilordossantos/fs-typescript/actions/workflows/patientor-e2e-tests.yml)

![Animation of an admin disabling a user and then deleting a patient after confirming](docs/images/admin-flow.gif)

*Admin flow: disabling a user, then deleting a patient with confirmation.*

Full stack TypeScript (React, Express, PostgreSQL), deployed on Fly.io, tested with Playwright in GitHub Actions. It started as the in-memory exercise app of Full Stack Open (Part 9) and was extended with a database, authentication, roles, full CRUD, an admin area, automated tests and a production deployment.

## Contents

1. [The problem and the solution](#the-problem-and-the-solution)
2. [Key features](#key-features)
3. [Try it](#try-it)
4. [Tech stack](#tech-stack)
5. [Architecture](#architecture)
6. [Screenshots](#screenshots)
7. [Getting started](#getting-started)
8. [Testing](#testing)
9. [Deployment](#deployment)
10. [AI-assisted development](#ai-assisted-development)
11. [Problems solved](#problems-solved)
12. [Author](#author)

## The problem and the solution

**The problem.** Clinic staff need one place for patient records and each patient's history of visits: routine health checks, hospital stays and occupational healthcare visits, each with its diagnoses (ICD-10 codes). The original exercise app lost every change when the server restarted, had no login, and let anyone change anything.

**The solution.** Patientor keeps the records in a database, only shows them to logged-in users, and separates two kinds of user:

- **Clinic staff** (regular users) sign up, browse patients, and add and edit patients and visit entries. Every entry records who created it.
- **Administrators** can do everything staff can, plus delete patients and entries and manage user accounts. Destructive actions are reserved for them.

## Key features

- **Sign up and log in.** The sign-up form tells you whether a username is available while you type. Sessions expire after one hour, and you are sent back to the login page with a message.
- **Patient list** with each patient's latest health check rating.
- **Patient page** with the full visit history: health checks, hospital stays and occupational healthcare visits, with diagnosis codes, type icons and the author of each entry.
- **Add and edit** patients and entries, with validation and clear error messages.
- **Friendly states:** "Patient not found" for unknown links, loading indicators, and "Try again" when the server cannot be reached.
- **Admin area** (`/admin/users`): create users, disable or re-enable accounts, and delete them (with confirmation). A user who has written entries cannot be deleted, and the page explains why.
- **Admin-only deletes** for patients and entries, always with a confirmation dialog. Regular users never see these buttons, and the API refuses the action (403).

## Try it

1. Open [patientor-danilordossantos.fly.dev](https://patientor-danilordossantos.fly.dev).
2. **Sign up** with any username, email and password (at least 8 characters), then log in.

Things to know:

- **Public sign-up always creates a regular user.** Admin accounts can only be created on the server, so the admin features are shown in the [screenshots](#screenshots) and in the GIF above.
- **The first request can be slow.** The app stops when idle, so the first request after a quiet period waits a few seconds for it to start (a cold start).
- **Patients are shared by every logged-in user.** Please do not enter real personal data.

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Material UI, React Router, axios |
| Backend | Node.js 24, Express 5, TypeScript, Zod |
| Database | PostgreSQL on [Neon](https://neon.tech), Drizzle ORM and migrations |
| Auth | JSON Web Tokens, bcrypt password hashing, `user` and `admin` roles |
| Testing | Playwright (API and E2E tests), GitHub Actions |
| Deploy | Docker (multi-stage), [Fly.io](https://fly.io) |

## Architecture

```mermaid
flowchart LR
    browser["Browser<br/>(React SPA)"]

    subgraph fly["Fly.io app (region gru)"]
        express["Express 5 on Node 24"]
        spa["Static SPA<br/>+ index.html fallback"]
        api["REST API<br/>/api/*"]
        express --> spa
        express --> api
    end

    neon[("Neon PostgreSQL")]

    browser -- "HTTPS: pages and /api" --> express
    api -- "Drizzle ORM (HTTP driver)" --> neon
```

The browser talks to a single Fly.io app. One Express server returns the built React app for every page (any non-`/api` path gets `index.html`, so links such as `/patients/:id` work on reload) and serves the REST API under `/api` on the same origin. The API validates every request body and id with Zod, checks the JWT and the user's role, and reads and writes PostgreSQL on Neon through Drizzle ORM. On each deploy, Fly runs the database migrations in a single transaction before the new version goes live. The automated tests run against a separate Neon test database, never production.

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

## Getting started

Requirements: Node.js 24 and a PostgreSQL database on Neon.

```bash
# Backend: copy .env.example to .env and set DATABASE_URL and SECRET
cd patientor/backend
cp .env.example .env
npm install
npm run db:migrate   # apply the migrations
npm run db:seed      # sample patients, entries and diagnoses (idempotent)
npm run dev          # http://localhost:3001

# Frontend (another terminal)
cd patientor/frontend
npm install
npm run dev          # http://localhost:5173 (proxies /api to the backend)
```

To make an account an admin, sign up and run `npm run make-admin -- <email>` in `backend/`. Every variable, script and option is described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#getting-started).

## Testing

Two Playwright suites live at the repository root:

- `patientor-api-tests`: **39 API tests** (authentication, 401/403 rules, CRUD for patients and entries, sign-up, username availability).
- `patientor-tests`: **14 E2E tests** in Chromium (sign-up, login and logout, patients and entries, the admin users page, deleting a patient as admin).

Each test resets a **dedicated test database** through a route that only exists when the backend runs with `NODE_ENV=test`. GitHub Actions runs both suites on every push and pull request (see the badges above). How to run them locally and how CI is set up: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#testing).

## Deployment

The app runs on Fly.io as a single Docker container. A multi-stage `Dockerfile` builds the frontend, compiles the backend to JavaScript, and ships only what production needs. `fly.toml` sets `NODE_ENV=production`, so the testing routes are never registered. It also runs the migrations as a `release_command` and checks `GET /api/health`. The only secrets are `DATABASE_URL` and `SECRET`, set with `fly secrets set`. The exact commands are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#deployment).

## AI-assisted development

I built this project with [Claude Code](https://claude.com/claude-code), following a staged plan. Claude Code wrote the code, inside an **ai-jail sandbox**. It could not read the `.env` files, connect to the database, push or commit. I ran the migrations and every database check myself.

At the end of each stage, Claude Code ran the typecheck and lint, summarized the changes and the problems found, and stopped. I reviewed and tested every stage by hand, and committed it myself before the next one started. The [`DEVLOG.md`](DEVLOG.md) records every stage and every problem found along the way, including mistakes the AI made and how they were caught. The stage-by-stage table of changes and commits is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#development-history).

## Problems solved

A few of the most interesting ones. Each has the full cause and fix in [`DEVLOG.md`](DEVLOG.md#problem-log).

- **The patient page stayed on "Loading..." forever for an unknown id.** The 404 was never handled; the page now has separate found, not-found and error states (problem 24).
- **A tampered token on reload left the app "logged in" but empty.** The 401 interceptor was registered in a React effect that ran after the first requests were sent; a shared axios client now registers it when the module loads (problem 27).
- **The seed silently skipped an entry.** Two entries in the course data shared the same id, so one was dropped; the seed now reports the rows it actually inserts (problem 5).
- **The health rating subquery compared the wrong column.** Drizzle drops the table name in single-table queries, so `id` pointed to the wrong table; this was caught by reading the generated SQL before running it (problem 33).
- **The default production migrator was not transactional.** A migration failing halfway would have left the schema half-applied; production now migrates over a WebSocket connection, in one transaction (problem 45).

## Author

**Danilo Ribeiro dos Santos**

- GitHub: [@danilordossantos](https://github.com/danilordossantos)
- LinkedIn: https://www.linkedin.com/in/danilordossantos/
