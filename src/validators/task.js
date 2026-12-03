const { z } = require("zod");
const { id, pagination } = require("./common");

const STATUS = ["TODO", "IN_PROGRESS", "DONE"];
const PRIORITY = ["LOW", "MEDIUM", "HIGH"];

const projectParam = z.object({ projectId: id });
const idParams = z.object({ projectId: id, taskId: id });

const create = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullish(),
  status: z.enum(STATUS).default("TODO"),
  priority: z.enum(PRIORITY).default("MEDIUM"),
  due_date: z.coerce.date({ error: "Invalid date" }).nullish(),
  assigned_to: id.nullish(),
});

const update = create
  .omit({ status: true, priority: true })
  .extend({ status: z.enum(STATUS), priority: z.enum(PRIORITY) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "At least one field is required");

const listShape = {
  ...pagination,
  status: z.enum(STATUS).optional(),
  priority: z.enum(PRIORITY).optional(),
  due_from: z.coerce.date({ error: "Invalid date" }).optional(),
  due_to: z.coerce.date({ error: "Invalid date" }).optional(),
  search: z.string().trim().optional(),
};

const dueRangeIsValid = [
  (q) => !q.due_from || !q.due_to || q.due_from <= q.due_to,
  { message: "due_from must be before due_to", path: ["due_from"] },
];

// Tasks of one project: GET /projects/:projectId/tasks
const list = z.object(listShape).refine(...dueRangeIsValid);

// Tasks across every project the user can see: GET /tasks (optionally narrowed to one project)
const listAll = z.object({ ...listShape, project_id: id.optional() }).refine(...dueRangeIsValid);

module.exports = { projectParam, idParams, create, update, list, listAll };