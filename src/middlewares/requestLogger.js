const env = require("../config/env");

// Prints one line per request in the terminal: METHOD /path STATUS time
module.exports = function requestLogger(req, res, next) {
  if (env.nodeEnv === "test") return next();
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(`${new Date().toISOString()}  ${req.method} ${req.originalUrl}  ${res.statusCode}  ${ms}ms`);
  });
  next();
};