# Full Stack Open: TypeScript

![Patientor E2E Tests](https://github.com/danilordossantos/fs-typescript/actions/workflows/patientor-e2e-tests.yml/badge.svg)
![Patientor API Tests](https://github.com/danilordossantos/fs-typescript/actions/workflows/patientor-api-tests.yml/badge.svg)
![Health app E2E Tests](https://github.com/danilordossantos/fs-typescript/actions/workflows/healthapp-e2e-tests.yml/badge.svg)

My solutions to the [Full Stack Open: TypeScript](https://courses.mooc.fi/org/uh-cs/courses/full-stack-open-typescript) course from the University of Helsinki. I completed all 35 exercises between September and November 2026 ([certificate](https://courses.mooc.fi/certificates/validate/8zccbek5je436zz)).

The repository has four apps. They start with small typed scripts and end with **Patientor**, a full-stack app for patient records written in strict TypeScript from the backend to the frontend.

## Projects

| Folder | What it is | Stack |
| --- | --- | --- |
| [`healthapp`](./healthapp) | BMI and exercise calculators, usable from the command line and through an Express API (`GET /bmi`, `POST /exercises`) | Node.js, Express |
| [`course`](./course) | Course info app that renders each course part according to its kind | React, Vite |
| [`flightdiaries`](./flightdiaries) | Flight diary app with a typed API and a form that shows backend validation errors | Express, Zod, React, Axios |
| [`patientor`](./patientor) | Patient records app: patients, diagnoses and three kinds of medical entries | Express, Zod, React, React Router, Material UI |
| [`healthapp-tests`](./healthapp-tests) · [`patientor-api-tests`](./patientor-api-tests) · [`patientor-tests`](./patientor-tests) | Playwright test suites run by GitHub Actions | Playwright |

### What problem each project solves

**Patientor: keeping a patient's medical history in one place.**
In a small clinic, a patient's information is often spread across paper forms, spreadsheets and notes from different visits, so it is hard to see the full history before an appointment. Patientor gives staff one place to register patients and record every visit: routine health checks with a risk rating, occupational healthcare visits with the employer and any sick leave, and hospital stays with discharge date and criteria. Each visit links to standard diagnosis codes (ICD-10) shown with their names. Sensitive data such as the social security number stays on the server and never reaches the patient list.

**Health app: turning raw numbers into useful feedback.**
Height and weight alone do not say much, and neither does a list of daily exercise hours. The health app calculates the BMI and classifies the result, and compares a period of training against a daily target, returning the average, a rating and a short description. It runs from the command line or as an HTTP API, so other apps can use the same calculations.

**Flight Diaries: logging flights in a consistent format.**
Notes about flights written as free text are hard to compare later. The app records each flight with a date, the weather and the visibility, chosen from fixed options so every entry follows the same format, plus an optional comment. Invalid input is rejected by the backend and the reason is shown in the form, so bad data never gets saved.

**Course info: showing different kinds of course parts correctly.**
A course is made of parts that do not all have the same information: some have a description, some a group project count, some background material. The app renders each kind with the fields it actually has. The compiler checks that every kind is handled, so a new kind cannot be forgotten in the interface.

### Patientor

The main project of the course. With it you can:

- list patients, without exposing the `ssn` field (`NonSensitivePatient`)
- add patients in a modal form, validated on the server with Zod
- open a patient page (`/patients/:id`) showing their details and medical history
- see every entry with its diagnosis names and an icon for its type
- add `HealthCheck`, `OccupationalHealthcare` and `Hospital` entries in one form that changes with the type and uses date inputs, a typed rating select and diagnosis codes picked from the known list

**API**

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/ping` | Health check |
| `GET` | `/api/diagnoses` | All diagnoses |
| `GET` | `/api/patients` | All patients, without `ssn` or entries |
| `GET` | `/api/patients/:id` | One full patient, or `404` |
| `POST` | `/api/patients` | Create a patient (validated with Zod) |
| `POST` | `/api/patients/:id/entries` | Add an entry to a patient |

## Technologies

- **Language:** TypeScript 6 in `strict` mode
- **Backend:** Node.js with native type stripping (`--experimental-transform-types`), Express, CORS, Zod, uuid
- **Frontend:** React, Vite, React Router, Material UI, Axios
- **Code quality:** ESLint with `typescript-eslint` (`recommendedTypeChecked`) and `@stylistic/eslint-plugin`
- **Testing:** Playwright for API and end-to-end tests
- **CI:** GitHub Actions

## TypeScript concepts practiced

- Strict compiler settings, letting type inference do the work instead of writing `any`
- Deriving types from a single source: `Omit` for `NonSensitivePatient`, `z.infer` for `NewPatient`, and a distributive `UnionOmit` helper for `EntryWithoutId`
- Discriminated unions (`CoursePart`, `Entry`) with narrowing on the `type`/`kind` field
- Exhaustive checks with `assertNever`, so adding a new entry type without handling it fails at compile time
- Validating `unknown` input at the API edge with Zod schemas and turning the errors into `400` responses through middleware
- Typed React props, state and events, including typed form controls

## Problems found and how they were solved

**ESLint could not run on TypeScript 7.**
`typescript-eslint` depends on a programmatic TypeScript API that TypeScript 7 no longer ships, so the type-aware lint rules failed. I downgraded to TypeScript 6, the version the course targets, which got `recommendedTypeChecked` working again.

**Importing a calculator also ran its command-line code.**
`bmiCalculator.ts` and `exerciseCalculator.ts` read `process.argv` at the top level. When the Express server imported them, that parsing ran as well. The command-line code now runs only when the file is executed directly, so the server can import the functions without side effects.

**The API response did not match what the tests expected.**
The rating `1` description returned by `POST /exercises` was different from the one in the test suite. I changed it to `"bad"` so the response matches the contract.

**The CI failed on the new Ubuntu runner.**
The pinned Playwright version could not install its browser dependencies on Ubuntu 26.04 (`ubuntu-latest`). Upgrading Playwright in `healthapp-tests`, and later in `patientor-tests`, fixed the pipeline.

**Hand-written validation kept growing.**
The first version of `POST /api/patients` checked every field with custom type guards (`isString`, `isDate`, ...). I replaced these with a single Zod schema. It validates the request, infers the `NewPatient` type and reports every invalid field at once.

**Sensitive data reached the client.**
The patient list must not include social security numbers. The service maps patients to `NonSensitivePatient` (no `ssn`, no `entries`) before responding, and an API test checks that the field is never returned.

**Security warnings in dependencies.**
`npm audit` reported vulnerabilities in the Patientor frontend and the Flight Diaries backend. I resolved them with `npm audit fix` in separate commits.

## Tests

Each suite runs in its own GitHub Actions workflow on every push and every pull request to `master`. The suites come from the course template; my work was enabling the workflows and keeping the apps passing.

| Suite | Type | Tests | What it covers |
| --- | --- | --- | --- |
| `healthapp-tests` | API | 11 | `GET /hello`, BMI results, exercise statistics, and `400` errors for missing or non-numeric input |
| `patientor-api-tests` | API | 8 | Ping, diagnoses shape, patients without `ssn`, creating patients, `400` for missing fields or an invalid gender |
| `patientor-tests` | E2E (browser) | 6 | Patient list, adding a patient through the modal, the patient detail page, existing entries and adding a `HealthCheck` entry |

The backend workflows also run `npm run lint` before the tests.

## Running locally

Requirements: Node.js 24 and npm.

```bash
git clone https://github.com/danilordossantos/fs-typescript.git
cd fs-typescript

# Patientor backend (http://localhost:3001)
cd patientor/backend
npm install
npm run dev

# Patientor frontend (http://localhost:5173), in another terminal
cd patientor/frontend
npm install
npm run dev
```

To run the end-to-end tests while both servers are running:

```bash
cd patientor-tests
npm install
npx playwright install chromium
npm test
```

The other apps follow the same pattern: `npm install`, then `npm run dev`. `healthapp` and the Flight Diaries backend both use port 3000, so run one at a time.

## Development workflow

- One branch per exercise (`feature/...`, `fix/...`, `chore/...`), merged through a pull request
- [Conventional Commits](https://www.conventionalcommits.org/) messages
- Lint and tests passing before each commit

## How AI was used

I used Claude, Anthropic's AI assistant, as a **tutor**, not to generate the application code. I asked it to work in a Socratic way:

- **Guiding questions and hints instead of finished code.** When I was stuck on a type error or on how to model something, Claude asked questions and pointed me to the relevant concept or documentation, and I wrote the solution myself.
- **Debugging help.** It helped me read compiler, ESLint and CI error messages and work out the root cause myself.
- **Code review.** After I had a working solution, Claude reviewed it and asked about things worth improving.
- **Git and GitHub.** This was the one area where I accepted ready-made output: Claude suggested Git commands, commit messages and pull request descriptions, which helped me keep the history clean and consistent.
- **Documentation.** Claude drafted this README from the repository's history, code and tests, and I reviewed it.

## Author

**Danilo Ribeiro dos Santos** · [LinkedIn](https://www.linkedin.com/in/danilordossantos) · [GitHub](https://github.com/danilordossantos)
