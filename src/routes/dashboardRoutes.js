const { Router } = require("express");
const requireRole = require("../middlewares/requireRole");
const dashboardController = require("../controllers/dashboardController");

const router = Router();

// Any signed-in user: counts for the projects they own.
router.get("/member", dashboardController.member);
// Admins only: counts across the whole organization, plus per-user workload.
router.get("/admin", requireRole("ADMIN"), dashboardController.admin);

module.exports = router;
