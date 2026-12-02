const request = require("supertest");
const app = require("../app");
const prisma = require("../config/database");

const signup = (name, email) =>
  request(app).post("/api/auth/signup").send({ name, email, password: "Password123" });
const as = (token) => ({ Authorization: `Bearer ${token}` });

let tokenA, tokenB, adminToken;

beforeAll(async () => {
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
  tokenA = (await signup("Alice", "alice@test.com")).body.token;
  tokenB = (await signup("Bob", "bob@test.com")).body.token;
  await signup("Admin", "admin@test.com");
  await prisma.user.update({ where: { email: "admin@test.com" }, data: { role: "ADMIN" } });
  adminToken = (await request(app).post("/api/auth/login").send({ email: "admin@test.com", password: "Password123" })).body.token;
});
afterAll(() => prisma.$disconnect());

describe("projects API", () => {
  let projectId;

  test("requires a token", async () => {
    expect((await request(app).get("/api/projects")).status).toBe(401);
    expect((await request(app).post("/api/projects").send({ name: "X" })).status).toBe(401);
  });

  test("create returns 201 and rejects invalid input with 400", async () => {
    const ok = await request(app).post("/api/projects").set(as(tokenA)).send({ name: "Website", description: "Redesign" });
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ name: "Website", description: "Redesign" });
    projectId = ok.body.id;

    const bad = await request(app).post("/api/projects").set(as(tokenA)).send({ name: "" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details[0].field).toBe("name");
  });

  test("list supports search and pagination", async () => {
    await request(app).post("/api/projects").set(as(tokenA)).send({ name: "Mobile App" });
    await request(app).post("/api/projects").set(as(tokenA)).send({ name: "Docs" });

    const all = await request(app).get("/api/projects?limit=2&page=2").set(as(tokenA));
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(1);
    expect(all.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });

    const found = await request(app).get("/api/projects?search=MOBILE").set(as(tokenA));
    expect(found.body.meta.total).toBe(1);
    expect(found.body.data[0].name).toBe("Mobile App");
  });

  test("get and update own project", async () => {
    const get = await request(app).get(`/api/projects/${projectId}`).set(as(tokenA));
    expect(get.status).toBe(200);

    const up = await request(app).put(`/api/projects/${projectId}`).set(as(tokenA)).send({ name: "Website v2" });
    expect(up.status).toBe(200);
    expect(up.body.name).toBe("Website v2");

    expect((await request(app).put(`/api/projects/${projectId}`).set(as(tokenA)).send({})).status).toBe(400);
    expect((await request(app).get("/api/projects/abc").set(as(tokenA))).status).toBe(400);
  });

  test("another user cannot see, change or delete it (404) and sees an empty list", async () => {
    expect((await request(app).get(`/api/projects/${projectId}`).set(as(tokenB))).status).toBe(404);
    expect((await request(app).put(`/api/projects/${projectId}`).set(as(tokenB)).send({ name: "Hacked" })).status).toBe(404);
    expect((await request(app).delete(`/api/projects/${projectId}`).set(as(tokenB))).status).toBe(404);
    const list = await request(app).get("/api/projects").set(as(tokenB));
    expect(list.body.meta.total).toBe(0);
  });

  test("admin can see every project", async () => {
    const list = await request(app).get("/api/projects").set(as(adminToken));
    expect(list.body.meta.total).toBe(3);
  });

  test("owner can delete (204) and then gets 404", async () => {
    expect((await request(app).delete(`/api/projects/${projectId}`).set(as(tokenA))).status).toBe(204);
    expect((await request(app).get(`/api/projects/${projectId}`).set(as(tokenA))).status).toBe(404);
  });
});