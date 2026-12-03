const prisma = require("../config/database");

const OPEN = { not: "DONE" };
const taskWithProject = { project: { select: { id: true, name: true } } };

module.exports = {
  // [{ status, _count: { _all } }]
  countByStatus: (taskWhere) =>
    prisma.task.groupBy({ by: ["status"], where: taskWhere, _count: { _all: true } }),

  // [{ project_id, status, _count: { _all } }]
  countByProjectAndStatus: (taskWhere) =>
    prisma.task.groupBy({ by: ["project_id", "status"], where: taskWhere, _count: { _all: true } }),

  countOverdue: (taskWhere, now) =>
    prisma.task.count({ where: { ...taskWhere, status: OPEN, due_date: { lt: now } } }),

  overdueTasks: (taskWhere, now, take) =>
    prisma.task.findMany({
      where: { ...taskWhere, status: OPEN, due_date: { lt: now } },
      orderBy: { due_date: "asc" },
      take,
      include: taskWithProject,
    }),

  upcomingTasks: (taskWhere, now, take) =>
    prisma.task.findMany({
      where: { ...taskWhere, status: OPEN, due_date: { gte: now } },
      orderBy: { due_date: "asc" },
      take,
      include: taskWithProject,
    }),

  // Tasks created or finished since `since`, for the activity chart.
  recentActivity: (taskWhere, since) =>
    prisma.task.findMany({
      where: { ...taskWhere, OR: [{ created_at: { gte: since } }, { status: "DONE", updated_at: { gte: since } }] },
      select: { created_at: true, updated_at: true, status: true },
    }),

  countProjects: (projectWhere) => prisma.project.count({ where: projectWhere }),

  recentProjects: (projectWhere, take) =>
    prisma.project.findMany({
      where: projectWhere,
      orderBy: { created_at: "desc" },
      take,
      select: { id: true, name: true, owner_id: true },
    }),

  allProjectOwners: () => prisma.project.findMany({ select: { id: true, owner_id: true } }),

  countUsersByRole: () => prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),

  allUsers: () =>
    prisma.user.findMany({
      orderBy: { created_at: "asc" },
      select: { id: true, name: true, email: true, role: true, created_at: true },
    }),
};
