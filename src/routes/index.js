const { Router } = require("express");
const auth = require("../middlewares/auth");
const authRoutes = require("./authRoutes");
const projectRoutes = require("./projectRoutes");
const dashboardRoutes = require("./dashboardRoutes");
const allTaskRoutes = require("./allTaskRoutes");

const router = Router();

router.get("/", (req, res) =>
  res.json({ name: "Task Management API", status: "running", docs: "See README.md and docs/API.md" })
);
router.get("/health", (req, res) => res.json({ status: "ok" }));

router.use("/auth", authRoutes);

// Everything below requires a valid JWT
router.use("/projects", auth, projectRoutes);
router.use("/tasks", auth, allTaskRoutes);
router.use("/dashboard", auth, dashboardRoutes);

module.exports = router;