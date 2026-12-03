const prisma = require("../config/database");

module.exports = {
  findById: (id) => prisma.task.findUnique({ where: { id } }),
  create: (data) => prisma.task.create({ data }),
  update: (id, data) => prisma.task.update({ where: { id }, data }),
  remove: (id) => prisma.task.delete({ where: { id } }),
  async list(where, { skip, take }) {
    const [items, total] = await prisma.$transaction([
      prisma.task.findMany({ where, skip, take, orderBy: [{ created_at: "desc" }, { id: "desc" }] }),
      prisma.task.count({ where }),
    ]);
    return { items, total };
  },
};