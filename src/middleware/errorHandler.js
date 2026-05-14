const logger = require("../utils/logger");

module.exports = (err, req, res, next) => {
  logger.error({
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  if (err.name === "ValidationError") {
    return res
      .status(400)
      .json({ error: "Dados inválidos", details: err.details });
  }

  if (err.name === "UnauthorizedError") {
    return res.status(401).json({ error: "Não autorizado" });
  }

  return res.status(500).json({
    error: "Erro interno do servidor",
    ...(process.env.NODE_ENV === "development" && { message: err.message }),
  });
};
