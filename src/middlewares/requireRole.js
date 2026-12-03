const ApiError = require("../utils/ApiError");

// Use after `auth`: requireRole("ADMIN") lets only admins through (403 for everyone else).
module.exports = (...roles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden("You do not have access to this resource"));
  next();
};
