const request = require("supertest");
const app = require("../app");
const prisma = require("../config/database");

const signup = (name, email) =>
  request(app).post("/api/auth/signup").send({ name, email, password: "Password123" });
const as = (token) => ({ Authorization: `Bearer ${token}` });

let tokenA, tokenB, userBId, projectId, otherProjectId;
const base = () => `/api/projects/${projectId}/tasks`;
const create = (body, token = tokenA) => request(app).post(base()).set(as(token)).send(body);

beforeAll(async () => {
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
  tokenA = (await signup("Alice", "alice@test.com")).body.token;
  const b = await signup("Bob", "bob@test.com");
  tokenB = b.body.token;
  userBId = b.body.user.id;
  projectId = (await request(app).post("/api/projects").set(as(tokenA)).send({ name: "P1" })).body.id;
  otherProjectId = (await request(app).post("/api/projects").set(as(tokenA)).send({ name: "P2" })).body.id;
});
afterAll(() => prisma.$disconnect());

describe("create task", () => {
  test("201 with defaults, and optional fields saved", async () => {
    const a = await create({ title: "Fix login bug" });
    expect(a.status).toBe(201);
    expect(a.body).toMatchObject({ title: "Fix login bug", status: "TODO", priority: "MEDIUM", project_id: projectId });

    const b = await create({
      title: "Old overdue task", priority: "HIGH", due_date: "2020-01-01", assigned_to: userBId, description: "late",
    });
    expect(b.status).toBe(201);
    expect(b.body.assigned_to).toBe(userBId);
    expect(new Date(b.body.due_date).getFullYear()).toBe(2020);
  });

  test("400 for invalid input and for unknown assignee", async () => {
    const bad = await create({ title: "", priority: "URGENT", due_date: "nope" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.length).toBeGreaterThanOrEqual(2);
    expect((await create({ title: "x", assigned_to: 999999 })).status).toBe(400);
  });

  test("401 without token", async () => {
    expect((await request(app).post(base()).send({ title: "x" })).status).toBe(401);
  });
});

describe("list tasks: filters, search, pagination", () => {
  beforeAll(async () => {
    await create({ title: "Write docs", status: "DONE", priority: "LOW", due_date: "2026-06-01" });
    await create({ title: "Deploy app", status: "IN_PROGRESS", priority: "HIGH", due_date: "2026-07-01" });
  });
  const list = (qs) => request(app).get(`${base()}?${qs}`).set(as(tokenA));

  test("filter by status and priority", async () => {
    expect((await list("status=DONE")).body.meta.total).toBe(1);
    const high = await list("priority=HIGH");
    expect(high.body.meta.total).toBe(2);
    expect(high.body.data.every((t) => t.priority === "HIGH")).toBe(true);
  });

  test("filter by due date range", async () => {
    const r = await list("due_from=2026-05-01&due_to=2026-12-31");
    expect(r.body.data.map((t) => t.title).sort()).toEqual(["Deploy app", "Write docs"]);
  });

  test("search by title is case-insensitive", async () => {
    const r = await list("search=DOCS");
    expect(r.body.meta.total).toBe(1);
    expect(r.body.data[0].title).toBe("Write docs");
  });

  test("pagination", async () => {
    const p1 = await list("limit=3&page=1");
    const p2 = await list("limit=3&page=2");
    expect(p1.body.data).toHaveLength(3);
    expect(p2.body.data).toHaveLength(1);
    expect(p1.body.meta).toMatchObject({ total: 4, totalPages: 2 });
  });

  test("invalid query values return 400", async () => {
    expect((await list("status=WRONG")).status).toBe(400);
    expect((await list("limit=1000")).status).toBe(400);
  });
});

describe("get, update, delete", () => {
  let taskId;
  beforeAll(async () => { taskId = (await create({ title: "Temp task" })).body.id; });

  test("get and update", async () => {
    expect((await request(app).get(`${base()}/${taskId}`).set(as(tokenA))).status).toBe(200);
    const up = await request(app).put(`${base()}/${taskId}`).set(as(tokenA)).send({ status: "DONE", priority: "HIGH" });
    expect(up.status).toBe(200);
    expect(up.body).toMatchObject({ status: "DONE", priority: "HIGH", title: "Temp task" });
    expect((await request(app).put(`${base()}/${taskId}`).set(as(tokenA)).send({})).status).toBe(400);
  });

  test("task is not reachable through a different project (404)", async () => {
    const r = await request(app).get(`/api/projects/${otherProjectId}/tasks/${taskId}`).set(as(tokenA));
    expect(r.status).toBe(404);
  });

  test("another user cannot list, read, change or delete tasks (404)", async () => {
    expect((await request(app).get(base()).set(as(tokenB))).status).toBe(404);
    expect((await request(app).get(`${base()}/${taskId}`).set(as(tokenB))).status).toBe(404);
    expect((await request(app).put(`${base()}/${taskId}`).set(as(tokenB)).send({ title: "x" })).status).toBe(404);
    expect((await request(app).delete(`${base()}/${taskId}`).set(as(tokenB))).status).toBe(404);
    expect((await create({ title: "intruder" }, tokenB)).status).toBe(404);
  });

  test("delete returns 204 then 404", async () => {
    expect((await request(app).delete(`${base()}/${taskId}`).set(as(tokenA))).status).toBe(204);
    expect((await request(app).get(`${base()}/${taskId}`).set(as(tokenA))).status).toBe(404);
  });

  test("deleting a project removes its tasks", async () => {
    const p = (await request(app).post("/api/projects").set(as(tokenA)).send({ name: "Temp" })).body.id;
    await request(app).post(`/api/projects/${p}/tasks`).set(as(tokenA)).send({ title: "gone soon" });
    await request(app).delete(`/api/projects/${p}`).set(as(tokenA));
    expect(await prisma.task.count({ where: { project_id: p } })).toBe(0);
  });
});