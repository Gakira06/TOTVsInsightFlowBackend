const { v4: uuidv4 } = require("uuid");
const { safeQuery, safeExecute } = require("./oracle.service");

const memoryStore = new Map();

async function createAnalysis({ clientId, consultantId, rawTranscription }) {
  const id = uuidv4();

  const result = await safeExecute(
    `INSERT INTO analyses (id, client_id, consultant_id, status, raw_transcription, created_at)
     VALUES (:id, :clientId, :consultantId, 'RECEIVED', :raw, CURRENT_TIMESTAMP)`,
    { id, clientId, consultantId, raw: rawTranscription },
  );

  if (!result.rowsAffected) {
    memoryStore.set(id, {
      id,
      clientId,
      consultantId,
      status: "RECEIVED",
      rawTranscription,
      createdAt: new Date().toISOString(),
    });
  }

  return { id };
}

async function getAnalysisById(id) {
  const dbResult = await safeQuery(
    `SELECT a.id, a.status, a.client_id, c.company_name as client_name, a.consultant_id,
            u.name as consultant_name, a.executive_summary, a.next_best_action,
            a.talk_ratio_consultant, a.talk_ratio_client, a.created_at,
            a.processing_started_at, a.processing_ended_at
     FROM analyses a
     LEFT JOIN clients c ON c.id = a.client_id
     LEFT JOIN users u ON u.id = a.consultant_id
     WHERE a.id = :id`,
    { id },
  );

  if (dbResult.rows?.length) {
    return dbResult.rows[0];
  }

  return memoryStore.get(id) || null;
}

async function listAnalyses({ page = 1, limit = 10 }) {
  const offset = (page - 1) * limit;
  const dbResult = await safeQuery(
    `SELECT a.id, a.status, a.client_id, c.company_name as client_name,
            a.consultant_id, u.name as consultant_name, a.created_at
     FROM analyses a
     LEFT JOIN clients c ON c.id = a.client_id
     LEFT JOIN users u ON u.id = a.consultant_id
     ORDER BY a.created_at DESC
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { offset, limit },
  );

  if (dbResult.rows?.length) {
    return dbResult.rows;
  }

  return Array.from(memoryStore.values())
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(offset, offset + limit);
}

async function updateAnalysisStatus(id, status, extraFields = {}) {
  const updateBinds = {
    id,
    status,
    executiveSummary: extraFields.executiveSummary || null,
    nextBestAction: extraFields.nextBestAction || null,
    talkRatioConsultant: extraFields.talkRatioConsultant ?? null,
    talkRatioClient: extraFields.talkRatioClient ?? null,
  };

  const result = await safeExecute(
    `UPDATE analyses SET
       status = :status,
       executive_summary = COALESCE(:executiveSummary, executive_summary),
       next_best_action = COALESCE(:nextBestAction, next_best_action),
       talk_ratio_consultant = COALESCE(:talkRatioConsultant, talk_ratio_consultant),
       talk_ratio_client = COALESCE(:talkRatioClient, talk_ratio_client),
       processing_ended_at = CASE WHEN :status = 'COMPLETED' THEN CURRENT_TIMESTAMP ELSE processing_ended_at END
     WHERE id = :id`,
    updateBinds,
  );

  if (!result.rowsAffected) {
    const item = memoryStore.get(id);
    if (item) {
      memoryStore.set(id, { ...item, status, ...extraFields });
      return true;
    }
    return false;
  }

  return true;
}

module.exports = {
  createAnalysis,
  getAnalysisById,
  listAnalyses,
  updateAnalysisStatus,
  memoryStore,
};
