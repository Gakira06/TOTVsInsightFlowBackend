const { Worker } = require("bullmq");
const redis = require("../config/redis");
const logger = require("../utils/logger");
const sanitizerService = require("../services/sanitizer.service");
const n8nService = require("../services/n8n.service");
const websocketService = require("../services/websocket.service");
const { updateAnalysisStatus } = require("../services/analysis.service");

function createAnalysisWorker() {
  if (!redis) {
    logger.warn("[Queue] Redis unavailable: worker disabled");
    return null;
  }

  const worker = new Worker(
    "analysis",
    async (job) => {
      const { analysisId, clientId, transcriptionText, consultantId } =
        job.data;

      websocketService.notify(consultantId, {
        analysisId,
        step: "SANITIZING",
        status: "in_progress",
      });
      const { sanitizedText } = sanitizerService.sanitize(transcriptionText);

      websocketService.notify(consultantId, {
        analysisId,
        step: "ORCHESTRATING",
        status: "in_progress",
      });
      await n8nService.triggerAnalysis({
        analysisId,
        clientId,
        sanitizedText,
        clientHistory: {},
      });

      await updateAnalysisStatus(analysisId, "ANALYZING");
      websocketService.notify(consultantId, {
        analysisId,
        step: "ANALYZING",
        status: "in_progress",
      });

      return { ok: true };
    },
    { connection: redis },
  );

  worker.on("completed", (job) => {
    logger.info(`[Queue] Job completed: ${job.id}`);
  });

  worker.on("failed", async (job, err) => {
    logger.error(`[Queue] Job failed: ${job?.id} - ${err.message}`);
    const analysisId = job?.data?.analysisId;
    const consultantId = job?.data?.consultantId;
    if (analysisId) await updateAnalysisStatus(analysisId, "ERROR");
    if (consultantId) {
      websocketService.notify(consultantId, {
        analysisId,
        step: "ERROR",
        status: "failed",
      });
    }
  });

  return worker;
}

module.exports = {
  createAnalysisWorker,
};
