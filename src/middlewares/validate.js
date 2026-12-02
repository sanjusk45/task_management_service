const ApiError = require("../utils/ApiError");

// validate({ body, query, params }) — parsed values land on req.validated
// (Express 5 makes req.query read-only, so we never overwrite it).
module.exports = (schemas) => (req, res, next) => {
  req.validated = req.validated || {};
  for (const part of ["params", "query", "body"]) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join("."),
        message: i.message,
      }));
      return next(ApiError.badRequest("Validation failed", details));
    }
    req.validated[part] = result.data;
  }
  next();
};