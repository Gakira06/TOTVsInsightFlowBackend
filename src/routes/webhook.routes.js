const router = require("express").Router();
const { n8nCallback } = require("../controllers/webhook.controller");

router.post("/n8n/callback", n8nCallback);

module.exports = router;
