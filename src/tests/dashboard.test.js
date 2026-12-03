const request = require("supertest");
const app = require("../app");
const prisma = require("../config/database");
const { signToken } = require("../utils/jwt");

const as = (token) => ({ Authorization: `Bearer ${token}` });
const signup = (name, email) =>
  request(app).post("/api/auth/signup").send({ name, email, password: "Password123" });

let aliceToken, bobToken, adminToken;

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

  const p1 = (await request(app).post("/api/projects").set(as(aliceToken)).send({ name: "Alice P" })).body.id;
  const p2 = (await request(app).post("/api/projects").set(as(bobToken)).send({ name: "Bob P" })).body.id;
  const task = (p, body, token) => request(app).post(`/api/projects/${p}/tasks`).set(as(token)).send(body);
  await task(p1, { title: "done", status: "DONE" }, aliceToken);
  await task(p1, { title: "late", due_date: "2020-01-01" }, aliceToken);
  await task(p1, { title: "soon", due_date: "2999-01-01", status: "IN_PROGRESS" }, aliceToken);
  await task(p2, { title: "bob's", priority: "HIGH" }, bobToken);
});
afterAll(() => prisma.$disconnect());

describe("GET /api/dashboard/member", () => {
  test("counts only the caller's own projects", async () => {
    const res = await request(app).get("/api/dashboard/member").set(as(aliceToken));
    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({
      total: 3,
      completed: 1,
      pending: 2,
      overdue: 1,
      byStatus: { TODO: 1, IN_PROGRESS: 1, DONE: 1 },
    });
    expect(res.body.projectsTotal).toBe(1);
    expect(res.body.overdueTasks.map((t) => t.title)).toEqual(["late"]);
    expect(res.body.upcoming.map((t) => t.title)).toEqual(["soon"]);
    expect(res.body.progress).toEqual([expect.objectContaining({ name: "Alice P", total: 3, done: 1 })]);
    const today = res.body.trend[res.body.trend.length - 1];
    expect(today).toMatchObject({ created: 3, completed: 1 });
  });

  test("401 without a token", async () => {
    expect((await request(app).get("/api/dashboard/member")).status).toBe(401);
  });
});

describe("GET /api/dashboard/admin", () => {
  test("403 for a member", async () => {
    expect((await request(app).get("/api/dashboard/admin").set(as(aliceToken))).status).toBe(403);
  });

  test("admin sees every project, users and per-member workload", async () => {
    const res = await request(app).get("/api/dashboard/admin").set(as(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.summary.total).toBe(4);
    expect(res.body.projectsTotal).toBe(2);
    expect(res.body.users).toEqual({ total: 3, admins: 1, members: 2 });
    const alice = res.body.members.find((m) => m.email === "alice@test.com");
    expect(alice).toMatchObject({ projects: 1, tasks: 3, completed: 1, overdue: 1 });
    expect(alice).not.toHaveProperty("password_hash");
  });
});
