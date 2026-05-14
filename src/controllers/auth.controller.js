const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { sendSuccess, sendError } = require("../utils/responseHelper");
const logger = require("../utils/logger");

// In-memory user store for development (replace with Oracle in production)
const DEMO_USERS = [
  {
    id: "user-1",
    email: "consultor@totvs.com.br",
    name: "Ricardo Alves",
    role: "consultant",
    passwordHash: "",
  },
  {
    id: "user-2",
    email: "diretor@totvs.com.br",
    name: "Maria Souza",
    role: "director",
    passwordHash: "",
  },
  {
    id: "user-3",
    email: "admin@totvs.com.br",
    name: "Admin TOTVS",
    role: "admin",
    passwordHash: "",
  },
];

// Initialize demo password hashes
(async () => {
  const hash = await bcrypt.hash("totvs123", 10);
  DEMO_USERS.forEach((u) => {
    u.passwordHash = hash;
  });
})();

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return sendError(res, 400, "E-mail e senha são obrigatórios");

    // Try Oracle first, fall back to demo users
    let user = null;
    try {
      const { query } = require("../config/database");
      const result = await query(
        `SELECT id, email, name, role, password_hash FROM users WHERE email = :email AND active = 1`,
        { email: email.toLowerCase() },
      );
      if (result.rows?.length) {
        const dbUser = result.rows[0];
        const valid = await bcrypt.compare(password, dbUser.PASSWORD_HASH);
        if (!valid) return sendError(res, 401, "Credenciais inválidas");
        user = {
          id: dbUser.ID,
          email: dbUser.EMAIL,
          name: dbUser.NAME,
          role: dbUser.ROLE,
        };
      }
    } catch {
      // Oracle not available — use demo users
      const demoUser = DEMO_USERS.find((u) => u.email === email.toLowerCase());
      if (demoUser) {
        const valid = await bcrypt.compare(password, demoUser.passwordHash);
        if (!valid) return sendError(res, 401, "Credenciais inválidas");
        user = {
          id: demoUser.id,
          email: demoUser.email,
          name: demoUser.name,
          role: demoUser.role,
        };
      }
    }

    if (!user) return sendError(res, 401, "Credenciais inválidas");

    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "8h" },
    );

    logger.info(`[Auth] Login: ${user.email} (${user.role})`);
    return sendSuccess(res, { token, user });
  } catch (err) {
    next(err);
  }
}

module.exports = { login };
