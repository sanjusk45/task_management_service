const prisma = require("../config/database");

module.exports = {
  findById: (id) => prisma.project.findUnique({ where: { id } }),
  create: (data) => prisma.project.create({ data }),
  update: (id, data) => prisma.project.update({ where: { id }, data }),
  remove: (id) => prisma.project.delete({ where: { id } }),
  async list(where, { skip, take }) {
    const [items, total] = await prisma.$transaction([
      prisma.project.findMany({
        where,
        skip,
        take,
        orderBy: { created_at: "desc" },
        include: { _count: { select: { tasks: true } }, owner: { select: { id: true, name: true } } },
      }),
      prisma.project.count({ where }),
    ]);
    return { items, total };
  },
};