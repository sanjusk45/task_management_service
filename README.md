# Task Management API

REST API for a task management app: people sign up, create projects, and manage tasks inside those projects.
Built with **Node.js, Express 5, PostgreSQL and Prisma 7**, with JWT authentication and role-based access (Admin / Member).

The React frontend lives in a separate repository: `task_management_ui`.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Run everything with Docker](#run-everything-with-docker)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Seed data and demo logins](#seed-data-and-demo-logins)
- [Running the tests](#running-the-tests)
- [API reference](#api-reference) (full version: [`docs/API.md`](docs/API.md))
- [Validation and errors](#validation-and-errors)
- [Project structure](#project-structure)
- [Design decisions](#design-decisions)
- [Assumptions](#assumptions)
- [What I would add next](#what-i-would-add-next)

## Features

- **Auth:** sign up, log in and "who am I" with JWT; passwords hashed with bcrypt.
- **Roles:** `MEMBER` (default) and `ADMIN`. Members see only their own projects and tasks; admins see everything.
- **Projects:** create, list, read, update, delete. Each project belongs to the person who created it.
- **Tasks inside projects:** create, list, read, update, delete, with
  - status `TODO` / `IN_PROGRESS` / `DONE` and priority `LOW` / `MEDIUM` / `HIGH`,
  - optional due date and optional assignee (`assigned_to`, a user id).
- **Lists:** filters (status, priority, due date range), case-insensitive title search and pagination on every list.
- **All tasks:** one endpoint that lists tasks across all of the user's projects.
- **Dashboards:** a member dashboard and an admin dashboard (counts by status, overdue tasks, upcoming deadlines, 14-day activity, per-project progress; the admin one adds user and per-member stats).
- **Validation:** every input is validated, with clear error messages and the right HTTP status codes.
- **Database:** migrations and a seed script (an admin plus sample members, projects and tasks).
- **Tests:** unit and integration tests (Jest + Supertest) against a separate test database.

## Tech stack

| Area | Choice |
| --- | --- |
| Runtime / framework | Node.js 20+ (built on 26), Express 5 |
| Database / ORM | PostgreSQL, Prisma 7 with the `@prisma/adapter-pg` driver adapter |
| Auth | `jsonwebtoken` (JWT), `bcryptjs` |
| Validation | `zod` |
| Tests | Jest, Supertest |

## Getting started

### Prerequisites

- Node.js 20 or newer and npm
- PostgreSQL 14 or newer, running locally (or any reachable PostgreSQL)

### 1. Install

```bash
git clone https://github.com/sanjusk45/task_management_service.git
cd task_management_service
npm install          # also generates the Prisma client
```

### 2. Create the databases

Create two empty databases: one for the app and one for the tests (the test one's name must contain `test`).

```bash
psql -U postgres -c "CREATE DATABASE task_management;"
psql -U postgres -c "CREATE DATABASE task_management_test;"
```

### 3. Configure

Copy the example env file and fill in your values (see [Environment variables](#environment-variables)):

```bash
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
```

At minimum, set `DATABASE_URL`, `DATABASE_URL_TEST` and a long random `JWT_SECRET`.

### 4. Create the tables and sample data

```bash
npm run db:migrate    # applies the migrations to DATABASE_URL
npm run db:seed       # creates the admin account (+ sample data unless SEED_SAMPLE_DATA=false)
```

### 5. Run

```bash
npm run dev           # http://localhost:4000, restarts when code changes
# or
npm start             # without auto-restart
```

Check it is up: `GET http://localhost:4000/api/health` returns `{ "status": "ok" }`.

## Run everything with Docker

`docker-compose.yml` starts **PostgreSQL, the API and the UI** together. You only need Docker
(Docker Desktop on Windows / macOS), not Node or PostgreSQL.

Clone both repositories **side by side**: the UI is built from `../task_management_ui`.

```
some-folder/
  task_management_service/   ← run the commands here
  task_management_ui/
```

```bash
cd task_management_service
docker compose up --build
```

The first build takes a few minutes. Then:

| What | Address |
| --- | --- |
| App (UI) | http://localhost:8080 |
| API | http://localhost:4000/api (the UI also reaches it at `/api`) |
| PostgreSQL | `localhost:5433`, user `postgres`, password `postgres`, database `task_management` |

Log in with `alice@example.com` / `Password123` (member) or `admin@example.com` / `Password123` (admin).

**What happens on start:**
1. `db` starts, and the API waits until it is ready.
2. The API applies the migrations (`prisma migrate deploy`), runs the seed, then starts. The seed is safe to repeat.
3. The UI starts once the API is healthy. nginx serves it, and forwards `/api` to the API container.

| Service | Image | Notes |
| --- | --- | --- |
| `db` | `postgres:17-alpine` | Data kept in the `db-data` volume |
| `api` | built from this repo's `Dockerfile` (Node 24) | Health check on `/api/health` |
| `ui` | built from `../task_management_ui/Dockerfile` (Node 24 build → nginx) | Browser routing and `/api` forwarding in `docker/nginx.conf` |

**Useful commands:**

```bash
docker compose up --build -d     # run in the background
docker compose logs -f api       # follow the API's log
docker compose down              # stop (the database is kept)
docker compose down -v           # stop and delete the database
```

**Settings.** Every value in `docker-compose.yml` has a default, so it runs as-is. To change one, set it in the shell or in a `.env` file next to `docker-compose.yml`.
Docker Compose reads this repo's `.env` automatically, so values there (such as `JWT_SECRET`, `JWT_EXPIRES_IN` or `ADMIN_*`) are used too.

| Variable | Default | Purpose |
| --- | --- | --- |
| `UI_PORT` / `API_PORT` / `DB_PORT` | `8080` / `4000` / `5433` | Ports on your machine. Change `API_PORT` if a local API already uses 4000. |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `postgres` / `postgres` / `task_management` | Database login and name |
| `JWT_SECRET` | `docker-dev-secret-change-me` | **Set your own** for anything beyond local testing |
| `JWT_EXPIRES_IN` | `30m` | Session length |
| `SEED_ON_START` | `true` | `false` skips the seed |
| `ADMIN_*`, `SEED_SAMPLE_DATA`, `SEED_USER_PASSWORD` | as in `.env.example` | Seed accounts |

## Environment variables

All variables live in `.env` (never committed). `.env.example` lists them with safe defaults.

| Variable | Required | Example | Purpose |
| --- | --- | --- | --- |
| `PORT` | no | `4000` | Port the API listens on. |
| `NODE_ENV` | no | `development` | `development`, `production` or `test`. |
| `DATABASE_URL` | **yes** | `postgresql://postgres:postgres@localhost:5432/task_management` | Main database. |
| `DATABASE_URL_TEST` | for tests | `postgresql://postgres:postgres@localhost:5432/task_management_test` | Separate database for `npm test`. Its name must contain `test`; the tests wipe it. |
| `JWT_SECRET` | **yes** | a long random string | Signs the login tokens. |
| `JWT_EXPIRES_IN` | no | `30m` | How long a login lasts: `30s`, `15m`, `8h`, `1d`… Default `1d`. Applies to new logins; restart the API after changing it. |
| `CORS_ORIGIN` | no | `http://localhost:5173` | The frontend's address, allowed to call the API. |
| `ADMIN_NAME` | for seed | `Admin` | Name of the admin account the seed creates. |
| `ADMIN_EMAIL` | for seed | `admin@example.com` | Email of that admin account. |
| `ADMIN_PASSWORD` | for seed | at least 8 characters | Password of that admin account. |
| `SEED_SAMPLE_DATA` | no | `true` | `false` skips the sample members, projects and tasks. |
| `SEED_USER_PASSWORD` | no | `Password123` | Password for the sample members. |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the API with auto-restart (nodemon). |
| `npm start` | Start the API. |
| `npm test` | Run all tests, one file at a time (they share the test database). |
| `npm run db:migrate` | Create / apply migrations on the main database (development). |
| `npm run db:deploy` | Apply existing migrations without creating new ones (production / CI). |
| `npm run db:seed` | Create the admin account and, optionally, sample data. Safe to run again. |
| `npm run db:test:migrate` | Apply the migrations to the **test** database (`DATABASE_URL_TEST`). |
| `npm run db:generate` | Regenerate the Prisma client (runs automatically after `npm install`). |

## Seed data and demo logins

`npm run db:seed` creates:

| Account | Role | Email | Password |
| --- | --- | --- | --- |
| Admin | `ADMIN` | value of `ADMIN_EMAIL` (`admin@example.com` in the example) | value of `ADMIN_PASSWORD` |
| Alice Member | `MEMBER` | `alice@example.com` | value of `SEED_USER_PASSWORD` (`Password123`) |
| Bob Member | `MEMBER` | `bob@example.com` | value of `SEED_USER_PASSWORD` (`Password123`) |

Plus two projects with tasks in every status and priority, some overdue and some assigned:
**Website Redesign** (Alice, 4 tasks) and **Mobile App** (Bob, 3 tasks).

New sign-ups always get the `MEMBER` role. Admins are created only by the seed.

## Running the tests

The tests run against `DATABASE_URL_TEST` and **delete everything in it**. As a safety check they refuse to run if
that variable is missing, equals `DATABASE_URL`, or names a database without `test` in it.

```bash
npm run db:test:migrate   # once, and again after adding migrations
npm test
```

Use `npm test`, not `npx jest`: the test files share one database, so they must run one at a time (`--runInBand`).

| File | Type | Covers |
| --- | --- | --- |
| `auth.unit.test.js` | unit | password hashing, token signing, signup / login rules |
| `auth.test.js` | integration | signup, login, `/auth/me`, duplicate email (409), bad input (400), bad token (401) |
| `project.unit.test.js` | unit | access rules: owner vs other member vs admin |
| `project.test.js` | integration | project CRUD, search, pagination, other users get 404 |
| `task.unit.test.js` | unit | filter building, access rules, validators |
| `task.test.js` | integration | task CRUD, filters, search, pagination, isolation between users |
| `allTasks.test.js` | integration | `GET /api/tasks`: scoping by role, filters, 400 / 401 |
| `dashboard.unit.test.js` | unit | summary, trend and per-member stats |
| `dashboard.test.js` | integration | member and admin dashboards, 401 / 403 |

## API reference

**Full reference: [`docs/API.md`](docs/API.md)** – every endpoint with its rules, example requests and real responses,
the error format, roles and pagination. A short list follows below.

### Postman collection

[`docs/Task-Management-API.postman_collection.json`](docs/Task-Management-API.postman_collection.json) has a ready request for every endpoint below,
plus examples of the 400, 401, 403 and 404 errors.

1. In Postman: **Import** → choose the file.
2. Open the collection's **Variables** tab:
   - Check `baseUrl` (default `http://localhost:4000/api`).
   - Check the demo logins. They match `.env.example`; change them if your `.env` differs.
3. Run **Auth → Log in (member)**. The token is saved and used by every other request.
   For the admin dashboard, also run **Log in (admin)**.
4. Run the folders from top to bottom, or the whole collection with **Run collection**:
   - Each request checks its status code.
   - New project and task ids are saved as you go.
   - **Clean up** deletes what the collection created.

Optional filters (status, priority, due dates, search…) are already listed in each list request's **Params** tab; tick them to use them.

### Endpoints

Base URL: `http://localhost:4000/api`. Bodies and responses are JSON.
Every route except `/health`, `/auth/signup` and `/auth/login` needs the header `Authorization: Bearer <token>`.

#### Auth

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/auth/signup` | `{ name, email, password }` | `201 { token, user }` |
| POST | `/auth/login` | `{ email, password }` | `200 { token, user }` |
| GET | `/auth/me` | | `200 { user }` |

Rules: `name` 2–100 characters, a valid `email`, `password` 8–72 characters.
`user` is `{ id, name, email, role, created_at }`; the password hash is never returned.

#### Projects

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| GET | `/projects` | `?page&limit&search` | `200 { data: Project[], meta }` |
| POST | `/projects` | `{ name, description? }` | `201 Project` |
| GET | `/projects/:projectId` | | `200 Project` |
| PUT | `/projects/:projectId` | `{ name?, description? }` (at least one) | `200 Project` |
| DELETE | `/projects/:projectId` | | `204`, also deletes its tasks |

Rules: `name` 1–150 characters, `description` up to 2000. `search` matches the name, case-insensitively.
List items include `owner { id, name }` and `_count.tasks`.

#### Tasks in a project

| Method | Path | Body / query | Response |
| --- | --- | --- | --- |
| GET | `/projects/:projectId/tasks` | `?page&limit&status&priority&due_from&due_to&search` | `200 { data: Task[], meta }` |
| POST | `/projects/:projectId/tasks` | `{ title, description?, status?, priority?, due_date?, assigned_to? }` | `201 Task` |
| GET | `/projects/:projectId/tasks/:taskId` | | `200 Task` |
| PUT | `/projects/:projectId/tasks/:taskId` | any of the create fields (at least one) | `200 Task` |
| DELETE | `/projects/:projectId/tasks/:taskId` | | `204` |

Rules: `title` 1–200 characters, `description` up to 2000, `status` one of `TODO` `IN_PROGRESS` `DONE` (default `TODO`),
`priority` one of `LOW` `MEDIUM` `HIGH` (default `MEDIUM`), `due_date` any ISO date, `assigned_to` an existing user id or `null`.
`due_from` must not be after `due_to`; `search` matches the title, case-insensitively.

#### All tasks

| Method | Path | Query | Response |
| --- | --- | --- | --- |
| GET | `/tasks` | same as above, plus `project_id` | `200 { data: Task[], meta }`, each task with `project { id, name }` |

Members get tasks from their own projects; admins get tasks from all projects.

#### Dashboards

| Method | Path | Who | Response |
| --- | --- | --- | --- |
| GET | `/dashboard/member` | anyone signed in | the caller's own projects: `summary`, `projectsTotal`, `overdueTasks`, `upcoming`, `progress`, `trend` |
| GET | `/dashboard/admin` | `ADMIN` only (members get 403) | the same across all projects, plus `users { total, admins, members }` and per-member stats |

`summary` is `{ total, completed, pending, overdue, byStatus: { TODO, IN_PROGRESS, DONE } }`.
A task is **overdue** when its due date has passed and it is not `DONE`.

#### Pagination

`page` starts at 1 (default 1); `limit` is 1–100 (default 10). Every list returns

```json
{ "data": [ ... ], "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }
```

#### Example

```bash
# Log in and keep the token
curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"Password123"}'

# High-priority tasks still to do in project 1
curl -s "http://localhost:4000/api/projects/1/tasks?status=TODO&priority=HIGH" \
  -H "Authorization: Bearer <token>"
```

## Validation and errors

Every error has the same shape:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "title", "message": "Too small: expected string to have >=1 characters" }]
  }
}
```

`details` appears only on validation errors and lists every invalid field.

| Status | When |
| --- | --- |
| `400 Bad Request` | Invalid body, query or path parameter; invalid JSON; `assigned_to` user does not exist; `due_from` after `due_to` |
| `401 Unauthorized` | Missing, invalid or expired token; wrong email or password |
| `403 Forbidden` | Signed in, but the role is not allowed (a member calling `/dashboard/admin`) |
| `404 Not Found` | Unknown route, or a project / task that does not exist **or belongs to someone else** |
| `409 Conflict` | Email already registered |
| `500 Internal Server Error` | Anything unexpected (details are logged on the server, not sent to the client) |

## Project structure

```
prisma/
  schema.prisma          models: User, Project, Task; enums: Role, TaskStatus, Priority
  migrations/            SQL migrations
  seed.js                admin + sample data
  migrate-test-db.js     applies migrations to the test database
Dockerfile               API image (migrate → seed → start)
docker-compose.yml       PostgreSQL + API + UI
docs/
  API.md                                        full API reference with examples
  Task-Management-API.postman_collection.json   Postman collection for every endpoint
src/
  server.js              starts the HTTP server
  app.js                 Express app: CORS, JSON, request log, routes, errors
  config/                env variables, Prisma client
  routes/                URL → middleware → controller
  middlewares/           auth (JWT), requireRole, validate (zod), request logger, error handler
  validators/            zod schemas for bodies, queries and params
  controllers/           read the request, call a service, send the response
  services/              business rules: access checks, filters, dashboard maths
  repositories/          all database queries (Prisma)
  utils/                 ApiError, JWT helpers
  tests/                 unit (*.unit.test.js) and integration (*.test.js) tests
```

A request goes **route → validate → controller → service → repository**.
Controllers stay thin, services hold the rules, and only repositories talk to the database, which keeps the
services easy to unit-test with the repositories mocked.

## Design decisions

- **404, not 403, for other people's data.** Asking for a project or task you cannot see returns 404, so nobody can probe which IDs exist. 403 is used only when the role is wrong (member → admin dashboard).
- **Tasks are always reached through their project** (`/projects/:projectId/tasks/:taskId`). The project check runs first, and a task id from another project returns 404.
- **One error shape** for every failure, built in a single error handler, so the frontend can show messages without special cases.
- **zod for validation.** The schemas also convert and set defaults (numbers from the query string, dates, default status and priority), so controllers receive clean data in `req.validated`.
- **Enums in the database** for role, status and priority, so bad values cannot be stored even by mistake.
- **Indexes** on `(project_id, status)` and `due_date` for the common list and dashboard queries.
- **Deleting** a project deletes its tasks (cascade); deleting a user clears `assigned_to` on their tasks instead of deleting them.
- **Stateless JWT** carrying the user id and role, with the lifetime set in `.env`. There is no server-side logout: the client drops the token.
- **The tests protect real data:** they only run against a database whose name contains `test`, and never the main one.

## Assumptions

- A project belongs to one person (its owner); there is no project membership or sharing between members.
- Admins can see and manage every project and task; members only their own.
- Anyone can sign up, always as a member. Admin accounts are created by the seed, not through the API.
- `assigned_to` only has to be an existing user; assigning does not give that user access to the project.
- Due dates are stored as timestamps (UTC). "Overdue" compares with the current time.
- Times in the dashboard trend are grouped by UTC day.

## What I would add next

- Assignment rules: members see tasks assigned to them, admins assign to members, and a "My tasks" view.
- Refresh tokens and logout that revokes the token.
- Rate limiting on login and sign-up.
- OpenAPI / Swagger documentation generated from the zod schemas.
- CI that runs the tests and builds the Docker images on every push.
