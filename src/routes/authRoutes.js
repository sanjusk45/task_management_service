const { Router } = require("express");
const auth = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const authValidator = require("../validators/auth");
const authController = require("../controllers/authController");

const router = Router();

router.post("/signup", validate({ body: authValidator.signup }), authController.signup);
router.post("/login", validate({ body: authValidator.login }), authController.login);
router.get("/me", auth, authController.me);

module.exports = router;