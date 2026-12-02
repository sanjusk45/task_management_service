const request = require("supertest");
const app = require("../app");
const prisma = require("../config/database");

const signup = (body) => request(app).post("/api/auth/signup").send(body);
const valid = { name: "Ann", email: "ann@test.com", password: "Password123" };

beforeAll(async () => {
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe("POST /api/auth/signup", () => {
  test("creates a MEMBER and returns a token without the password hash", async () => {
    const res = await signup(valid);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: "Ann", email: "ann@test.com", role: "MEMBER" });
    expect(res.body.user.password_hash).toBeUndefined();
  });

  test("stores a bcrypt hash, not the plain password", async () => {
    const user = await prisma.user.findUnique({ where: { email: "ann@test.com" } });
    expect(user.password_hash).not.toBe("Password123");
    expect(user.password_hash).toMatch(/^\$2[aby]\$/);
  });

  test("rejects duplicate email with 409 (case-insensitive)", async () => {
    const res = await signup({ ...valid, email: "ANN@test.com" });
    expect(res.status).toBe(409);
  });

  test("rejects invalid input with 400 and field details", async () => {
    const res = await signup({ name: "A", email: "bad", password: "123" });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(["name", "email", "password"]));
  });

  test("ignores a client-supplied role", async () => {
    const res = await signup({ name: "Eve", email: "eve@test.com", password: "Password123", role: "ADMIN" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("MEMBER");
  });
});

describe("POST /api/auth/login", () => {
  test("returns a token for valid credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "ann@test.com", password: "Password123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.password_hash).toBeUndefined();
  });

  test("returns 401 for wrong password and unknown email", async () => {
    const wrong = await request(app).post("/api/auth/login").send({ email: "ann@test.com", password: "nope" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "who@test.com", password: "Password123" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });
});

describe("GET /api/auth/me (JWT middleware)", () => {
  test("401 without token and with a garbage token", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Authorization", "Bearer garbage")).status).toBe(401);
  });

  test("returns the current user with a valid token", async () => {
    const login = await request(app).post("/api/auth/login").send({ email: "ann@test.com", password: "Password123" });
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${login.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("ann@test.com");
  });
});