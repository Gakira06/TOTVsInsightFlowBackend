const { v4: uuidv4 } = require("uuid");
const { sendSuccess, sendError } = require("../utils/responseHelper");
const sanitizerService = require("../services/sanitizer.service");
const n8nService = require("../services/n8n.service");
const websocketService = require("../services/websocket.service");
const clientService = require("../services/client.service");
const auditLogService = require("../services/auditLog.service");
const { enqueueAnalysis } = require("../queues/analysisQueue");
const logger = require("../utils/logger");

// In-memory store for dev (replace with Oracle in production)
const analysesStore = new Map();

async function submit(req, res, next) {
  try {
    const { clientId, transcriptionText } = req.body;
    if (!clientId) return sendError(res, 400, "clientId é obrigatório");
    if (!transcriptionText || transcriptionText.length < 100)
      return sendError(
        res,
        400,
        "transcriptionText deve ter pelo menos 100 caracteres",
      );
    if (transcriptionText.length > 200000)
      return sendError(
        res,
        400,
        "transcriptionText excede o limite de 200.000 caracteres",
      );

    const analysisId = uuidv4();
    const consultantId = req.user.id;

    // Try Oracle
    try {
      const { query } = require("../config/database");
      await query(
        `INSERT INTO analyses (id, client_id, consultant_id, status, raw_transcription, created_at)
         VALUES (:id, :clientId, :consultantId, 'RECEIVED', :rawText, CURRENT_TIMESTAMP)`,
        { id: analysisId, clientId, consultantId, rawText: transcriptionText },
      );
    } catch {
      // Oracle not available — use in-memory
      analysesStore.set(analysisId, {
        id: analysisId,
        clientId,
        consultantId,
        status: "RECEIVED",
        rawTranscription: transcriptionText,
        createdAt: new Date().toISOString(),
      });
    }

    const queueResult = await enqueueAnalysis({
      analysisId,
      clientId,
      transcriptionText,
      consultantId,
    });

    // Fallback to in-process async flow when queue is unavailable
    if (queueResult.fallback) {
      setImmediate(async () => {
        try {
          const { sanitizedText, removedTypes } =
            sanitizerService.sanitize(transcriptionText);
          websocketService.notify(consultantId, {
            analysisId,
            step: "SANITIZING",
            status: "in_progress",
          });

          if (removedTypes.length > 0) {
            logger.info(
              `[LGPD] Analysis ${analysisId}: removed types ${removedTypes.join(", ")}`,
            );
          }

          await auditLogService.recordSanitizationAudit({
            analysisId,
            userId: consultantId,
            rawText: transcriptionText,
            sanitizedText,
            removedTypes,
          });

          // Lookup relacional obrigatório do histórico do cliente antes de
          // enviar a carga ao n8n (evita sugestões redundantes de produtos
          // já contratados pela conta).
          const clientHistory = await clientService.getClientHistory(clientId);

          websocketService.notify(consultantId, {
            analysisId,
            step: "ORCHESTRATING",
            status: "in_progress",
          });

          try {
            await n8nService.triggerAnalysis({
              analysisId,
              clientId,
              sanitizedText,
              clientHistory,
            });
          } catch (n8nErr) {
            logger.error(`[n8n] Trigger failed: ${n8nErr.message}`);
            // Nunca finge sucesso: se o n8n não pôde ser acionado, a análise
            // fica com erro real em vez de "concluída" sem nenhum resultado.
            const errorMessage =
              "Não foi possível acionar o orquestrador de IA (n8n). Verifique a configuração de N8N_WEBHOOK_URL.";
            const stored = analysesStore.get(analysisId);
            if (stored) {
              stored.status = "ERROR";
              stored.errorMessage = errorMessage;
            }
            websocketService.notify(consultantId, {
              analysisId,
              step: "ERROR",
              status: "failed",
              errorMessage,
            });
          }
        } catch (err) {
          logger.error(`[Analysis] Processing error: ${err.message}`);
          const stored = analysesStore.get(analysisId);
          if (stored) {
            stored.status = "ERROR";
            stored.errorMessage = err.message;
          }
          websocketService.notify(consultantId, {
            analysisId,
            step: "ERROR",
            status: "failed",
            errorMessage: err.message,
          });
        }
      });
    }

    return sendSuccess(
      res,
      { analysisId, status: "RECEIVED", message: "Análise em processamento" },
      202,
    );
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const { id } = req.params;

    try {
      const { query } = require("../config/database");
      const result = await query(
        `SELECT a.*, c.company_name, u.name as consultant_name
         FROM analyses a
         JOIN clients c ON c.id = a.client_id
         JOIN users u ON u.id = a.consultant_id
         WHERE a.id = :id`,
        { id },
      );
      if (result.rows?.length) {
        const r = result.rows[0];
        // Fetch related data
        const alerts = await query(
          `SELECT * FROM alerts WHERE analysis_id = :id`,
          { id },
        );
        const products = await query(
          `SELECT * FROM analysis_products WHERE analysis_id = :id`,
          { id },
        );
        const painPoints = await query(
          `SELECT * FROM analysis_pain_points WHERE analysis_id = :id`,
          { id },
        );
        return sendSuccess(
          res,
          formatAnalysis(r, alerts.rows, products.rows, painPoints.rows),
        );
      }
    } catch {
      // Oracle not available
    }

    // Fallback to in-memory
    const analysis = analysesStore.get(id);
    if (!analysis) {
      return sendError(res, 404, "Análise não encontrada");
    }
    return sendSuccess(res, analysis);
  } catch (err) {
    next(err);
  }
}

