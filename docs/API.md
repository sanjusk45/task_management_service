# Task Management API – Reference

Every endpoint, with its rules, example requests and the responses the API really returns.
Want to try them? Import [`Task-Management-API.postman_collection.json`](Task-Management-API.postman_collection.json) into Postman
(see the [README](../README.md#postman-collection)).

## Contents

- [Basics](#basics)
- [Authentication](#authentication)
- [Errors](#errors)
- [Pagination](#pagination)
- [Data types](#data-types)
- [Endpoints at a glance](#endpoints-at-a-glance)
- [Health](#health)
- [Auth](#auth)
- [Projects](#projects)
- [Tasks in a project](#tasks-in-a-project)
- [All tasks](#all-tasks)
- [Dashboards](#dashboards)

## Basics

| | |
| --- | --- |
| Base URL | `http://localhost:4000/api` (port from `PORT` in `.env`) |
| Format | JSON in and out. Send `Content-Type: application/json` with a body. Bodies over 100 kB are refused. |
| Dates | ISO 8601 strings, in UTC, e.g. `2030-01-15T00:00:00.000Z`. A plain date (`2030-01-15`) is accepted as input. |
| IDs | Positive integers. |
| CORS | Only the origin in `CORS_ORIGIN` (the frontend) may call the API from a browser. |

## Authentication

1. Call [`POST /auth/signup`](#post-authsignup) or [`POST /auth/login`](#post-authlogin) to get a `token`.
2. Send it on every other request:

```http
Authorization: Bearer <token>
```

The token is a JWT holding the user's id and role. It lasts `JWT_EXPIRES_IN` (`30m` in `.env.example`).
After that the API answers `401 Token expired`, and the client must log in again. There is no logout endpoint: the client simply drops the token.

### Roles

| Role | Who | Can see and change |
| --- | --- | --- |
| `MEMBER` | Everyone who signs up | Only their own projects and the tasks inside them |
| `ADMIN` | Created by the seed script | Every project and task, plus the admin dashboard |

Asking for a project or task that exists but is not yours returns **`404`, not `403`**, so IDs cannot be probed.
`403` is only used when the role is not allowed (a member calling the admin dashboard).

## Errors

Every error has the same shape. `details` appears on validation errors and lists **every** invalid field:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [
      { "field": "name", "message": "Too small: expected string to have >=2 characters" },
      { "field": "email", "message": "Invalid email address" },
      { "field": "password", "message": "Password must be at least 8 characters" }
    ]
  }
}
```

| Status | Meaning | Example `message` |
| --- | --- | --- |
| `200 OK` | Success | |
| `201 Created` | Created; the new record is returned | |
| `204 No Content` | Deleted; empty body | |
| `400 Bad Request` | Invalid body, query or path; invalid JSON | `Validation failed` (with `details`), `Invalid JSON body`, `assigned_to user does not exist` |
| `401 Unauthorized` | Not signed in, or the token is bad or expired; wrong login | `Missing or malformed Authorization header`, `Invalid token`, `Token expired`, `Invalid email or password` |
| `403 Forbidden` | Signed in, but the role is not allowed | `You do not have access to this resource` |
| `404 Not Found` | Record does not exist or is not yours; unknown route | `Project not found`, `Task not found`, `Route GET /api/nope not found` |
| `409 Conflict` | Email already registered | `Email already registered` |
| `500 Internal Server Error` | Unexpected failure (details are logged on the server only) | `Internal server error` |

For a request with several problems, the checks run in this order: body is valid JSON (`400 Invalid JSON body`) → token (`401`) → role (`403`) → input (`400 Validation failed`) → access and existence (`404`).

## Pagination

Every list takes `page` and `limit` and returns `data` plus `meta`:

| Query | Rules | Default |
| --- | --- | --- |
| `page` | integer ≥ 1 | `1` |
| `limit` | integer 1–100 | `10` |

```json
{
  "data": [ ... ],
  "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 }
}
```

A page past the end returns `"data": []` with the same `meta.total`. Lists are sorted newest first.

## Data types

### User

```json
{ "id": 4, "name": "Alice Member", "email": "alice@example.com", "role": "MEMBER", "created_at": "2026-12-02T12:50:13.129Z" }
```

`role`: `MEMBER` | `ADMIN`. The password hash is never returned.

### Project

```json
{ "id": 6, "name": "Website Redesign", "description": "Refresh the marketing site", "owner_id": 4, "created_at": "2026-12-03T15:06:51.326Z" }
```

In lists, each project also has `"_count": { "tasks": 4 }` and `"owner": { "id": 4, "name": "Alice Member" }`.

### Task

```json
{
  "id": 12,
  "project_id": 6,
  "title": "Write API docs",
  "description": "Endpoints with examples",
  "status": "TODO",
  "priority": "HIGH",
  "due_date": "2030-01-15T00:00:00.000Z",
  "assigned_to": null,
  "created_at": "2026-12-03T15:06:51.375Z",
  "updated_at": "2026-12-03T15:06:51.375Z"
}
```

| Field | Values |
| --- | --- |
| `status` | `TODO` · `IN_PROGRESS` · `DONE` |
| `priority` | `LOW` · `MEDIUM` · `HIGH` |
| `due_date` | ISO date-time or `null` |
| `assigned_to` | a user id or `null` |

A task is **overdue** when `due_date` is in the past and `status` is not `DONE`.

## Endpoints at a glance

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | [`/health`](#get-health) | – | Is the API up? |
| POST | [`/auth/signup`](#post-authsignup) | – | Create an account (member) |
| POST | [`/auth/login`](#post-authlogin) | – | Log in |
| GET | [`/auth/me`](#get-authme) | ✓ | The signed-in user |
| GET | [`/projects`](#get-projects) | ✓ | List projects |
| POST | [`/projects`](#post-projects) | ✓ | Create a project |
| GET | [`/projects/:projectId`](#get-projectsprojectid) | ✓ | Get a project |
| PUT | [`/projects/:projectId`](#put-projectsprojectid) | ✓ | Update a project |
| DELETE | [`/projects/:projectId`](#delete-projectsprojectid) | ✓ | Delete a project and its tasks |
| GET | [`/projects/:projectId/tasks`](#get-projectsprojectidtasks) | ✓ | List a project's tasks |
| POST | [`/projects/:projectId/tasks`](#post-projectsprojectidtasks) | ✓ | Create a task |
| GET | [`/projects/:projectId/tasks/:taskId`](#get-projectsprojectidtaskstaskid) | ✓ | Get a task |
| PUT | [`/projects/:projectId/tasks/:taskId`](#put-projectsprojectidtaskstaskid) | ✓ | Update a task |
| DELETE | [`/projects/:projectId/tasks/:taskId`](#delete-projectsprojectidtaskstaskid) | ✓ | Delete a task |
| GET | [`/tasks`](#get-tasks) | ✓ | List tasks across all your projects |
| GET | [`/dashboard/member`](#get-dashboardmember) | ✓ | Dashboard for your projects |
| GET | [`/dashboard/admin`](#get-dashboardadmin) | ✓ admin | Dashboard for everything |

---

## Health

### `GET /health`

No token needed. Use it to check the API is running.

**200**

```json
{ "status": "ok" }
```

---

## Auth

### `POST /auth/signup`

Creates an account with the `MEMBER` role and logs it in. A `role` field in the body is ignored.

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | required, 2–100 characters (trimmed) |
| `email` | string | required, valid email; stored in lower case |
| `password` | string | required, 8–72 characters |

```http
POST /api/auth/signup
Content-Type: application/json

{ "name": "Charlie Member", "email": "charlie@example.com", "password": "Password123" }
```

**201**

```json
{
  "user": { "id": 7, "name": "Charlie Member", "email": "charlie@example.com", "role": "MEMBER", "created_at": "2026-12-03T15:10:00.000Z" },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…"
}
```

**Errors:** `400` invalid fields (all listed in `details`) · `409` `Email already registered` (case-insensitive).

### `POST /auth/login`

| Field | Type | Rules |
| --- | --- | --- |
| `email` | string | required, valid email |
| `password` | string | required |

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "alice@example.com", "password": "Password123" }
```

**200**

```json
{
  "user": { "id": 4, "name": "Alice Member", "email": "alice@example.com", "role": "MEMBER", "created_at": "2026-12-02T12:50:13.129Z" },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…"
}
```

**Errors:** `400` invalid fields · `401` `Invalid email or password` (the same message whether the email or the password is wrong).

### `GET /auth/me`

Returns the user the token belongs to. The frontend uses it to restore a session on page load.

**200**

```json
{ "user": { "id": 4, "name": "Alice Member", "email": "alice@example.com", "role": "MEMBER", "created_at": "2026-12-02T12:50:13.129Z" } }
```

**Errors:** `401` no token, invalid or expired token, or the user no longer exists.

---

## Projects

Members work with the projects they own; admins with all projects.

### `GET /projects`

| Query | Rules |
| --- | --- |
| `page`, `limit` | see [Pagination](#pagination) |
| `search` | optional; part of the name, case-insensitive |

```http
GET /api/projects?page=1&limit=2&search=web
Authorization: Bearer <token>
```

**200**

```json
{
  "data": [
    {
      "id": 1,
      "name": "Website Redesign",
      "description": "Refresh the marketing site",
      "owner_id": 4,
      "created_at": "2026-12-02T12:50:13.162Z",
      "_count": { "tasks": 4 },
      "owner": { "id": 4, "name": "Alice Member" }
    }
  ],
  "meta": { "page": 1, "limit": 2, "total": 1, "totalPages": 1 }
}
```

**Errors:** `400` bad `page` / `limit` · `401`.

### `POST /projects`

The signed-in user becomes the owner.

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | required, 1–150 characters (trimmed) |
| `description` | string \| null | optional, up to 2000 characters |

```http
POST /api/projects
Authorization: Bearer <token>
Content-Type: application/json

{ "name": "API docs demo", "description": "Example project" }
```

**201**

```json
{ "id": 6, "name": "API docs demo", "description": "Example project", "owner_id": 4, "created_at": "2026-12-03T15:06:51.326Z" }
```

**Errors:** `400` invalid fields · `401`.

### `GET /projects/:projectId`

**200** – the [Project](#project).

**Errors:** `400` `projectId` is not a positive integer · `401` · `404` `Project not found` (also when it is someone else's).

### `PUT /projects/:projectId`

Send any of `name`, `description` (at least one); the same rules as create.

```http
PUT /api/projects/6
Authorization: Bearer <token>
Content-Type: application/json

{ "description": "Updated description" }
```

**200**

```json
{ "id": 6, "name": "API docs demo", "description": "Updated description", "owner_id": 4, "created_at": "2026-12-03T15:06:51.326Z" }
```

**Errors:** `400` invalid fields, or an empty body:

```json
{ "error": { "message": "Validation failed", "details": [{ "field": "", "message": "At least one field is required" }] } }
```

`401` · `404`.

### `DELETE /projects/:projectId`

Deletes the project **and all its tasks**.

**204** – empty body. **Errors:** `400` · `401` · `404`.

---

## Tasks in a project

Tasks are always reached through their project. The project is checked first; a task id from another project gives `404`.

### `GET /projects/:projectId/tasks`

| Query | Rules |
| --- | --- |
| `page`, `limit` | see [Pagination](#pagination) |
| `status` | optional; `TODO` \| `IN_PROGRESS` \| `DONE` |
| `priority` | optional; `LOW` \| `MEDIUM` \| `HIGH` |
| `due_from` | optional date; due on or after |
| `due_to` | optional date; due on or before. Must not be before `due_from` |
| `search` | optional; part of the title, case-insensitive |

Filters combine (AND).

```http
GET /api/projects/6/tasks?status=TODO&priority=HIGH&page=1&limit=10
Authorization: Bearer <token>
```

**200**

```json
{
  "data": [
    {
      "id": 12,
      "project_id": 6,
      "title": "Write API docs",
      "description": "Endpoints with examples",
      "status": "TODO",
      "priority": "HIGH",
      "due_date": "2030-01-15T00:00:00.000Z",
      "assigned_to": null,
      "created_at": "2026-12-03T15:06:51.375Z",
      "updated_at": "2026-12-03T15:06:51.375Z"
    }
  ],
  "meta": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 }
}
```

**Errors:** `400` bad filter values, for example:

```json
{ "error": { "message": "Validation failed", "details": [{ "field": "due_from", "message": "due_from must be before due_to" }] } }
```

`401` · `404` `Project not found`.

### `POST /projects/:projectId/tasks`

| Field | Type | Rules |
| --- | --- | --- |
| `title` | string | required, 1–200 characters (trimmed) |
| `description` | string \| null | optional, up to 2000 characters |
| `status` | string | optional, default `TODO` |
| `priority` | string | optional, default `MEDIUM` |
| `due_date` | date \| null | optional |
| `assigned_to` | integer \| null | optional; must be an existing user's id |

```http
POST /api/projects/6/tasks
Authorization: Bearer <token>
Content-Type: application/json

{ "title": "Write API docs", "description": "Endpoints with examples", "priority": "HIGH", "due_date": "2030-01-15" }
```

**201**

```json
{
  "id": 12,
  "project_id": 6,
  "title": "Write API docs",
  "description": "Endpoints with examples",
  "status": "TODO",
  "priority": "HIGH",
  "due_date": "2030-01-15T00:00:00.000Z",
  "assigned_to": null,
  "created_at": "2026-12-03T15:06:51.375Z",
  "updated_at": "2026-12-03T15:06:51.375Z"
}
```

**Errors:** `400` invalid fields, or `assigned_to user does not exist` · `401` · `404` `Project not found`.

### `GET /projects/:projectId/tasks/:taskId`

**200** – the [Task](#task).

**Errors:** `400` bad ids · `401` · `404` `Project not found` or `Task not found`.

### `PUT /projects/:projectId/tasks/:taskId`

Send any of the create fields (at least one). Nothing gets a default on update.
The Kanban board uses this to move a card: `{ "status": "IN_PROGRESS" }`.

```http
PUT /api/projects/6/tasks/12
Authorization: Bearer <token>
Content-Type: application/json

{ "status": "IN_PROGRESS" }
```

**200** – the updated task, with a new `updated_at`:

```json
{
  "id": 12,
  "project_id": 6,
  "title": "Write API docs",
  "description": "Endpoints with examples",
  "status": "IN_PROGRESS",
  "priority": "HIGH",
  "due_date": "2030-01-15T00:00:00.000Z",
  "assigned_to": null,
  "created_at": "2026-12-03T15:06:51.375Z",
  "updated_at": "2026-12-03T15:06:51.403Z"
}
```

**Errors:** `400` invalid fields, an empty body, or an unknown `assigned_to` · `401` · `404`.

### `DELETE /projects/:projectId/tasks/:taskId`

**204** – empty body. **Errors:** `400` · `401` · `404`.

---

## All tasks

### `GET /tasks`

Tasks from every project the user can see: their own projects for a member, all projects for an admin.
Each task includes its project's `id` and `name`.

Takes the same query parameters as [`GET /projects/:projectId/tasks`](#get-projectsprojectidtasks), plus:

| Query | Rules |
| --- | --- |
| `project_id` | optional; only this project (a project you cannot see simply gives no results) |

```http
GET /api/tasks?project_id=6&limit=5
Authorization: Bearer <token>
```

**200**

```json
{
  "data": [
    {
      "id": 12,
      "project_id": 6,
      "title": "Write API docs",
      "description": "Endpoints with examples",
      "status": "IN_PROGRESS",
      "priority": "HIGH",
      "due_date": "2030-01-15T00:00:00.000Z",
      "assigned_to": null,
      "created_at": "2026-12-03T15:06:51.375Z",
      "updated_at": "2026-12-03T15:06:51.403Z",
      "project": { "id": 6, "name": "API docs demo" }
    }
  ],
  "meta": { "page": 1, "limit": 5, "total": 1, "totalPages": 1 }
}
```

**Errors:** `400` bad filter values · `401`.

---

## Dashboards

### `GET /dashboard/member`

Figures for the projects the signed-in user owns. Any signed-in user may call it.

| Field | Description |
| --- | --- |
| `summary` | `total`, `completed` (`DONE`), `pending` (not `DONE`), `overdue`, and `byStatus` counts |
| `projectsTotal` | number of projects |
| `overdueTasks` | up to 5 overdue tasks, most overdue first; each with `project_name` |
| `upcoming` | up to 5 open tasks due next; each with `project_name` |
| `progress` | the 6 newest projects with `total` and `done` task counts |
| `trend` | the last 14 days (UTC): tasks `created` and `completed` per day |

**200** (lists shortened)

```json
{
  "summary": {
    "total": 4,
    "completed": 1,
    "pending": 3,
    "overdue": 1,
    "byStatus": { "TODO": 2, "IN_PROGRESS": 1, "DONE": 1 }
  },
  "projectsTotal": 1,
  "overdueTasks": [
    {
      "id": 3,
      "project_id": 1,
      "title": "Fix navbar bug",
      "description": "Overlaps on mobile",
      "status": "TODO",
      "priority": "HIGH",
      "due_date": "2026-11-30T12:50:13.143Z",
      "assigned_to": 5,
      "created_at": "2026-12-02T12:50:13.183Z",
      "updated_at": "2026-12-02T12:50:13.183Z",
      "project_name": "Website Redesign"
    }
  ],
  "upcoming": [
    {
      "id": 2,
      "project_id": 1,
      "title": "Build pricing page",
      "description": null,
      "status": "IN_PROGRESS",
      "priority": "MEDIUM",
      "due_date": "2026-12-05T12:50:13.143Z",
      "assigned_to": 4,
      "created_at": "2026-12-02T12:50:13.183Z",
      "updated_at": "2026-12-02T12:50:13.183Z",
      "project_name": "Website Redesign"
    }
  ],
  "progress": [
    { "project_id": 1, "name": "Website Redesign", "total": 4, "done": 1 }
  ],
  "trend": [
    { "date": "2026-11-20", "created": 0, "completed": 0 },
    { "date": "2026-12-02", "created": 4, "completed": 1 }
  ]
}
```

**Errors:** `401`.

### `GET /dashboard/admin`

**Admins only.** The same fields as the member dashboard, but across **all** projects, plus:

| Field | Description |
| --- | --- |
| `users` | `total`, `admins`, `members` |
| `members` | every user with `projects` owned, `tasks`, `completed` and `overdue` in those projects; busiest first |

**200** (shared fields as above, shortened)

```json
{
  "summary": { "total": 7, "completed": 2, "pending": 5, "overdue": 2, "byStatus": { "TODO": 3, "IN_PROGRESS": 2, "DONE": 2 } },
  "projectsTotal": 2,
  "overdueTasks": [],
  "upcoming": [],
  "progress": [],
  "trend": [],
  "users": { "total": 3, "admins": 1, "members": 2 },
  "members": [
    {
      "id": 4,
      "name": "Alice Member",
      "email": "alice@example.com",
      "role": "MEMBER",
      "created_at": "2026-12-02T12:50:13.129Z",
      "projects": 1,
      "tasks": 4,
      "completed": 1,
      "overdue": 1
    }
  ]
}
```

**Errors:** `401` · `403` for a member:

```json
{ "error": { "message": "You do not have access to this resource" } }
```
