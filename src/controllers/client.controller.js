const { sendSuccess, sendError } = require("../utils/responseHelper");
const clientService = require("../services/client.service");

async function getById(req, res, next) {
  try {
    const { id } = req.params;

    const history = await clientService.getClientHistory(id);
    if (history) {
      return sendSuccess(res, {
        id: history.clientId,
        companyName: history.companyName,
        segment: history.segment,
        healthScore: history.healthScore,
        activeProducts: history.activeProducts,
        previousAnalysesCount: history.previousAnalysesCount,
        openAlertsCount: history.openAlertsCount,
        responsibleConsultant: history.responsibleConsultant,
      });
    }

    return sendError(res, 404, "Cliente não encontrado");
  } catch (err) {
    next(err);
  }
}

module.exports = { getById };
