const ApiError = require("../utils/ApiError");

const notFound = (req, res, next) => next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: { message: "Invalid JSON body" } });
  }
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { message: err.message, details: err.details } });
  }
  if (err.code === "P2002") {
    return res.status(409).json({ error: { message: "Resource already exists" } });
  }
  if (err.code === "P2003") {
    // A project's owner_id points to a user that no longer exists: the token is stale.
    if (err.meta?.modelName === "Project") {
      return res.status(401).json({ error: { message: "Account no longer exists. Please log in again" } });
    }
    return res.status(400).json({ error: { message: "Invalid reference to a related record" } });
  }
  if (err.code === "P2025") {
    return res.status(404).json({ error: { message: "Resource not found" } });
  }
  console.error(err);
  res.status(500).json({ error: { message: "Internal server error" } });
};

module.exports = { notFound, errorHandler };