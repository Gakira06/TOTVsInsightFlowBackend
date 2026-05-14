const rateLimit = require("express-rate-limit");
const { ipKeyGenerator } = require("express-rate-limit");

const generalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Muitas requisições. Tente novamente em 1 minuto." },
});

const analysisLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Limite de análises atingido. Tente novamente em 1 minuto.",
  },
});

module.exports = { generalLimiter, analysisLimiter };
