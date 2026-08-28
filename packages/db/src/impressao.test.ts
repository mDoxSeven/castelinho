import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { buscarImpressoraPorDestino, listarImpressoras, salvarImpressora } from "./repositories/impressoras";
import { abrirComanda } from "./repositories/comandas";
import {
  buscarJobParaEnviar,
  enfileirarImpressao,
  listarFila,
  listarImpressoesCozinhaFalhas,
  listarJobsParaRetry,
  listarPorComanda,
  marcarFalhou,
  marcarImpresso,
} from "./repositories/filaImpressao";
import type { SqliteDatabase } from "./index";

function idDoAdministrador(db: SqliteDatabase): number {
  const row = db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as {
    id: number;
  };
  return row.id;
}

describe("impressoras", () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = openDatabase(":memory:");
  });

  it("salva e busca por destino", () => {
    const salva = salvarImpressora(db, {
      destino: "cozinha",
      nome: "Cozinha",
      tipoConexao: "rede",
      host: "192.168.0.50",
      porta: 9100,
    });
    expect(salva.id).toBeGreaterThan(0);

    const encontrada = buscarImpressoraPorDestino(db, "cozinha");
    expect(encontrada?.host).toBe("192.168.0.50");
    expect(encontrada?.porta).toBe(9100);
  });

  it("salvar de novo no mesmo destino substitui a configuração (upsert)", () => {
    salvarImpressora(db, { destino: "cozinha", nome: "Cozinha", tipoConexao: "rede", host: "192.168.0.50", porta: 9100 });
    salvarImpressora(db, {
      destino: "cozinha",
      nome: "Cozinha nova",
      tipoConexao: "rede",
      host: "192.168.0.99",
      porta: 9100,
    });

    const todas = listarImpressoras(db);
    expect(todas.filter((i) => i.destino === "cozinha")).toHaveLength(1);
    expect(buscarImpressoraPorDestino(db, "cozinha")?.host).toBe("192.168.0.99");
  });

  it("retorna null quando não há impressora configurada pro destino", () => {
    expect(buscarImpressoraPorDestino(db, "entrega")).toBeNull();
  });

  it("salva impressora Bluetooth/serial (porta COM pareada no Windows — seção 7.1/7.4)", () => {
    const salva = salvarImpressora(db, {
      destino: "entrega",
      nome: "Portátil do entregador",
      tipoConexao: "serial",
      caminhoSerial: "COM5",
    });
    expect(salva.tipoConexao).toBe("serial");
    expect(salva.caminhoSerial).toBe("COM5");
    expect(salva.host).toBeNull();
    expect(salva.porta).toBeNull();
  });

  it("trocar de rede para serial no mesmo destino zera host/porta antigos", () => {
    salvarImpressora(db, { destino: "cozinha", nome: "Cozinha", tipoConexao: "rede", host: "192.168.0.50", porta: 9100 });
    const trocada = salvarImpressora(db, {
      destino: "cozinha",
      nome: "Cozinha BT",
      tipoConexao: "serial",
      caminhoSerial: "COM3",
    });
    expect(trocada.host).toBeNull();
    expect(trocada.porta).toBeNull();
    expect(trocada.caminhoSerial).toBe("COM3");
  });
});

