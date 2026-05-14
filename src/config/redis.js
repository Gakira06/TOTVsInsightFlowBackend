const IORedis = require("ioredis");

let redis = null;

function getRedis() {
  if (!redis) {
    try {
      redis = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
        maxRetriesPerRequest: 1,
        lazyConnect: true,
        enableOfflineQueue: false,
        connectTimeout: 1000,
        retryStrategy: () => null,
      });
      redis.on("error", (err) => {
        console.warn("[Redis] Connection error:", err?.message || "unknown");
      });
      redis.on("connect", () => console.log("[Redis] Connected"));
    } catch (err) {
      console.warn("[Redis] Failed to init:", err.message);
    }
  }
  return redis;
}

async function isConnected() {
  try {
    const r = getRedis();
    await r.ping();
    return true;
  } catch {
    return false;
  }
}

module.exports = getRedis();
module.exports.isConnected = isConnected;
