const { sendSuccess, sendError } = require("../utils/responseHelper");
const websocketService = require("../services/websocket.service");
const logger = require("../utils/logger");

async function n8nCallback(req, res, next) {
  try {
    // Verify the callback secret
    const secret = req.headers["x-n8n-secret"];
    if (!secret || secret !== process.env.N8N_CALLBACK_SECRET) {
      return sendError(res, 401, "Secret inválido");
    }

    const {
      analysisId,
      executiveSummary,
      nextBestAction,
      alerts = [],
      products = [],
      painPoints = [],
      talkRatioConsultant,
      talkRatioClient,
    } = req.body;

    if (!analysisId) return sendError(res, 400, "analysisId é obrigatório");

    logger.info(`[Webhook] n8n callback received for analysis ${analysisId}`);

    try {
      const { query } = require("../config/database");

      // Update main analysis record
      await query(
        `UPDATE analyses SET
           status = 'COMPLETED',
           executive_summary = :executiveSummary,
           next_best_action = :nextBestAction,
           talk_ratio_consultant = :talkConsultant,
           talk_ratio_client = :talkClient,
           processing_ended_at = CURRENT_TIMESTAMP
         WHERE id = :id`,
        {
          executiveSummary,
          nextBestAction,
          talkConsultant: talkRatioConsultant,
          talkClient: talkRatioClient,
          id: analysisId,
        },
      );

      // Get the consultant ID to notify
      const anResult = await query(
        `SELECT consultant_id, client_id FROM analyses WHERE id = :id`,
        { id: analysisId },
      );
      const consultantId = anResult.rows[0]?.CONSULTANT_ID;
      const clientId = anResult.rows[0]?.CLIENT_ID;

      // Insert alerts
      for (const alert of alerts) {
        const { v4: uuidv4 } = require("uuid");
        await query(
          `INSERT INTO alerts (id, analysis_id, client_id, type, severity, excerpt, detail)
           VALUES (:id, :analysisId, :clientId, :type, :severity, :excerpt, :detail)`,
          {
            id: uuidv4(),
            analysisId,
            clientId,
            type: alert.type,
            severity: alert.severity,
            excerpt: alert.excerpt,
            detail: alert.detail,
          },
        );
      }

      // Insert products
      for (const product of products) {
        const { v4: uuidv4 } = require("uuid");
        await query(
          `INSERT INTO analysis_products (id, analysis_id, product_name, mention_type) VALUES (:id, :analysisId, :name, :type)`,
          {
            id: uuidv4(),
            analysisId,
            name: product.name,
            type: product.mentionType,
          },
        );
      }

      // Insert pain points
      for (const pain of painPoints) {
        const { v4: uuidv4 } = require("uuid");
        await query(
          `INSERT INTO analysis_pain_points (id, analysis_id, description, urgency) VALUES (:id, :analysisId, :description, :urgency)`,
          {
            id: uuidv4(),
            analysisId,
            description: pain.description,
            urgency: pain.urgency,
          },
        );
      }

      if (consultantId) {
        websocketService.notify(consultantId, {
          analysisId,
          step: "COMPLETED",
          status: "done",
        });
      }
    } catch {
      // Oracle not available — just notify via WS
      websocketService.broadcast({
        analysisId,
        step: "COMPLETED",
        status: "done",
      });
    }

    return sendSuccess(res, { received: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { n8nCallback };
