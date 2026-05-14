const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const { generalLimiter } = require("./middleware/rateLimiter");
const errorHandler = require("./middleware/errorHandler");
const logger = require("./utils/logger");

// Routes
const authRoutes = require("./routes/auth.routes");
const clientRoutes = require("./routes/client.routes");
const analysisRoutes = require("./routes/analysis.routes");
const alertRoutes = require("./routes/alert.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const webhookRoutes = require("./routes/webhook.routes");

const app = express();
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

function normalizeOrigin(input) {
  try {
    const parsed = new URL(input);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return input.replace(/\/$/, "");
  }
}

function toHostPattern(pattern) {
  let normalized = pattern.trim().replace(/\/$/, "");
  normalized = normalized.replace(/^https?:\/\//, "");
  return normalized;
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalizedOrigin = normalizeOrigin(origin);

  if (allowedOrigins.includes("*")) return true;
  if (allowedOrigins.map(normalizeOrigin).includes(normalizedOrigin))
    return true;

  const originHost = new URL(normalizedOrigin).hostname;

  return allowedOrigins.some((pattern) => {
    const hostPattern = toHostPattern(pattern);
    if (!hostPattern.startsWith("*.")) return false;
    try {
      return (
        originHost === hostPattern.slice(2) ||
        originHost.endsWith(hostPattern.slice(1))
      );
    } catch {
      return false;
    }
  });
}

// Security
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) return callback(null, true);
      logger.warn(`[CORS] Blocked origin: ${origin || "unknown"}`);
      return callback(new Error("CORS blocked for origin"));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
    credentials: true,
  }),
);

// Rate limiting
app.use(generalLimiter);

// Body parsing
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/analysis", analysisRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/webhook", webhookRoutes);

// 404
app.use((_req, res) => {
  res.status(404).json({ error: "Rota não encontrada" });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
