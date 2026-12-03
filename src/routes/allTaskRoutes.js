const { Router } = require("express");
const validate = require("../middlewares/validate");
const taskValidator = require("../validators/task");
const taskController = require("../controllers/taskController");

// Tasks across all of the user's projects (admins: all projects).
const router = Router();

router.get("/", validate({ query: taskValidator.listAll }), taskController.listAll);

module.exports = router;
