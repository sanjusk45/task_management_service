const ApiError = require("../utils/ApiError");
const projects = require("../repositories/projectRepository");

const isAdmin = (user) => user.role === "ADMIN";

// Projects are private: a non-owner gets 404 (not 403) so IDs can't be probed.
async function getAccessibleProject(user, projectId) {
  const project = await projects.findById(projectId);
  if (!project || (!isAdmin(user) && project.owner_id !== user.id)) {
    throw ApiError.notFound("Project not found");
  }
  return project;
}

const accessibleWhere = (user) => (isAdmin(user) ? {} : { owner_id: user.id });

async function list(user, { page, limit, search }) {
  const where = { ...accessibleWhere(user) };
  if (search) where.name = { contains: search, mode: "insensitive" };
  const { items, total } = await projects.list(where, { skip: (page - 1) * limit, take: limit });
  return { data: items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

const create = (user, { name, description }) =>
  projects.create({ name, description: description ?? null, owner_id: user.id });

async function get(user, projectId) {
  return getAccessibleProject(user, projectId);
}

async function update(user, projectId, data) {
  await getAccessibleProject(user, projectId);
  return projects.update(projectId, data);
}

async function remove(user, projectId) {
  await getAccessibleProject(user, projectId);
  await projects.remove(projectId);
}

module.exports = { getAccessibleProject, accessibleWhere, list, create, get, update, remove };