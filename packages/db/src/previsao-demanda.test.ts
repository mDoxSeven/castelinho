import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirComanda, adicionarItemPizza } from "./repositories/comandas";
import { preverDemandaDoDia } from "./repositories/previsaoDemanda";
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

/** Volta N semanas a partir de `agora`, mantendo o dia da semana e o horário (só muda a data). */
function semanasAtras(agora: Date, semanas: number): Date {
  const data = new Date(agora);
  data.setDate(data.getDate() - semanas * 7);
  return data;
}

describe("preverDemandaDoDia (seção 6, item 6)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  const agora = new Date("2026-08-14T19:30:00"); // sexta-feira, horário local do teste

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  function lancarPizzaEm(dataIso: string, saborNome: string): void {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, saborNome)],
      criadoPorUsuarioId: usuarioId,
    });
    db.prepare("UPDATE comanda_itens SET created_at = ? WHERE id = ?").run(dataIso, item.id);
  }

  it("sem histórico suficiente (menos de 2 dias distintos), não prevê nada", () => {
    const umaSemanaAtras = semanasAtras(agora, 1);
    lancarPizzaEm(umaSemanaAtras.toISOString(), "Mussarela");

    expect(preverDemandaDoDia(db, agora)).toEqual([]);
  });

  it("com histórico de sextas anteriores no mesmo horário, prevê a demanda do sabor", () => {
    for (let semanas = 1; semanas <= 3; semanas++) {
      const dataHistorica = semanasAtras(agora, semanas);
      lancarPizzaEm(dataHistorica.toISOString(), "Calabresa");
      lancarPizzaEm(dataHistorica.toISOString(), "Calabresa");
    }

    const previsao = preverDemandaDoDia(db, agora);
    expect(previsao).toHaveLength(1);
    expect(previsao[0]).toMatchObject({ saborNome: "Calabresa", mediaPorDia: 2, sugestaoPreparoUnidades: 2, diasComDados: 3 });
  });

  it("ignora vendas em outro dia da semana ou fora da janela de horário", () => {
    // Mesmo dia da semana, mas de madrugada — fora da janela de +-2h ao redor das 19h30.
    const foraDoHorario = new Date(semanasAtras(agora, 1));
    foraDoHorario.setHours(4, 0, 0, 0);
    lancarPizzaEm(foraDoHorario.toISOString(), "Portuguesa");

    // Outro dia da semana, mesmo horário.
    const outroDia = new Date(agora);
    outroDia.setDate(outroDia.getDate() - 3); // 3 dias antes = dia da semana diferente
    lancarPizzaEm(outroDia.toISOString(), "Portuguesa");

    // Duas sextas válidas, dentro da janela.
    for (let semanas = 1; semanas <= 2; semanas++) {
      lancarPizzaEm(semanasAtras(agora, semanas).toISOString(), "Mussarela");
    }

    const previsao = preverDemandaDoDia(db, agora);
    expect(previsao.map((p) => p.saborNome)).toEqual(["Mussarela"]);
  });

  it("ignora item cancelado ao contar a demanda", () => {
    for (let semanas = 1; semanas <= 2; semanas++) {
      const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
      const item = adicionarItemPizza(db, {
        comandaId: comanda.id,
        tamanhoId: idDoTamanho(db, "media"),
        saborIds: [idDoSabor(db, "Mussarela")],
        criadoPorUsuarioId: usuarioId,
      });
      db.prepare(
        "UPDATE comanda_itens SET created_at = ?, cancelado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
      ).run(semanasAtras(agora, semanas).toISOString(), item.id);
    }

    expect(preverDemandaDoDia(db, agora)).toEqual([]);
  });
});
