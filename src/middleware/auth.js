const jwt = require("jsonwebtoken");
const { sendError } = require("../utils/responseHelper");

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return sendError(res, 401, "Token de autenticação não fornecido");
  }

  const token = header.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, name, email, role }
    next();
  } catch {
    return sendError(res, 401, "Token inválido ou expirado");
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return sendError(res, 401, "Não autenticado");
    if (!roles.includes(req.user.role)) {
      return sendError(res, 403, "Acesso não autorizado para este perfil");
    }
    next();
  };
}

module.exports = { authMiddleware, requireRole };
