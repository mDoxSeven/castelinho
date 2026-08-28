import type Database from "better-sqlite3";
import type {
  BordaChargeMode,
  ConfiguracaoPix,
  ConfiguracoesPrecificacao,
  PoliticaMeioAMeio,
} from "@castelinho/shared";
import { registrarAuditoria } from "./eventos";

export function lerConfiguracao(db: Database.Database, chave: string): string | null {
  const row = db.prepare("SELECT valor FROM configuracoes WHERE chave = ?").get(chave) as
    | { valor: string }
    | undefined;
  return row?.valor ?? null;
}

export function lerConfiguracaoOuPadrao(
  db: Database.Database,
  chave: string,
  padrao: string,
): string {
  return lerConfiguracao(db, chave) ?? padrao;
}

export function buscarConfiguracoesPrecificacao(db: Database.Database): ConfiguracoesPrecificacao {
  return {
    politicaMeioAMeio: lerConfiguracaoOuPadrao(
      db,
      "pricing.meio_a_meio_policy",
      "proporcional",
    ) as PoliticaMeioAMeio,
    bordaChargeMode: lerConfiguracaoOuPadrao(db, "pricing.borda_charge_mode", "por_pizza") as BordaChargeMode,
    taxaServicoPercentual: Number(lerConfiguracaoOuPadrao(db, "pricing.taxa_servico_percentual", "10")),
  };
}

/** Deixa a política de meio a meio, cobrança de borda e taxa de serviço configuráveis pela tela (seção 2). */
export function salvarConfiguracoesPrecificacao(
  db: Database.Database,
  input: ConfiguracoesPrecificacao,
  usuarioId: number,
): void {
  if (input.taxaServicoPercentual < 0 || input.taxaServicoPercentual > 100) {
    throw new Error("Taxa de serviço deve estar entre 0 e 100%.");
  }

  const upsert = db.prepare(
    `INSERT INTO configuracoes (chave, valor) VALUES (@chave, @valor)
     ON CONFLICT(chave) DO UPDATE SET valor = @valor, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  );

  const salvar = db.transaction(() => {
    upsert.run({ chave: "pricing.meio_a_meio_policy", valor: input.politicaMeioAMeio });
    upsert.run({ chave: "pricing.borda_charge_mode", valor: input.bordaChargeMode });
    upsert.run({ chave: "pricing.taxa_servico_percentual", valor: String(input.taxaServicoPercentual) });

    registrarAuditoria(db, {
      usuarioId,
      acao: "alterar_configuracao_precificacao",
      entidade: "configuracoes",
      detalhes: input,
    });
  });
  salvar();
}

/** Chave Pix vazia = sem QR code de pagamento no recibo (seção 6.6), até o operador preencher. */
export function buscarConfiguracaoPix(db: Database.Database): ConfiguracaoPix {
  return {
    chave: lerConfiguracaoOuPadrao(db, "pix.chave", ""),
    nomeRecebedor: lerConfiguracaoOuPadrao(db, "pix.nome_recebedor", "Pizzaria Castelinho"),
    cidade: lerConfiguracaoOuPadrao(db, "pix.cidade", ""),
  };
}

export function salvarConfiguracaoPix(
  db: Database.Database,
  input: ConfiguracaoPix,
  usuarioId: number,
): void {
  const upsert = db.prepare(
    `INSERT INTO configuracoes (chave, valor) VALUES (@chave, @valor)
     ON CONFLICT(chave) DO UPDATE SET valor = @valor, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  );

  const salvar = db.transaction(() => {
    upsert.run({ chave: "pix.chave", valor: input.chave.trim() });
    upsert.run({ chave: "pix.nome_recebedor", valor: input.nomeRecebedor.trim() });
    upsert.run({ chave: "pix.cidade", valor: input.cidade.trim() });

    registrarAuditoria(db, {
      usuarioId,
      acao: "alterar_configuracao_pix",
      entidade: "configuracoes",
      detalhes: input,
    });
  });
  salvar();
}

const CHAVE_IP_FICHA = "server.ip_fichas";

/**
 * IP gravado no QR code das fichas de mesa (seção "QR de mesa") — fixado na
 * primeira impressão e reaproveitado depois, pra reimprimir uma ficha nunca
 * gerar um QR diferente só porque o roteador reatribuiu outro IP pro
 * computador. Só muda se o operador confirmar explicitamente (Diagnóstico).
 */
export function lerIpFicha(db: Database.Database): string | null {
  return lerConfiguracao(db, CHAVE_IP_FICHA);
}

export function fixarIpFicha(db: Database.Database, ip: string, usuarioId: number | null): void {
  db.prepare(
    `INSERT INTO configuracoes (chave, valor) VALUES (@chave, @valor)
     ON CONFLICT(chave) DO UPDATE SET valor = @valor, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).run({ chave: CHAVE_IP_FICHA, valor: ip });

  registrarAuditoria(db, {
    usuarioId,
    acao: "fixar_ip_fichas",
    entidade: "configuracoes",
    detalhes: { ip },
  });
}

const CHAVE_PASTA_BACKUP_SECUNDARIA = "backup.pasta_secundaria";

/** Segundo destino de backup (rede/pendrive, seção 10) — opcional, melhor-esforço; vazio/null = não configurado. */
export function lerPastaBackupSecundaria(db: Database.Database): string | null {
  return lerConfiguracao(db, CHAVE_PASTA_BACKUP_SECUNDARIA);
}

export function definirPastaBackupSecundaria(db: Database.Database, caminho: string | null, usuarioId: number): void {
  db.prepare(
    `INSERT INTO configuracoes (chave, valor) VALUES (@chave, @valor)
     ON CONFLICT(chave) DO UPDATE SET valor = @valor, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).run({ chave: CHAVE_PASTA_BACKUP_SECUNDARIA, valor: caminho ?? "" });

  registrarAuditoria(db, {
    usuarioId,
    acao: "definir_pasta_backup_secundaria",
    entidade: "configuracoes",
    detalhes: { caminho },
  });
}
