const router = require("express").Router();
const Joi = require("joi");
const { getAll, resolve } = require("../controllers/alert.controller");
const { authMiddleware } = require("../middleware/auth");
const { validate } = require("../middleware/validate");

const alertQuerySchema = Joi.object({
  status: Joi.string().valid("OPEN", "RESOLVED", "IGNORED").optional(),
  type: Joi.string()
    .valid("CHURN_RISK", "UPSELL_OPPORTUNITY", "COMPETITOR_MENTIONED")
    .optional(),
  severity: Joi.number().integer().min(1).max(5).optional(),
});

const resolveSchema = Joi.object({
  status: Joi.string().valid("RESOLVED", "IGNORED").required(),
});

router.get("/", authMiddleware, validate(alertQuerySchema, "query"), getAll);
router.patch("/:id", authMiddleware, validate(resolveSchema), resolve);

module.exports = router;
