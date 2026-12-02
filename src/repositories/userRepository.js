const prisma = require("../config/database");

const publicSelect = { id: true, name: true, email: true, role: true, created_at: true };

module.exports = {
  publicSelect,
  findByEmail: (email) => prisma.user.findUnique({ where: { email } }),
  findById: (id) => prisma.user.findUnique({ where: { id }, select: publicSelect }),
  create: (data) => prisma.user.create({ data, select: publicSelect }),
};