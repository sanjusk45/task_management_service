const express = require("express");
const cors = require("cors");
const env = require("./config/env");
const routes = require("./routes");
const requestLogger = require("./middlewares/requestLogger");
const { notFound, errorHandler } = require("./middlewares/errorHandler");

const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: "100kb" }));
app.use(requestLogger);
app.use("/api", routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;