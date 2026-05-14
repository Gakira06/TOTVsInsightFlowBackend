const router = require("express").Router();
const { getById } = require("../controllers/client.controller");
const { authMiddleware } = require("../middleware/auth");

router.get("/:id", authMiddleware, getById);

module.exports = router;
