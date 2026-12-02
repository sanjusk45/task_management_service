const { z } = require("zod");

const id = z.coerce.number().int().positive();

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

module.exports = { id, pagination };