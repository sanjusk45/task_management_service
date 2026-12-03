const prisma = require("../config/database");

module.exports = {
  findById: (id) => prisma.task.findUnique({ where: { id } }),
  create: (data) => prisma.task.create({ data }),
  update: (id, data) => prisma.task.update({ where: { id }, data }),
  remove: (id) => prisma.task.delete({ where: { id } }),
  // `include` is optional, e.g. { project: { select: { id: true, name: true } } }
  async list(where, { skip, take, include }) {
    const [items, total] = await prisma.$transaction([
      prisma.task.findMany({ where, skip, take, include, orderBy: [{ created_at: "desc" }, { id: "desc" }] }),
      prisma.task.count({ where }),
    ]);
    return { items, total };
  },
};