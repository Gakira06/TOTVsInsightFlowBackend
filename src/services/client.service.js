const { query } = require("../config/database");
const logger = require("../utils/logger");

function parseActiveProducts(value) {
  if (Array.isArray(value)) return value;
  try {
    return JSON.parse(value || "[]");
  } catch {
    return [];
  }
}

/**
 * Carrega o histórico relacional do cliente (produtos contratados, segmento,
 * health score e volume de análises anteriores) para evitar sugestões
 * redundantes antes de disparar a carga para o n8n (HU05).
 */
async function getClientHistory(clientId) {
  if (!clientId) return null;

  try {
    const clientResult = await query(
      `SELECT c.id, c.company_name, c.segment, c.health_score, c.active_products,
              u.id as consultant_id, u.name as consultant_name
       FROM clients c
       LEFT JOIN users u ON u.id = c.responsible_consultant_id
       WHERE c.id = :clientId`,
      { clientId },
    );

    if (!clientResult.rows?.length) return null;
    const r = clientResult.rows[0];

    let previousAnalysesCount = 0;
    let openAlertsCount = 0;
    try {
      const analysesCountResult = await query(
        `SELECT COUNT(*) as total FROM analyses WHERE client_id = :clientId AND status = 'COMPLETED'`,
        { clientId },
      );
      previousAnalysesCount = Number(analysesCountResult.rows?.[0]?.TOTAL || 0);

      const openAlertsResult = await query(
        `SELECT COUNT(*) as total FROM alerts WHERE client_id = :clientId AND status = 'OPEN'`,
        { clientId },
      );
      openAlertsCount = Number(openAlertsResult.rows?.[0]?.TOTAL || 0);
    } catch (err) {
      logger.warn(`[ClientHistory] Could not load counters: ${err.message}`);
    }

    return {
      clientId: r.ID,
      companyName: r.COMPANY_NAME,
      segment: r.SEGMENT,
      healthScore: r.HEALTH_SCORE,
      activeProducts: parseActiveProducts(r.ACTIVE_PRODUCTS),
      previousAnalysesCount,
      openAlertsCount,
      responsibleConsultant: r.CONSULTANT_ID
        ? { id: r.CONSULTANT_ID, name: r.CONSULTANT_NAME }
        : null,
    };
  } catch (err) {
    logger.warn(`[ClientHistory] Lookup failed for ${clientId}: ${err.message}`);
    return null;
  }
}

module.exports = { getClientHistory };
