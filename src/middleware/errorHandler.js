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

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      error:
        "Arquivo/transcrição excede o tamanho máximo permitido pelo servidor.",
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "JSON inválido no corpo da requisição" });
  }

  return res.status(500).json({
    error: "Erro interno do servidor",
    ...(process.env.NODE_ENV === "development" && { message: err.message }),
  });
};
