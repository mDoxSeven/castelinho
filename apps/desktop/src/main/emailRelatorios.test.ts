import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  openDatabase,
  lerConfiguracaoOuPadrao,
  relatorioDiario,
  type SqliteDatabase,
} from "@castelinho/db";

const mocks = vi.hoisted(() => ({
  enviar: vi.fn(),
  verificar: vi.fn(),
  fechar: vi.fn(),
  pdf: vi.fn(),
}));
vi.mock("electron", () => ({
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (valor: string) => Buffer.from("protegido:" + valor),
    decryptString: (valor: Buffer) =>
      valor.toString().replace("protegido:", ""),
  },
}));
vi.mock("nodemailer", () => ({
  createTransport: () => ({
    sendMail: mocks.enviar,
    verify: mocks.verificar,
    close: mocks.fechar,
  }),
}));
vi.mock("./relatorioDiarioPdf", () => ({ gerarRelatorioDiarioPdf: mocks.pdf }));
import {
  buscarEmailRelatorios,
  salvarEmailRelatorios,
  enviarRelatorioDiario,
} from "./emailRelatorios";

describe("e-mail do relatório diário", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  const configuracao = {
    destinatario: "dono@example.test",
    remetente: "caixa@example.test",
    servidor: "smtp.example.test",
    porta: 587,
    seguranca: "starttls",
    usuario: "caixa@example.test",
    senha: "senha-de-teste",
  };
  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = (
      db
        .prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'")
        .get() as { id: number }
    ).id;
    vi.clearAllMocks();
    mocks.pdf.mockResolvedValue(Buffer.from("%PDF-1.4 teste"));
    mocks.enviar.mockResolvedValue({ accepted: [configuracao.destinatario] });
  });
  afterEach(() => db.close());

  it("guarda a credencial protegida e expõe somente o indicador para a tela", () => {
    salvarEmailRelatorios(db, configuracao, usuarioId);
    expect(lerConfiguracaoOuPadrao(db, "relatorios.email", "")).not.toContain(
      configuracao.senha,
    );
    expect(buscarEmailRelatorios(db)).toMatchObject({
      destinatario: configuracao.destinatario,
      senhaConfigurada: true,
    });
    expect(buscarEmailRelatorios(db)).not.toHaveProperty("senhaCriptografada");
    salvarEmailRelatorios(db, { ...configuracao, senha: undefined }, usuarioId);
    expect(buscarEmailRelatorios(db).senhaConfigurada).toBe(true);
  });

  it("recusa destinatário inválido e troca de servidor sem nova senha", () => {
    expect(() =>
      salvarEmailRelatorios(
        db,
        { ...configuracao, destinatario: "invalido" },
        usuarioId,
      ),
    ).toThrow("Confira");
    salvarEmailRelatorios(db, configuracao, usuarioId);
    expect(() =>
      salvarEmailRelatorios(
        db,
        { ...configuracao, servidor: "outro.example.test", senha: undefined },
        usuarioId,
      ),
    ).toThrow("Informe a senha");
  });

  it("anexa o PDF do dia e envia apenas para o destinatário cadastrado", async () => {
    salvarEmailRelatorios(db, configuracao, usuarioId);
    await expect(
      enviarRelatorioDiario(db, relatorioDiario(db, "2026-11-17"), usuarioId),
    ).resolves.toBe(configuracao.destinatario);
    expect(mocks.enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        to: configuracao.destinatario,
        attachments: [
          expect.objectContaining({
            filename: "Castelinho-Relatorio-2026-11-17.pdf",
            contentType: "application/pdf",
          }),
        ],
      }),
    );
    expect(mocks.fechar).toHaveBeenCalled();
  });

  it("bloqueia envios concorrentes e permite nova tentativa após falha", async () => {
    salvarEmailRelatorios(db, configuracao, usuarioId);
    const relatorio = relatorioDiario(db, "2026-11-17");
    const primeiro = enviarRelatorioDiario(db, relatorio, usuarioId);
    await expect(
      enviarRelatorioDiario(db, relatorio, usuarioId),
    ).rejects.toThrow("em andamento");
    await primeiro;
    mocks.enviar.mockRejectedValueOnce({ code: "EAUTH" });
    await expect(
      enviarRelatorioDiario(db, relatorio, usuarioId),
    ).rejects.toThrow("recusou o acesso");
    await expect(enviarRelatorioDiario(db, relatorio, usuarioId)).resolves.toBe(
      configuracao.destinatario,
    );
  });
});
