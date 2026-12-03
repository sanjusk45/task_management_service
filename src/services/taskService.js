const ApiError = require("../utils/ApiError");
const tasks = require("../repositories/taskRepository");
const users = require("../repositories/userRepository");
const projectService = require("./projectService");

async function assertAssigneeExists(userId) {
  if (userId == null) return;
  if (!(await users.findById(userId))) throw ApiError.badRequest("assigned_to user does not exist");
}

// The project check comes first, so a task of someone else's project is always 404.
async function getTaskInProject(user, projectId, taskId) {
  await projectService.getAccessibleProject(user, projectId);
  const task = await tasks.findById(taskId);
  if (!task || task.project_id !== projectId) throw ApiError.notFound("Task not found");
  return task;
}

// Builds the Prisma `where` for list queries. Exported for unit testing.
function buildTaskFilter(projectId, q = {}) {
  const where = { project_id: projectId };
  if (q.status) where.status = q.status;
  if (q.priority) where.priority = q.priority;
  if (q.due_from || q.due_to) {
    where.due_date = {};
    if (q.due_from) where.due_date.gte = q.due_from;
    if (q.due_to) where.due_date.lte = q.due_to;
  }
  if (q.search) where.title = { contains: q.search, mode: "insensitive" };
  return where;
}

async function list(user, projectId, query) {
  await projectService.getAccessibleProject(user, projectId);
  const { page, limit } = query;
  const { items, total } = await tasks.list(buildTaskFilter(projectId, query), {
    skip: (page - 1) * limit,
    take: limit,
  });
  return { data: items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function create(user, projectId, data) {
  await projectService.getAccessibleProject(user, projectId);
  await assertAssigneeExists(data.assigned_to);
  return tasks.create({
    project_id: projectId,
    title: data.title,
    description: data.description ?? null,
    status: data.status,
    priority: data.priority,
    due_date: data.due_date ?? null,
    assigned_to: data.assigned_to ?? null,
  });
}

const get = (user, projectId, taskId) => getTaskInProject(user, projectId, taskId);

async function update(user, projectId, taskId, data) {
  await getTaskInProject(user, projectId, taskId);
  if ("assigned_to" in data) await assertAssigneeExists(data.assigned_to);
  return tasks.update(taskId, data);
}

async function remove(user, projectId, taskId) {
  await getTaskInProject(user, projectId, taskId);
  await tasks.remove(taskId);
}

module.exports = { buildTaskFilter, list, create, get, update, remove };