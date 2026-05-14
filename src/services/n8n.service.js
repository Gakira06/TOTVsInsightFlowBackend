const axios = require("axios");
const logger = require("../utils/logger");

async function triggerAnalysis({
  analysisId,
  clientId,
  sanitizedText,
  clientHistory,
}) {
  if (!process.env.N8N_WEBHOOK_URL) {
    logger.warn("[n8n] N8N_WEBHOOK_URL not configured — skipping trigger");
    return { skipped: true };
  }

  const payload = {
    analysisId,
    clientId,
    text: sanitizedText,
    clientHistory: {
      activeProducts: clientHistory?.activeProducts,
      healthScore: clientHistory?.healthScore,
      segment: clientHistory?.segment,
    },
    callbackUrl: `${process.env.API_BASE_URL}/api/webhook/n8n/callback`,
    callbackSecret: process.env.N8N_CALLBACK_SECRET,
  };

  logger.info(`[n8n] Triggering analysis ${analysisId} for client ${clientId}`);

  const response = await axios.post(process.env.N8N_WEBHOOK_URL, payload, {
    headers: {
      "Content-Type": "application/json",
      "X-InsightFlow-Secret": process.env.N8N_SECRET,
    },
    timeout: 10000,
  });

  return response.data;
}

module.exports = { triggerAnalysis };
