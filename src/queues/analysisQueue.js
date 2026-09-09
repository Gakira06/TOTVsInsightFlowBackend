const { Queue } = require("bullmq");
const redis = require("../config/redis");
const logger = require("../utils/logger");

const queueName = "analysis";

let analysisQueue = null;
let queueUnavailable = false;

function getQueue() {
  if (analysisQueue) return analysisQueue;
  if (!redis || queueUnavailable) return null;

  try {
    analysisQueue = new Queue(queueName, {
      connection: redis,
      defaultJobOptions: {
        attempts: 3,
        removeOnComplete: 100,
        removeOnFail: 100,
        backoff: {
          type: "exponential",
          delay: 1000,
        },
      },
    });
    // A conexão do BullMQ falha de forma assíncrona quando o Redis está
    // indisponível; sem este handler o processo registra uma rejeição não
    // tratada mesmo com o fallback funcionando corretamente.
    analysisQueue.on("error", (err) => {
      queueUnavailable = true;
      logger.warn(`[Queue] Redis indisponível para a fila: ${err.message}`);
    });
  } catch (err) {
    logger.warn(`[Queue] Não foi possível inicializar a fila: ${err.message}`);
    analysisQueue = null;
    queueUnavailable = true;
  }

  return analysisQueue;
}

async function enqueueAnalysis(payload) {
  const queue = getQueue();
  if (!queue) {
    return { queued: false, fallback: true };
  }

  // O client IORedis é criado com lazyConnect e pode existir como objeto
  // mesmo sem uma conexão ativa — só descobrimos se o Redis está realmente
  // acessível ao tentar usá-lo. Se falhar, degrada para o fluxo síncrono
  // em vez de derrubar a submissão da análise com erro 500.
  try {
    await queue.add("process-analysis", payload);
    return { queued: true, fallback: false };
  } catch (err) {
    return { queued: false, fallback: true, error: err.message };
  }
}

module.exports = {
  queueName,
  getQueue,
  enqueueAnalysis,
};
