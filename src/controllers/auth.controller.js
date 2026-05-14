const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { sendSuccess, sendError } = require("../utils/responseHelper");
const logger = require("../utils/logger");

const demoPasswordHash = bcrypt.hashSync(
  process.env.DEMO_USERS_PASSWORD || "totvs123",
  10,
);

const DEMO_USERS = [
  {
    id: process.env.DEMO_CONSULTANT_ID || "user-1",
    email: (
      process.env.DEMO_CONSULTANT_EMAIL || "consultor@totvs.com.br"
    ).toLowerCase(),
    name: process.env.DEMO_CONSULTANT_NAME || "Ricardo Alves",
    role: "consultant",
    passwordHash: demoPasswordHash,
  },
  {
    id: process.env.DEMO_DIRECTOR_ID || "user-2",
    email: (
      process.env.DEMO_DIRECTOR_EMAIL || "diretor@totvs.com.br"
    ).toLowerCase(),
    name: process.env.DEMO_DIRECTOR_NAME || "Maria Souza",
    role: "director",
    passwordHash: demoPasswordHash,
  },
  {
    id: process.env.DEMO_ADMIN_ID || "user-3",
    email: (process.env.DEMO_ADMIN_EMAIL || "admin@totvs.com.br").toLowerCase(),
    name: process.env.DEMO_ADMIN_NAME || "Admin TOTVS",
    role: "admin",
    passwordHash: demoPasswordHash,
  },
];

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return sendError(res, 400, "E-mail e senha são obrigatórios");

    // Try database first, fall back to demo users
    let user = null;
    try {
      const { query } = require("../config/database");
      const result = await query(
        `SELECT id, email, name, role, password_hash FROM users WHERE email = :email AND active = :active`,
        { email: email.toLowerCase(), active: true },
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
      // Database not available — use demo users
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
