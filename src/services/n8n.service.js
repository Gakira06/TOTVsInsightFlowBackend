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
      companyName: clientHistory?.companyName ?? null,
      segment: clientHistory?.segment ?? null,
      healthScore: clientHistory?.healthScore ?? null,
      activeProducts: clientHistory?.activeProducts ?? [],
      previousAnalysesCount: clientHistory?.previousAnalysesCount ?? 0,
      openAlertsCount: clientHistory?.openAlertsCount ?? 0,
    },
    callbackUrl: `${process.env.API_BASE_URL}/api/webhook/n8n/callback`,
    callbackSecret: process.env.N8N_CALLBACK_SECRET,
  };

  logger.info(`[n8n] Triggering analysis ${analysisId} for client ${clientId}`);

  // Timeout generoso: no plano free do Render, o serviço do n8n "dorme"
  // após inatividade e pode levar dezenas de segundos para acordar.
  const response = await axios.post(process.env.N8N_WEBHOOK_URL, payload, {
    headers: {
      "Content-Type": "application/json",
      "X-InsightFlow-Secret": process.env.N8N_SECRET,
    },
    timeout: Number(process.env.N8N_TRIGGER_TIMEOUT_MS || 60000),
  });

  return response.data;
}

module.exports = { triggerAnalysis };
