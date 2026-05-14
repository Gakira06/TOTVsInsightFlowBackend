/**
 * SanitizerService — Remove dados sensíveis antes de enviar ao n8n/LLM
 * Conformidade LGPD: dados pessoais e financeiros são mascarados
 */

const SENSITIVE_PATTERNS = [
  // CPF
  { regex: /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g, replacement: "[CPF_REMOVIDO]" },
  // CNPJ
  {
    regex: /\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/g,
    replacement: "[CNPJ_REMOVIDO]",
  },
  // Valores financeiros
  {
    regex: /R\$\s?[\d.,]+(\s?(mil|milhão|bilhão|k|M))?/gi,
    replacement: "[VALOR_FINANCEIRO]",
  },
  {
    regex: /[\d.,]+\s?(reais|mil reais|milhões)/gi,
    replacement: "[VALOR_FINANCEIRO]",
  },
  // E-mails
  {
    regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    replacement: "[EMAIL_REMOVIDO]",
  },
  // Telefones
  {
    regex: /(\+55\s?)?(\(?\d{2}\)?\s?)?(\d{4,5}-?\d{4})/g,
    replacement: "[TELEFONE_REMOVIDO]",
  },
];

const EXECUTIVE_TITLES = [
  "CEO",
  "CFO",
  "CTO",
  "COO",
  "Diretor",
  "Diretora",
  "VP",
  "Vice-Presidente",
];

function maskExecutiveNames(text) {
  let sanitized = text;
  EXECUTIVE_TITLES.forEach((title) => {
    const regex = new RegExp(
      `(${title}\\s+)([A-ZÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ][a-záàâãéèêíïóôõöúçñ]+)(\\s+[A-ZÁÀÂÃÉÈÊÍÏÓÔÕÖÚÇÑ][a-záàâãéèêíïóôõöúçñ]+)?`,
      "g",
    );
    sanitized = sanitized.replace(regex, `${title} [NOME_ANONIMIZADO]`);
  });
  return sanitized;
}

function detectRemovedTypes(original, sanitized) {
  const removed = [];
  if (original !== sanitized) {
    if (/\[CPF_REMOVIDO\]/.test(sanitized)) removed.push("CPF");
    if (/\[CNPJ_REMOVIDO\]/.test(sanitized)) removed.push("CNPJ");
    if (/\[VALOR_FINANCEIRO\]/.test(sanitized))
      removed.push("VALOR_FINANCEIRO");
    if (/\[EMAIL_REMOVIDO\]/.test(sanitized)) removed.push("EMAIL");
    if (/\[TELEFONE_REMOVIDO\]/.test(sanitized)) removed.push("TELEFONE");
    if (/\[NOME_ANONIMIZADO\]/.test(sanitized)) removed.push("NOME_EXECUTIVO");
  }
  return removed;
}

function sanitize(rawText) {
  if (!rawText || typeof rawText !== "string") {
    return { sanitizedText: "", wasModified: false, removedTypes: [] };
  }

  let sanitized = rawText;

  SENSITIVE_PATTERNS.forEach(({ regex, replacement }) => {
    // Reset regex lastIndex to avoid stateful issues with global flags
    regex.lastIndex = 0;
    sanitized = sanitized.replace(regex, replacement);
  });

  sanitized = maskExecutiveNames(sanitized);

  return {
    sanitizedText: sanitized,
    wasModified: sanitized !== rawText,
    removedTypes: detectRemovedTypes(rawText, sanitized),
  };
}

module.exports = { sanitize };
