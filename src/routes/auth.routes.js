const router = require("express").Router();
const Joi = require("joi");
const { login } = require("../controllers/auth.controller");
const { validate } = require("../middleware/validate");

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
});

router.post("/login", validate(loginSchema), login);

module.exports = router;
