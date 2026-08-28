import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirCaixa, registrarMovimentoCaixa } from "./repositories/caixa";
import { abrirComanda, adicionarItemPizza, cancelarItem } from "./repositories/comandas";
import { registrarAuditoria } from "./repositories/eventos";
import { listarAnomaliasOperacionais } from "./repositories/anomalia";
import type { SqliteDatabase } from "./index";

function idDoSabor(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM sabores WHERE nome = ?").get(nome) as { id: number }).id;
}

function idDoTamanho(db: SqliteDatabase, codigo: string): number {
  return (db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo) as { id: number }).id;
}

function idDoAdministrador(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
}

/** Cria (ou reaproveita) um segundo usuário só pra ter dois operadores ativos hoje. */
function idDeOutroUsuario(db: SqliteDatabase): number {
  const existente = db.prepare("SELECT id FROM usuarios WHERE nome = 'Operador Dois'").get() as
    | { id: number }
    | undefined;
  if (existente) return existente.id;
  const perfilId = (db.prepare("SELECT id FROM perfis WHERE codigo = 'caixa'").get() as { id: number }).id;
  const info = db
    .prepare("INSERT INTO usuarios (nome, perfil_id, pin_hash, pin_salt) VALUES ('Operador Dois', ?, 'x', 'y')")
    .run(perfilId);
  return Number(info.lastInsertRowid);
}

function cancelarNPizzas(db: SqliteDatabase, usuarioId: number, vezes: number): void {
  for (let i = 0; i < vezes; i++) {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    cancelarItem(db, item.id, "motivo qualquer", usuarioId);
  }
}

describe("listarAnomaliasOperacionais (seção 6, item 8)", () => {
  let db: SqliteDatabase;
  let admin: number;
  let outro: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    admin = idDoAdministrador(db);
    outro = idDeOutroUsuario(db);
  });

  it("sem atividade nenhuma, não acusa nada", () => {
    expect(listarAnomaliasOperacionais(db)).toEqual([]);
  });

  it("com só um operador cancelando, não tem com quem comparar — não acusa", () => {
    cancelarNPizzas(db, admin, 5);
    expect(listarAnomaliasOperacionais(db)).toEqual([]);
  });

  it("operador com cancelamentos muito acima do outro é sinalizado", () => {
    cancelarNPizzas(db, admin, 10);
    cancelarNPizzas(db, outro, 1);

    const anomalias = listarAnomaliasOperacionais(db);
    expect(anomalias).toHaveLength(1);
    expect(anomalias[0]).toMatchObject({
      usuarioId: admin,
      usuarioNome: "Admin Castelinho",
      tipo: "cancelamento",
      contagem: 10,
    });
  });

  it("desconto acima do padrão do outro operador é sinalizado", () => {
    for (let i = 0; i < 6; i++) {
      registrarAuditoria(db, {
        usuarioId: admin,
        acao: "aplicar_desconto",
        entidade: "comanda",
        entidadeId: i,
        detalhes: { descontoCentavos: 100 },
      });
    }
    registrarAuditoria(db, {
      usuarioId: outro,
      acao: "aplicar_desconto",
      entidade: "comanda",
      entidadeId: 999,
      detalhes: { descontoCentavos: 100 },
    });

    const anomalias = listarAnomaliasOperacionais(db).filter((a) => a.tipo === "desconto");
    expect(anomalias).toHaveLength(1);
    expect(anomalias[0].usuarioId).toBe(admin);
  });

  it("sangria acima do padrão do outro operador é sinalizada", () => {
    const caixa = abrirCaixa(db, 10000, admin);
    for (let i = 0; i < 5; i++) {
      registrarMovimentoCaixa(db, caixa.id, { tipo: "sangria", valorCentavos: 1000, motivo: "reforço no cofre" }, admin);
    }
    registrarMovimentoCaixa(db, caixa.id, { tipo: "sangria", valorCentavos: 1000, motivo: "reforço no cofre" }, outro);

    const anomalias = listarAnomaliasOperacionais(db).filter((a) => a.tipo === "sangria");
    expect(anomalias).toHaveLength(1);
    expect(anomalias[0].usuarioId).toBe(admin);
  });
});
