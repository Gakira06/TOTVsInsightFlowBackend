const crypto = require("crypto");
const { hashText, recordSanitizationAudit } = require("../src/services/auditLog.service");

describe("AuditLogService — evidência de auditoria LGPD (HU03)", () => {
  test("hashText gera SHA-256 determinístico", () => {
    const expected = crypto
      .createHash("sha256")
      .update("texto de teste", "utf8")
      .digest("hex");
    expect(hashText("texto de teste")).toBe(expected);
  });

  test("hashText de textos diferentes produz hashes diferentes", () => {
    expect(hashText("texto A")).not.toBe(hashText("texto B"));
  });

  test("recordSanitizationAudit retorna preHash/postHash sem persistir o texto original", async () => {
    const rawText = "CPF 123.456.789-00 do cliente João";
    const sanitizedText = "CPF [CPF_REMOVIDO] do cliente [NOME_ANONIMIZADO]";

    const result = await recordSanitizationAudit({
      analysisId: "analysis-1",
      userId: "user-1",
      rawText,
      sanitizedText,
      removedTypes: ["CPF", "NOME_EXECUTIVO"],
    });

    expect(result.preHash).toBe(hashText(rawText));
    expect(result.postHash).toBe(hashText(sanitizedText));
    expect(result.preHash).not.toBe(result.postHash);
    // A evidência de auditoria nunca deve conter o texto em claro
    expect(JSON.stringify(result)).not.toContain("123.456.789-00");
    expect(JSON.stringify(result)).not.toContain("João");
  });

  test("não lança exceção quando o banco não está disponível (fallback gracioso)", async () => {
    await expect(
      recordSanitizationAudit({
        analysisId: "analysis-2",
        userId: "user-2",
        rawText: "texto qualquer",
        sanitizedText: "texto qualquer",
        removedTypes: [],
      }),
    ).resolves.toBeDefined();
  });
});
