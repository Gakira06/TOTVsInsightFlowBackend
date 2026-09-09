require("dotenv").config();

const http = require("http");
const app = require("./app");
const websocketService = require("./services/websocket.service");
const { createAnalysisWorker } = require("./queues/analysisWorker");
const logger = require("./utils/logger");

const PORT = process.env.PORT || 3001;

process.on("unhandledRejection", (reason) => {
  logger.error(`[Process] Unhandled rejection: ${reason?.message || reason}`);
});
process.on("uncaughtException", (err) => {
  logger.error(`[Process] Uncaught exception: ${err.message}`);
});

async function start() {
  // Try to init PostgreSQL pool (optional)
  try {
    const { initPool, isConnected } = require("./config/database");
    await initPool();
    const dbReady = await isConnected();
    if (dbReady) {
      logger.info("[DB] PostgreSQL pool initialized");
    } else {
      logger.warn("[DB] PostgreSQL not connected — running without database");
    }
  } catch (err) {
    logger.warn(
      `[DB] PostgreSQL not available — running without database: ${err.message}`,
    );
  }

  // Try to connect to Redis (optional)
  try {
    const redis = require("./config/redis");
    if (!redis) {
      throw new Error("Redis client not initialized");
    }
    await redis.ping();
    logger.info("[Redis] Connected");

    createAnalysisWorker();
    logger.info("[Queue] Analysis worker initialized");
  } catch (err) {
    try {
      const redis = require("./config/redis");
      if (redis && typeof redis.disconnect === "function") {
        redis.disconnect();
      }
    } catch {
      // no-op
    }
    logger.warn(
      `[Redis] Not available — running without cache/queue: ${err.message}`,
    );
  }

  const server = http.createServer(app);

  // WebSocket
  websocketService.init(server);

  server.listen(PORT, () => {
    logger.info(`[Server] InsightFlow backend running on port ${PORT}`);
    logger.info(
      `[Server] Environment: ${process.env.NODE_ENV || "development"}`,
    );
    logger.info(
      `[Server] CORS origin: ${process.env.CORS_ORIGIN || "http://localhost:5173"}`,
    );
  });

  // Graceful shutdown
  const shutdown = async (signal) => {
    logger.info(`[Server] ${signal} received — shutting down gracefully`);
    server.close(async () => {
      try {
        const { closePool } = require("./config/database");
        await closePool();
      } catch {
        // no-op
      }
      logger.info("[Server] HTTP server closed");
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((err) => {
  logger.error(`[Server] Fatal error: ${err.message}`);
  process.exit(1);
});
