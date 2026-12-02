const ApiError = require("../utils/ApiError");
const { verifyToken } = require("../utils/jwt");

module.exports = function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return next(ApiError.unauthorized("Missing or malformed Authorization header"));
  }
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    next(ApiError.unauthorized(err.name === "TokenExpiredError" ? "Token expired" : "Invalid token"));
  }
};