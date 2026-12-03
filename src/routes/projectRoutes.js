const { Router } = require("express");
const validate = require("../middlewares/validate");
const projectValidator = require("../validators/project");
const projectController = require("../controllers/projectController");
const taskRoutes = require("./taskRoutes");

const router = Router();

router.get("/", validate({ query: projectValidator.list }), projectController.list);
router.post("/", validate({ body: projectValidator.create }), projectController.create);
router.get("/:projectId", validate({ params: projectValidator.idParam }), projectController.get);
router.put(
  "/:projectId",
  validate({ params: projectValidator.idParam, body: projectValidator.update }),
  projectController.update
);
router.delete("/:projectId", validate({ params: projectValidator.idParam }), projectController.remove);

// Tasks live inside a project: /api/projects/:projectId/tasks
router.use("/:projectId/tasks", taskRoutes);

module.exports = router;