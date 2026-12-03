const request = require("supertest");
const app = require("../app");
const prisma = require("../config/database");
const { signToken } = require("../utils/jwt");

const as = (token) => ({ Authorization: `Bearer ${token}` });
const signup = (name, email) =>
  request(app).post("/api/auth/signup").send({ name, email, password: "Password123" });

let aliceToken, bobToken, adminToken, aliceP1, aliceP2, bobP;

beforeAll(async () => {
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();

  aliceToken = (await signup("Alice", "alice@test.com")).body.token;
  bobToken = (await signup("Bob", "bob@test.com")).body.token;
  const admin = await prisma.user.create({
    data: { name: "Admin", email: "admin@test.com", password_hash: "x", role: "ADMIN" },
  });
  adminToken = signToken(admin);

  const project = (name, token) => request(app).post("/api/projects").set(as(token)).send({ name });
  aliceP1 = (await project("Website", aliceToken)).body.id;
  aliceP2 = (await project("Mobile app", aliceToken)).body.id;
  bobP = (await project("Bob's project", bobToken)).body.id;

  const task = (p, body, token) => request(app).post(`/api/projects/${p}/tasks`).set(as(token)).send(body);
  await task(aliceP1, { title: "Fix navbar bug", priority: "HIGH" }, aliceToken);
  await task(aliceP1, { title: "Write docs", status: "DONE" }, aliceToken);
  await task(aliceP2, { title: "Login screen", status: "IN_PROGRESS" }, aliceToken);
  await task(bobP, { title: "Bob's task" }, bobToken);
});
afterAll(() => prisma.$disconnect());

describe("GET /api/tasks (all of the user's tasks)", () => {
  test("a member sees tasks from all of their own projects, with the project name", async () => {
    const res = await request(app).get("/api/tasks").set(as(aliceToken));
    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
    expect(res.body.data.map((t) => t.title).sort()).toEqual(["Fix navbar bug", "Login screen", "Write docs"]);
    const login = res.body.data.find((t) => t.title === "Login screen");
    expect(login.project).toEqual({ id: aliceP2, name: "Mobile app" });
  });

  test("never includes another member's tasks", async () => {
    const res = await request(app).get("/api/tasks").set(as(bobToken));
    expect(res.body.data.map((t) => t.title)).toEqual(["Bob's task"]);
    const narrowed = await request(app).get(`/api/tasks?project_id=${aliceP1}`).set(as(bobToken));
    expect(narrowed.status).toBe(200);
    expect(narrowed.body.meta.total).toBe(0);
  });

  test("an admin sees tasks from every project", async () => {
    const res = await request(app).get("/api/tasks").set(as(adminToken));
    expect(res.body.meta.total).toBe(4);
  });

  test("filters by project, status, priority and title, and paginates", async () => {
    const get = (qs) => request(app).get(`/api/tasks?${qs}`).set(as(aliceToken));
    expect((await get(`project_id=${aliceP1}`)).body.meta.total).toBe(2);
    expect((await get("status=DONE")).body.data.map((t) => t.title)).toEqual(["Write docs"]);
    expect((await get("priority=HIGH")).body.data.map((t) => t.title)).toEqual(["Fix navbar bug"]);
    expect((await get("search=LOGIN")).body.data.map((t) => t.title)).toEqual(["Login screen"]);
    const page2 = (await get("limit=2&page=2")).body;
    expect(page2.data).toHaveLength(1);
    expect(page2.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  test("invalid query values return 400 with details", async () => {
    const res = await request(app).get("/api/tasks?status=LATE&project_id=abc").set(as(aliceToken));
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    expect(fields).toEqual(["project_id", "status"]);
  });

  test("401 without a token", async () => {
    expect((await request(app).get("/api/tasks")).status).toBe(401);
  });
});