async function getAll(req, res, next) {
  try {
    const {
      page = 1,
      limit = 10,
      consultantId,
      clientId,
      startDate,
      endDate,
    } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));

    try {
      const { query } = require("../config/database");
      const offset = (pageNum - 1) * limitNum;
      const result = await query(
        `SELECT a.id, a.status, a.client_id, c.company_name as client_name,
                a.consultant_id, u.name as consultant_name, a.created_at
         FROM analyses a
         JOIN clients c ON c.id = a.client_id
         JOIN users u ON u.id = a.consultant_id
         ORDER BY a.created_at DESC
         OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
        { offset, limit: limitNum },
      );
      const countResult = await query(
        `SELECT COUNT(*) as total FROM analyses`,
        {},
      );
      const total = countResult.rows[0]?.TOTAL || 0;
      return sendSuccess(res, {
        data: result.rows,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch {
      // Oracle not available — return in-memory
    }

    const allAnalyses = Array.from(analysesStore.values());
    const total = allAnalyses.length;
    const start = (pageNum - 1) * limitNum;
    const data = allAnalyses.slice(start, start + limitNum);
    return sendSuccess(res, {
      data,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

function formatAnalysis(r, alerts = [], products = [], painPoints = []) {
  return {
    id: r.ID,
    status: r.STATUS,
    clientId: r.CLIENT_ID,
    clientName: r.COMPANY_NAME,
    consultantId: r.CONSULTANT_ID,
    consultantName: r.CONSULTANT_NAME,
    executiveSummary: r.EXECUTIVE_SUMMARY,
    nextBestAction: r.NEXT_BEST_ACTION,
    talkRatioConsultant: r.TALK_RATIO_CONSULTANT,
    talkRatioClient: r.TALK_RATIO_CLIENT,
    alerts: alerts.map((a) => ({
      id: a.ID,
      type: a.TYPE,
      severity: a.SEVERITY,
      excerpt: a.EXCERPT,
      detail: a.DETAIL,
      status: a.STATUS,
    })),
    products: products.map((p) => ({
      name: p.PRODUCT_NAME,
      mentionType: p.MENTION_TYPE,
    })),
    painPoints: painPoints.map((p) => ({
      description: p.DESCRIPTION,
      urgency: p.URGENCY,
    })),
    createdAt: r.CREATED_AT,
    processingStartedAt: r.PROCESSING_STARTED_AT,
    processingEndedAt: r.PROCESSING_ENDED_AT,
  };
}

module.exports = { submit, getById, getAll, analysesStore };
