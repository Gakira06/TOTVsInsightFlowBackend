const crypto = require("crypto");
const { v4: uuidv4 } = require("uuid");
const { query } = require("../config/database");
const logger = require("../utils/logger");

function hashText(text) {
  return crypto
    .createHash("sha256")
    .update(text || "", "utf8")
    .digest("hex");
}

/**
 * Registra evidência de auditoria da sanitização LGPD (HU03):
 * data/hora, usuário responsável e hash do texto antes/depois da máscara.
 * O texto em si nunca é persistido no log — apenas seu hash.
 */
async function recordSanitizationAudit({
  analysisId,
  userId,
  rawText,
  sanitizedText,
  removedTypes = [],
}) {
  const preHash = hashText(rawText);
  const postHash = hashText(sanitizedText);

  logger.info(
    `[LGPD Audit] analysis=${analysisId} user=${userId} preHash=${preHash} postHash=${postHash} removed=[${removedTypes.join(", ") || "none"}]`,
  );

  try {
    await query(
      `INSERT INTO sanitization_audit_log (id, analysis_id, user_id, pre_hash, post_hash, removed_types, created_at)
       VALUES (:id, :analysisId, :userId, :preHash, :postHash, :removedTypes, CURRENT_TIMESTAMP)`,
      {
        id: uuidv4(),
        analysisId,
        userId,
        preHash,
        postHash,
        removedTypes: JSON.stringify(removedTypes),
      },
    );
  } catch (err) {
    logger.warn(`[LGPD Audit] Could not persist audit log: ${err.message}`);
  }

  return { preHash, postHash };
}

module.exports = { hashText, recordSanitizationAudit };
