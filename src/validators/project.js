const { z } = require("zod");
const { id, pagination } = require("./common");

const idParam = z.object({ projectId: id });

const create = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000).nullish(),
});

const update = create
  .partial()
  .refine((v) => Object.keys(v).length > 0, "At least one field is required");

const list = z.object({
  ...pagination,
  search: z.string().trim().optional(),
});

module.exports = { idParam, create, update, list };