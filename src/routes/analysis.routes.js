const router = require("express").Router();
const Joi = require("joi");
const {
  submit,
  getById,
  getAll,
} = require("../controllers/analysis.controller");
const { authMiddleware } = require("../middleware/auth");
const { analysisLimiter } = require("../middleware/rateLimiter");
const { validate } = require("../middleware/validate");

const submitSchema = Joi.object({
  clientId: Joi.string().trim().min(1).required(),
  transcriptionText: Joi.string().min(100).max(200000).required(),
});

const listQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional(),
  consultantId: Joi.string().optional(),
  clientId: Joi.string().optional(),
  startDate: Joi.string().optional(),
  endDate: Joi.string().optional(),
});

router.post(
  "/",
  authMiddleware,
  analysisLimiter,
  validate(submitSchema),
  submit,
);
router.get("/", authMiddleware, validate(listQuerySchema, "query"), getAll);
router.get("/:id", authMiddleware, getById);

module.exports = router;
