// Applies the migrations to the TEST database (DATABASE_URL_TEST), not the main one.
// Usage: npm run db:test:migrate
require("dotenv").config({ quiet: true });
const { execSync } = require("child_process");

const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) {
  console.error("Set DATABASE_URL_TEST in .env first.");
  process.exit(1);
}
if (testUrl === process.env.DATABASE_URL) {
  console.error("DATABASE_URL_TEST must be a different database from DATABASE_URL.");
  process.exit(1);
}

// prisma.config.ts reads DATABASE_URL; dotenv does not override a value that is already set.
execSync("npx prisma migrate deploy", {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: testUrl },
});
