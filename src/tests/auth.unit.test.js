jest.mock("../repositories/userRepository");

const bcrypt = require("bcryptjs");
const users = require("../repositories/userRepository");
const authService = require("../services/authService");
const { signToken, verifyToken } = require("../utils/jwt");
const authValidator = require("../validators/auth");

beforeEach(() => jest.resetAllMocks());

describe("authService.signup", () => {
  test("hashes the password and never returns the hash", async () => {
    users.findByEmail.mockResolvedValue(null);
    users.create.mockImplementation(async (d) => ({ id: 1, name: d.name, email: d.email, role: "MEMBER" }));

    const res = await authService.signup({ name: "Ann", email: "a@x.com", password: "Password123" });

    const stored = users.create.mock.calls[0][0].password_hash;
    expect(stored).not.toBe("Password123");
    expect(await bcrypt.compare("Password123", stored)).toBe(true);
    expect(res.token).toEqual(expect.any(String));
    expect(res.user.password_hash).toBeUndefined();
  });

  test("throws 409 when the email is already registered", async () => {
    users.findByEmail.mockResolvedValue({ id: 1 });
    await expect(authService.signup({ name: "Ann", email: "a@x.com", password: "Password123" })).rejects.toMatchObject({
      status: 409,
    });
    expect(users.create).not.toHaveBeenCalled();
  });
});

describe("authService.login", () => {
  test("returns user and token for correct credentials", async () => {
    users.findByEmail.mockResolvedValue({
      id: 7,
      email: "a@x.com",
      role: "MEMBER",
      password_hash: await bcrypt.hash("right-pass", 4),
    });
    const res = await authService.login({ email: "a@x.com", password: "right-pass" });
    expect(res.user.password_hash).toBeUndefined();
    expect(verifyToken(res.token).sub).toBe(7);
  });

  test("throws 401 for wrong password and for unknown email", async () => {
    users.findByEmail.mockResolvedValueOnce({ id: 1, role: "MEMBER", password_hash: await bcrypt.hash("right", 4) });
    await expect(authService.login({ email: "a@x.com", password: "wrong" })).rejects.toMatchObject({ status: 401 });

    users.findByEmail.mockResolvedValueOnce(null);
    await expect(authService.login({ email: "none@x.com", password: "whatever" })).rejects.toMatchObject({ status: 401 });
  });
});

describe("jwt utils", () => {
  test("signToken/verifyToken round trip keeps id and role", () => {
    const payload = verifyToken(signToken({ id: 5, role: "ADMIN" }));
    expect(payload).toMatchObject({ sub: 5, role: "ADMIN" });
  });

  test("verifyToken rejects a tampered token", () => {
    const token = signToken({ id: 5, role: "MEMBER" });
    expect(() => verifyToken(token.slice(0, -2) + "xx")).toThrow();
  });
});

describe("auth validators", () => {
  test("signup normalizes email and trims name", () => {
    const out = authValidator.signup.parse({ name: "  Ann  ", email: "  ANN@Test.COM ", password: "Password123" });
    expect(out).toMatchObject({ name: "Ann", email: "ann@test.com" });
  });

  test("signup rejects short password and bad email", () => {
    const res = authValidator.signup.safeParse({ name: "Ann", email: "nope", password: "123" });
    expect(res.success).toBe(false);
    expect(res.error.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["email", "password"]));
  });
});