describe("fila de impressão", () => {
  let db: SqliteDatabase;
  let impressoraId: number;
  let comandaId: number;
  let outraComandaId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    impressoraId = salvarImpressora(db, {
      destino: "cozinha",
      nome: "Cozinha",
      tipoConexao: "rede",
      host: "127.0.0.1",
      porta: 9100,
    }).id;
    const usuarioId = idDoAdministrador(db);
    comandaId = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId }).id;
    outraComandaId = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId }).id;
  });

  it("aceita o tipo 'recibo' (migration 0005 recriou a tabela com o CHECK mais largo)", () => {
    const jobId = enfileirarImpressao(db, {
      impressoraId,
      comandaId,
      tipo: "recibo",
      conteudo: Buffer.from("recibo"),
    });
    expect(listarFila(db).find((job) => job.id === jobId)?.tipo).toBe("recibo");
  });

  it("enfileira antes de qualquer tentativa de envio e o job fica pendente", () => {
    const jobId = enfileirarImpressao(db, {
      impressoraId,
      comandaId,
      tipo: "cozinha",
      conteudo: Buffer.from([0x1b, 0x40]),
    });

    const job = buscarJobParaEnviar(db, jobId);
    expect(job?.status).toBe("pendente");
    expect(job?.tentativas).toBe(0);
    expect(job?.conteudo).toEqual(Buffer.from([0x1b, 0x40]));
    expect(job?.impressoraTipoConexao).toBe("rede");
    expect(job?.impressoraHost).toBe("127.0.0.1");
  });

  it("job de impressora serial/Bluetooth carrega o caminho da porta COM, não host/porta", () => {
    const impressoraSerialId = salvarImpressora(db, {
      destino: "entrega",
      nome: "Portátil",
      tipoConexao: "serial",
      caminhoSerial: "COM7",
    }).id;
    const jobId = enfileirarImpressao(db, {
      impressoraId: impressoraSerialId,
      comandaId,
      tipo: "entregador",
      conteudo: Buffer.from("z"),
    });

    const job = buscarJobParaEnviar(db, jobId);
    expect(job?.impressoraTipoConexao).toBe("serial");
    expect(job?.impressoraCaminhoSerial).toBe("COM7");
    expect(job?.impressoraHost).toBeNull();
  });

  it("marcar falhou incrementa tentativas e guarda o erro; reaparece no retry até o teto", () => {
    const jobId = enfileirarImpressao(db, {
      impressoraId,
      comandaId,
      tipo: "cozinha",
      conteudo: Buffer.from("x"),
    });

    marcarFalhou(db, jobId, "Tempo esgotado conectando em 127.0.0.1:9100.");
    let job = buscarJobParaEnviar(db, jobId);
    expect(job?.status).toBe("falhou");
    expect(job?.tentativas).toBe(1);
    expect(job?.ultimoErro).toContain("Tempo esgotado");
    expect(listarJobsParaRetry(db)).toHaveLength(1);

    marcarFalhou(db, jobId, "erro 2");
    marcarFalhou(db, jobId, "erro 3");
    job = buscarJobParaEnviar(db, jobId);
    expect(job?.tentativas).toBe(3);
    expect(listarJobsParaRetry(db, 3)).toHaveLength(0); // já bateu o teto de 3 tentativas
  });

  it("marcar impresso tira o job do retry", () => {
    const jobId = enfileirarImpressao(db, {
      impressoraId,
      comandaId,
      tipo: "conta",
      conteudo: Buffer.from("y"),
    });
    marcarFalhou(db, jobId, "falha temporária");
    marcarImpresso(db, jobId);

    expect(buscarJobParaEnviar(db, jobId)?.status).toBe("impresso");
    expect(listarJobsParaRetry(db)).toHaveLength(0);
  });

  it("lista jobs por comanda e a fila geral mais recente primeiro", () => {
    const job1 = enfileirarImpressao(db, { impressoraId, comandaId, tipo: "cozinha", conteudo: Buffer.from("a") });
    const job2 = enfileirarImpressao(db, { impressoraId, comandaId, tipo: "conta", conteudo: Buffer.from("b") });
    enfileirarImpressao(db, { impressoraId, comandaId: outraComandaId, tipo: "cozinha", conteudo: Buffer.from("c") });

    const daComanda = listarPorComanda(db, comandaId);
    expect(daComanda.map((j) => j.id).sort()).toEqual([job1, job2].sort());

    const fila = listarFila(db);
    expect(fila).toHaveLength(3);
  });
});

describe("listarImpressoesCozinhaFalhas (seção 6, item 12)", () => {
  let db: SqliteDatabase;
  let impressoraId: number;
  let comandaId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    impressoraId = salvarImpressora(db, {
      destino: "cozinha",
      nome: "Cozinha",
      tipoConexao: "rede",
      host: "127.0.0.1",
      porta: 9100,
    }).id;
    comandaId = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: idDoAdministrador(db) }).id;
  });

  it("não acusa nada enquanto o job ainda pode ser tentado de novo", () => {
    const jobId = enfileirarImpressao(db, { impressoraId, comandaId, tipo: "cozinha", conteudo: Buffer.from("x") });
    marcarFalhou(db, jobId, "falha 1");
    marcarFalhou(db, jobId, "falha 2");

    expect(listarImpressoesCozinhaFalhas(db)).toEqual([]);
  });

  it("acusa quando a última via da cozinha da comanda esgotou as tentativas", () => {
    const jobId = enfileirarImpressao(db, { impressoraId, comandaId, tipo: "cozinha", conteudo: Buffer.from("x") });
    marcarFalhou(db, jobId, "falha 1");
    marcarFalhou(db, jobId, "falha 2");
    marcarFalhou(db, jobId, "sem resposta da impressora");

    const falhas = listarImpressoesCozinhaFalhas(db);
    expect(falhas).toEqual([
      { jobId, comandaId, tentativas: 3, ultimoErro: "sem resposta da impressora" },
    ]);
  });

  it("não acusa se uma tentativa seguinte da mesma comanda deu certo", () => {
    const job1 = enfileirarImpressao(db, { impressoraId, comandaId, tipo: "cozinha", conteudo: Buffer.from("x") });
    marcarFalhou(db, job1, "falha 1");
    marcarFalhou(db, job1, "falha 2");
    marcarFalhou(db, job1, "falha 3");

    const job2 = enfileirarImpressao(db, { impressoraId, comandaId, tipo: "cozinha", conteudo: Buffer.from("y") });
    marcarImpresso(db, job2);

    expect(listarImpressoesCozinhaFalhas(db)).toEqual([]);
  });

  it("ignora falha de outro tipo de impressão (conta/entregador) — só a via da cozinha importa aqui", () => {
    const jobId = enfileirarImpressao(db, { impressoraId, comandaId, tipo: "conta", conteudo: Buffer.from("x") });
    marcarFalhou(db, jobId, "falha 1");
    marcarFalhou(db, jobId, "falha 2");
    marcarFalhou(db, jobId, "falha 3");

    expect(listarImpressoesCozinhaFalhas(db)).toEqual([]);
  });
});
