const { Router } = require("express");
const validate = require("../middlewares/validate");
const taskValidator = require("../validators/task");
const taskController = require("../controllers/taskController");

// mergeParams lets this router see :projectId from the parent route
const router = Router({ mergeParams: true });

router.get("/", validate({ params: taskValidator.projectParam, query: taskValidator.list }), taskController.list);
router.post("/", validate({ params: taskValidator.projectParam, body: taskValidator.create }), taskController.create);
router.get("/:taskId", validate({ params: taskValidator.idParams }), taskController.get);
router.put("/:taskId", validate({ params: taskValidator.idParams, body: taskValidator.update }), taskController.update);
router.delete("/:taskId", validate({ params: taskValidator.idParams }), taskController.remove);

module.exports = router;