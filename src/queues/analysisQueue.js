const { Queue } = require("bullmq");
const redis = require("../config/redis");

const queueName = "analysis";

let analysisQueue = null;

function getQueue() {
  if (analysisQueue) return analysisQueue;
  if (!redis) return null;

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

  return analysisQueue;
}

async function enqueueAnalysis(payload) {
  const queue = getQueue();
  if (!queue) {
    return { queued: false, fallback: true };
  }

  await queue.add("process-analysis", payload);
  return { queued: true, fallback: false };
}

module.exports = {
  queueName,
  getQueue,
  enqueueAnalysis,
};
