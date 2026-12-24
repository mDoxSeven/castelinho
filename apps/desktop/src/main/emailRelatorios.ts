import { safeStorage } from "electron";
import { createTransport } from "nodemailer";
import { z } from "zod";
import {
  lerConfiguracaoOuPadrao,
  registrarAuditoria,
  type SqliteDatabase,
} from "@castelinho/db";
import type {
  ConfiguracaoEmailRelatorios,
  RelatorioDiario,
} from "@castelinho/shared";
import { gerarRelatorioDiarioPdf } from "./relatorioDiarioPdf";

const CHAVE = "relatorios.email";
const schema = z.object({
  destinatario: z.string().trim().email().max(254),
  remetente: z.string().trim().email().max(254),
  servidor: z
    .string()
    .trim()
    .min(1)
    .max(253)
    .regex(/^[a-zA-Z0-9.-]+$/),
  porta: z.number().int().min(1).max(65535),
  seguranca: z.enum(["tls", "starttls"]),
  usuario: z.string().trim().min(1).max(254),
  senha: z.string().max(1024).optional(),
});

interface EmailSalvo extends Omit<
  ConfiguracaoEmailRelatorios,
  "senhaConfigurada"
> {
  senhaCriptografada?: string;
}

function lerEmail(db: SqliteDatabase): EmailSalvo {
  return JSON.parse(
    lerConfiguracaoOuPadrao(
      db,
      CHAVE,
      JSON.stringify({
        destinatario: "",
        remetente: "",
        servidor: "",
        porta: 587,
        seguranca: "starttls",
        usuario: "",
      }),
    ),
  ) as EmailSalvo;
}

export function buscarEmailRelatorios(
  db: SqliteDatabase,
): ConfiguracaoEmailRelatorios {
  const { senhaCriptografada, ...configuracao } = lerEmail(db);
  return { ...configuracao, senhaConfigurada: Boolean(senhaCriptografada) };
}

export function salvarEmailRelatorios(
  db: SqliteDatabase,
  input: unknown,
  usuarioId: number,
): void {
  const dados = schema.safeParse(input);
  if (!dados.success)
    throw new Error(
      "Confira destinatário, remetente, servidor, porta e usuário do e-mail.",
    );
  const anterior = lerEmail(db);
  const { senha, ...configuracao } = dados.data;
  let senhaCriptografada = anterior.senhaCriptografada;
  if (senha) {
    if (!safeStorage.isEncryptionAvailable())
      throw new Error(
        "A proteção de credenciais do Windows está indisponível. Tente novamente.",
      );
    senhaCriptografada = safeStorage.encryptString(senha).toString("base64");
  }
  if (
    !senhaCriptografada ||
    (!senha &&
      (configuracao.usuario !== anterior.usuario ||
        configuracao.servidor !== anterior.servidor))
  ) {
    throw new Error("Informe a senha do e-mail para este servidor e usuário.");
  }
  db.transaction(() => {
    db.prepare(
      "INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')",
    ).run(CHAVE, JSON.stringify({ ...configuracao, senhaCriptografada }));
    registrarAuditoria(db, {
      usuarioId,
      acao: "configurar_email_relatorios",
      entidade: "configuracoes",
      detalhes: { destinatario: configuracao.destinatario },
    });
  })();
}

function transporte(db: SqliteDatabase) {
  const configuracao = lerEmail(db);
  if (!configuracao.destinatario || !configuracao.senhaCriptografada) {
    throw new Error(
      "Cadastre o e-mail em Configurar PDV → E-mail dos relatórios.",
    );
  }
  let senha: string;
  try {
    senha = safeStorage.decryptString(
      Buffer.from(configuracao.senhaCriptografada, "base64"),
    );
  } catch {
    throw new Error(
      "Cadastre novamente a senha do e-mail neste computador e salve a configuração.",
    );
  }
  return {
    configuracao,
    cliente: createTransport({
      host: configuracao.servidor,
      port: configuracao.porta,
      secure: configuracao.seguranca === "tls",
      requireTLS: configuracao.seguranca === "starttls",
      auth: { user: configuracao.usuario, pass: senha },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
      disableFileAccess: true,
      disableUrlAccess: true,
    }),
  };
}

function erroEnvio(erro: unknown): Error {
  const codigo = (erro as { code?: string }).code;
  if (codigo === "EAUTH")
    return new Error(
      "O provedor recusou o acesso. Confira usuário e senha de aplicativo na configuração do e-mail.",
    );
  return new Error(
    "Não foi possível concluir o envio. Confira a internet e a configuração do e-mail. Se houve demora após enviar, confira a caixa de entrada antes de reenviar.",
  );
}

export async function testarEmailRelatorios(db: SqliteDatabase): Promise<void> {
  const { cliente } = transporte(db);
  try {
    await cliente.verify();
  } catch (erro) {
    throw erroEnvio(erro);
  } finally {
    cliente.close();
  }
}

const enviando = new Set<string>();

export async function enviarRelatorioDiario(
  db: SqliteDatabase,
  relatorio: RelatorioDiario,
  usuarioId: number,
): Promise<string> {
  if (enviando.has(relatorio.dataIso))
    throw new Error("O envio deste relatório já está em andamento.");
  enviando.add(relatorio.dataIso);
  try {
    const pdf = await gerarRelatorioDiarioPdf(relatorio);
    const { cliente, configuracao } = transporte(db);
    try {
      await cliente.sendMail({
        from: { name: "Castelinho PDV", address: configuracao.remetente },
        to: configuracao.destinatario,
        subject:
          "Castelinho · Relatório diário de " +
          relatorio.dataIso.split("-").reverse().join("/"),
        text: "Segue o relatório diário da Pizzaria Castelinho em PDF, com os registros disponíveis no momento da geração.",
        attachments: [
          {
            filename: "Castelinho-Relatorio-" + relatorio.dataIso + ".pdf",
            content: pdf,
            contentType: "application/pdf",
          },
        ],
      });
    } catch (erro) {
      throw erroEnvio(erro);
    } finally {
      cliente.close();
    }
    try {
      registrarAuditoria(db, {
        usuarioId,
        acao: "enviar_relatorio_diario",
        entidade: "relatorio",
        detalhes: {
          dataIso: relatorio.dataIso,
          destinatario: configuracao.destinatario,
        },
      });
    } catch {
      console.error(
        "O e-mail foi enviado, mas o registro de auditoria falhou.",
      );
    }
    return configuracao.destinatario;
  } finally {
    enviando.delete(relatorio.dataIso);
  }
}
