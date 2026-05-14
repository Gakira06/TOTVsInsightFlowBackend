const { sendSuccess, sendError } = require("../utils/responseHelper");

// Demo client data for development
const DEMO_CLIENTS = {
  CLI001: {
    id: "CLI001",
    companyName: "Metalúrgica São Paulo",
    segment: "Indústria",
    healthScore: 72,
    activeProducts: ["Protheus", "Fluig"],
    responsibleConsultant: { id: "user-1", name: "Ricardo Alves" },
  },
  CLI002: {
    id: "CLI002",
    companyName: "Grupo Horizonte",
    segment: "Serviços",
    healthScore: 45,
    activeProducts: ["RM"],
    responsibleConsultant: { id: "user-2", name: "Ana Costa" },
  },
  CLI003: {
    id: "CLI003",
    companyName: "Tech Solutions LTDA",
    segment: "Tecnologia",
    healthScore: 88,
    activeProducts: ["Protheus", "RM", "Carol"],
    responsibleConsultant: { id: "user-3", name: "Carlos Mendes" },
  },
  CLI004: {
    id: "CLI004",
    companyName: "Distribuidora Norte",
    segment: "Comércio",
    healthScore: 61,
    activeProducts: ["Datasul"],
    responsibleConsultant: { id: "user-1", name: "Ricardo Alves" },
  },
  CLI005: {
    id: "CLI005",
    companyName: "Construtora Delta",
    segment: "Construção",
    healthScore: 79,
    activeProducts: ["Protheus"],
    responsibleConsultant: { id: "user-4", name: "Fernanda Lima" },
  },
};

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
      // Oracle not available
    }

    // Fallback to demo data
    const client = DEMO_CLIENTS[id.toUpperCase()];
    if (!client) return sendError(res, 404, "Cliente não encontrado");
    return sendSuccess(res, client);
  } catch (err) {
    next(err);
  }
}

module.exports = { getById };
