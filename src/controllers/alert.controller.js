const { sendSuccess, sendError } = require("../utils/responseHelper");
const logger = require("../utils/logger");

// Demo alerts for development
const DEMO_ALERTS = [
  {
    id: "alert-1",
    analysisId: "demo",
    clientId: "CLI001",
    type: "CHURN_RISK",
    severity: 5,
    excerpt:
      "Se o problema não for resolvido nos próximos 30 dias, precisamos reconsiderar.",
    detail: null,
    status: "OPEN",
    createdAt: new Date().toISOString(),
  },
  {
    id: "alert-2",
    analysisId: "demo",
    clientId: "CLI002",
    type: "COMPETITOR_MENTIONED",
    severity: 4,
    excerpt: "O SAP foi mencionado como uma alternativa.",
    detail: "SAP",
    status: "OPEN",
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: "alert-3",
    analysisId: "demo",
    clientId: "CLI003",
    type: "UPSELL_OPPORTUNITY",
    severity: 3,
    excerpt: "Mostramos interesse em expandir o uso do Carol.",
    detail: "Carol Analytics",
    status: "OPEN",
    createdAt: new Date(Date.now() - 7200000).toISOString(),
  },
];

const alertsStore = new Map(DEMO_ALERTS.map((a) => [a.id, { ...a }]));

async function getAll(req, res, next) {
  try {
    const { status, type, severity } = req.query;

    try {
      const { query } = require("../config/database");
      let sql = `SELECT a.*, cl.company_name, u.name as consultant_name FROM alerts a JOIN clients cl ON cl.id = a.client_id LEFT JOIN analyses an ON an.id = a.analysis_id LEFT JOIN users u ON u.id = an.consultant_id WHERE 1=1`;
      const binds = {};
      if (status) {
        sql += " AND a.status = :status";
        binds.status = status;
      }
      if (type) {
        sql += " AND a.type = :type";
        binds.type = type;
      }
      sql += " ORDER BY a.severity DESC, a.created_at DESC";
      const result = await query(sql, binds);
      const countResult = await query(
        `SELECT COUNT(*) as cnt FROM alerts WHERE status = 'OPEN'`,
        {},
      );
      return sendSuccess(res, {
        data: result.rows,
        unresolvedCount: countResult.rows[0]?.CNT || 0,
      });
    } catch {
      // Oracle not available
    }

    let alerts = Array.from(alertsStore.values());
    if (status) alerts = alerts.filter((a) => a.status === status);
    if (type) alerts = alerts.filter((a) => a.type === type);
    if (severity) alerts = alerts.filter((a) => a.severity >= Number(severity));
    alerts.sort((a, b) => b.severity - a.severity);
    const unresolvedCount = Array.from(alertsStore.values()).filter(
      (a) => a.status === "OPEN",
    ).length;
    return sendSuccess(res, { data: alerts, unresolvedCount });
  } catch (err) {
    next(err);
  }
}

async function resolve(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["RESOLVED", "IGNORED"].includes(status)) {
      return sendError(res, 400, "Status inválido. Use RESOLVED ou IGNORED");
    }

    try {
      const { query } = require("../config/database");
      await query(
        `UPDATE alerts SET status = :status, resolved_by = :userId, resolved_at = CURRENT_TIMESTAMP WHERE id = :id`,
        { status, userId: req.user.id, id },
      );
      return sendSuccess(res, {
        id,
        status,
        resolvedBy: req.user.id,
        resolvedAt: new Date().toISOString(),
      });
    } catch {
      // Oracle not available
    }

    const alert = alertsStore.get(id);
    if (!alert) return sendError(res, 404, "Alerta não encontrado");
    alert.status = status;
    alert.resolvedBy = req.user.id;
    alert.resolvedAt = new Date().toISOString();
    alertsStore.set(id, alert);
    logger.info(`[Alert] ${id} marked as ${status} by ${req.user.email}`);
    return sendSuccess(res, {
      id,
      status,
      resolvedBy: req.user.id,
      resolvedAt: alert.resolvedAt,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, resolve, alertsStore };
