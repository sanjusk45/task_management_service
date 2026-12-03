// Tests wipe tables, so they must NEVER run against your real database.
require("dotenv").config({ quiet: true });

const mainUrl = process.env.DATABASE_URL;
const testUrl = process.env.DATABASE_URL_TEST;

if (!testUrl) {
  throw new Error("Set DATABASE_URL_TEST (a separate database) before running tests");
}
if (testUrl === mainUrl) {
  throw new Error("DATABASE_URL_TEST is the same as DATABASE_URL. Tests would wipe your real data. Use a separate database.");
}
const dbName = decodeURIComponent(new URL(testUrl).pathname.replace("/", ""));
if (!dbName.toLowerCase().includes("test")) {
  throw new Error(`Test database name must contain "test" (got "${dbName}"). Refusing to run.`);
}

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testUrl;