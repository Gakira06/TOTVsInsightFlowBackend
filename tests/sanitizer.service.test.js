const { sanitize } = require("../src/services/sanitizer.service");

describe("SanitizerService — HU03 (LGPD por Design)", () => {
  test("mascara CPF", () => {
    const { sanitizedText, removedTypes } = sanitize(
      "O CPF do cliente é 123.456.789-00, favor confirmar.",
    );
    expect(sanitizedText).toContain("[CPF_REMOVIDO]");
    expect(sanitizedText).not.toContain("123.456.789-00");
    expect(removedTypes).toContain("CPF");
  });

  test("mascara CNPJ", () => {
    const { sanitizedText, removedTypes } = sanitize(
      "O CNPJ da empresa é 12.345.678/0001-99.",
    );
    expect(sanitizedText).toContain("[CNPJ_REMOVIDO]");
    expect(removedTypes).toContain("CNPJ");
  });

  test("mascara valores financeiros em reais (critério de aceite HU03)", () => {
    const { sanitizedText, removedTypes } = sanitize(
      "O contrato é de R$ 50 mil e pode chegar a 50 mil reais no total.",
    );
    expect(sanitizedText).not.toMatch(/R\$\s?50/);
    expect(sanitizedText).toContain("[VALOR_FINANCEIRO]");
    expect(removedTypes).toContain("VALOR_FINANCEIRO");
  });

  test("mascara e-mails", () => {
    const { sanitizedText, removedTypes } = sanitize(
      "Envie para joao.silva@totvs.com.br assim que possível.",
    );
    expect(sanitizedText).toContain("[EMAIL_REMOVIDO]");
    expect(removedTypes).toContain("EMAIL");
  });

  test("mascara telefones", () => {
    const { sanitizedText, removedTypes } = sanitize(
      "Pode me ligar no (11) 98765-4321 hoje à tarde.",
    );
    expect(sanitizedText).toContain("[TELEFONE_REMOVIDO]");
    expect(removedTypes).toContain("TELEFONE");
  });

  test("mascara nomes de executivos junto ao cargo", () => {
    const { sanitizedText, removedTypes } = sanitize(
      "O CFO Roberto Almeida participou da reunião.",
    );
    expect(sanitizedText).toContain("CFO [NOME_ANONIMIZADO]");
    expect(sanitizedText).not.toContain("Roberto Almeida");
    expect(removedTypes).toContain("NOME_EXECUTIVO");
  });

  test("não modifica texto sem dados sensíveis", () => {
    const raw =
      "O cliente demonstrou interesse no módulo fiscal do Protheus.";
    const { sanitizedText, wasModified, removedTypes } = sanitize(raw);
    expect(sanitizedText).toBe(raw);
    expect(wasModified).toBe(false);
    expect(removedTypes).toHaveLength(0);
  });

  test("lida com entrada vazia/ inválida sem lançar exceção", () => {
    expect(sanitize("")).toEqual({
      sanitizedText: "",
      wasModified: false,
      removedTypes: [],
    });
    expect(sanitize(null)).toEqual({
      sanitizedText: "",
      wasModified: false,
      removedTypes: [],
    });
  });

  test("aplicação repetida é idempotente (sem efeitos colaterais de regex stateful)", () => {
    const raw = "R$ 50 mil e o CPF 123.456.789-00.";
    const first = sanitize(raw);
    const second = sanitize(raw);
    expect(first.sanitizedText).toBe(second.sanitizedText);
  });
});
