import type Database from "better-sqlite3";
import type { BairroTaxa, SalvarBairroTaxaInput } from "@castelinho/shared";
import { registrarAuditoria } from "./eventos";

interface BairroTaxaRow {
  id: number;
  nome: string;
  taxa_centavos: number;
  ativo: number;
}

const SELECT_BAIRRO = "SELECT id, nome, taxa_centavos, ativo FROM bairros_taxa";

function mapBairroTaxa(row: BairroTaxaRow): BairroTaxa {
  return { id: row.id, nome: row.nome, taxaCentavos: row.taxa_centavos, ativo: row.ativo === 1 };
}

export function listarBairrosTaxa(db: Database.Database): BairroTaxa[] {
  const rows = db.prepare<[], BairroTaxaRow>(`${SELECT_BAIRRO} ORDER BY nome ASC`).all();
  return rows.map(mapBairroTaxa);
}

/** Bairro existente com o mesmo nome tem a taxa atualizada e é reativado; senão cria um novo (seção 5.5). */
export function salvarBairroTaxa(
  db: Database.Database,
  input: SalvarBairroTaxaInput,
  usuarioId: number,
): BairroTaxa {
  const nome = input.nome.trim();
  if (nome.length === 0) {
    throw new Error("Informe o nome do bairro.");
  }
  if (input.taxaCentavos < 0) {
    throw new Error("Taxa de entrega não pode ser negativa.");
  }

  const salvar = db.transaction((): number => {
    const existente = db.prepare<[string], { id: number }>("SELECT id FROM bairros_taxa WHERE nome = ?").get(nome);
    if (existente) {
      db.prepare(
        `UPDATE bairros_taxa SET taxa_centavos = ?, ativo = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
         WHERE id = ?`,
      ).run(input.taxaCentavos, existente.id);
      registrarAuditoria(db, {
        usuarioId,
        acao: "alterar_taxa_bairro",
        entidade: "bairro_taxa",
        entidadeId: existente.id,
        detalhes: { nome, taxaCentavos: input.taxaCentavos },
      });
      return existente.id;
    }

    const info = db
      .prepare("INSERT INTO bairros_taxa (nome, taxa_centavos) VALUES (?, ?)")
      .run(nome, input.taxaCentavos);
    const id = Number(info.lastInsertRowid);
    registrarAuditoria(db, {
      usuarioId,
      acao: "criar_bairro_taxa",
      entidade: "bairro_taxa",
      entidadeId: id,
      detalhes: { nome, taxaCentavos: input.taxaCentavos },
    });
    return id;
  });

  const id = salvar();
  return mapBairroTaxa(db.prepare<[number], BairroTaxaRow>(`${SELECT_BAIRRO} WHERE id = ?`).get(id)!);
}

/** Bairros não são excluídos de verdade — endereços antigos continuam apontando pra eles (seção 5.5). */
export function definirAtivoBairroTaxa(
  db: Database.Database,
  id: number,
  ativo: boolean,
  usuarioId: number,
): void {
  db.prepare(
    "UPDATE bairros_taxa SET ativo = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(ativo ? 1 : 0, id);
  registrarAuditoria(db, {
    usuarioId,
    acao: ativo ? "ativar_bairro_taxa" : "desativar_bairro_taxa",
    entidade: "bairro_taxa",
    entidadeId: id,
  });
}
