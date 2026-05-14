const { sendSuccess, sendError } = require("../utils/responseHelper");

async function getById(req, res, next) {
  try {
    const { id } = req.params;

    try {
      const { query } = require("../config/database");
      const result = await query(
        `SELECT c.id, c.company_name, c.segment, c.health_score, c.active_products,
                u.id as consultant_id, u.name as consultant_name
         FROM clients c
         LEFT JOIN users u ON u.id = c.responsible_consultant_id
         WHERE c.id = :id`,
        { id },
      );
      if (result.rows?.length) {
        const r = result.rows[0];
        return sendSuccess(res, {
          id: r.ID,
          companyName: r.COMPANY_NAME,
          segment: r.SEGMENT,
          healthScore: r.HEALTH_SCORE,
          activeProducts: JSON.parse(r.ACTIVE_PRODUCTS || "[]"),
          responsibleConsultant: r.CONSULTANT_ID
            ? { id: r.CONSULTANT_ID, name: r.CONSULTANT_NAME }
            : null,
        });
      }
    } catch {
      // Database not available
    }

    return sendError(res, 404, "Cliente não encontrado");
  } catch (err) {
    next(err);
  }
}

module.exports = { getById };
