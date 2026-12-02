// Tests never touch the dev database: integration tests need DATABASE_URL_TEST.
require("dotenv").config({ quiet: true });
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.NODE_ENV = "test";
if (!process.env.DATABASE_URL_TEST) {
  throw new Error("Set DATABASE_URL_TEST (a separate database) before running tests");
}
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;