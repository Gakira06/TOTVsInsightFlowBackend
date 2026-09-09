const { getClientHistory } = require("../src/services/client.service");

describe("ClientService — lookup relacional antes do envio ao n8n (HU05)", () => {
  test("retorna null (sem lançar exceção) quando não há clientId", async () => {
    await expect(getClientHistory(undefined)).resolves.toBeNull();
  });

  test("retorna null de forma graciosa quando o banco não está disponível", async () => {
    // Sem DATABASE_URL configurada neste ambiente de teste, o pool não é
    // inicializado — getClientHistory deve absorver o erro e devolver null,
    // nunca derrubar o fluxo de análise.
    await expect(getClientHistory("CLI001")).resolves.toBeNull();
  });
});
