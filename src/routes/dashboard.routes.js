const router = require("express").Router();
const {
  getKpis,
  getConsultantsRanking,
} = require("../controllers/dashboard.controller");
const { authMiddleware } = require("../middleware/auth");

router.get("/kpis", authMiddleware, getKpis);
router.get("/consultants-ranking", authMiddleware, getConsultantsRanking);

module.exports = router;
