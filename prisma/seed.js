require("dotenv").config({ quiet: true });

const bcrypt = require("bcryptjs");
const { PrismaClient } = require("../src/generated/prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

async function seedAdmin() {
  const name = process.env.ADMIN_NAME;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error("ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD are required in .env");
  }
  if (password.length < 8) {
    throw new Error("Admin password must contain at least 8 characters");
  }

  const password_hash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: { name, email, password_hash, role: "ADMIN" },
    select: { id: true, name: true, email: true, role: true },
  });

  console.log("Admin account created/verified:", admin);
  return admin;
}

// Sample data for reviewers. Safe to re-run: users are upserted, and a project's
// tasks are only created when the project did not exist yet.
async function seedSampleData() {
  const password = process.env.SEED_USER_PASSWORD || "Password123";
  const password_hash = await bcrypt.hash(password, 10);

  const upsertUser = (name, email) =>
    prisma.user.upsert({
      where: { email },
      update: {},
      create: { name, email, password_hash, role: "MEMBER" },
    });

  const alice = await upsertUser("Alice Member", "alice@example.com");
  const bob = await upsertUser("Bob Member", "bob@example.com");

  const ensureProject = async (owner, name, description, tasks) => {
    const existing = await prisma.project.findFirst({ where: { owner_id: owner.id, name } });
    if (existing) return;
    const project = await prisma.project.create({ data: { name, description, owner_id: owner.id } });
    await prisma.task.createMany({ data: tasks.map((t) => ({ ...t, project_id: project.id })) });
  };

  await ensureProject(alice, "Website Redesign", "Refresh the marketing site", [
    { title: "Design homepage", status: "DONE", priority: "HIGH", due_date: daysFromNow(-5), assigned_to: alice.id },
    { title: "Build pricing page", status: "IN_PROGRESS", priority: "MEDIUM", due_date: daysFromNow(3), assigned_to: alice.id },
    { title: "Fix navbar bug", description: "Overlaps on mobile", status: "TODO", priority: "HIGH", due_date: daysFromNow(-2), assigned_to: bob.id },
    { title: "Write launch blog post", status: "TODO", priority: "LOW", due_date: daysFromNow(10) },
  ]);

  await ensureProject(bob, "Mobile App", "Ship v1 of the mobile app", [
    { title: "Set up CI", status: "DONE", priority: "MEDIUM", due_date: daysFromNow(-7), assigned_to: bob.id },
    { title: "Login screen", status: "IN_PROGRESS", priority: "HIGH", due_date: daysFromNow(1), assigned_to: bob.id },
    { title: "Push notifications", status: "TODO", priority: "MEDIUM", due_date: daysFromNow(14) },
  ]);

  console.log(`Sample data ready. Member logins: alice@example.com / bob@example.com (password: ${password})`);
}

async function main() {
  await seedAdmin();
  if (process.env.SEED_SAMPLE_DATA !== "false") {
    await seedSampleData();
  }
}

main()
  .catch((error) => {
    console.error("Seed error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });