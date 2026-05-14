const { WebSocketServer } = require("ws");
const logger = require("../utils/logger");

const clients = new Map(); // userId → ws

function init(server) {
  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws) => {
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "auth" && msg.userId) {
          clients.set(msg.userId, ws);
          logger.debug(`[WS] User ${msg.userId} authenticated`);
        }
      } catch {}
    });

    ws.on("close", () => {
      clients.forEach((client, userId) => {
        if (client === ws) {
          clients.delete(userId);
          logger.debug(`[WS] User ${userId} disconnected`);
        }
      });
    });

    ws.on("error", (err) => {
      logger.warn("[WS] Client error:", err.message);
    });
  });

  logger.info("[WS] WebSocket server initialized");
  return wss;
}

function notify(userId, payload) {
  const ws = clients.get(userId);
  if (ws && ws.readyState === 1 /* OPEN */) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(payload) {
  clients.forEach((ws) => {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  });
}

module.exports = { init, notify, broadcast };
