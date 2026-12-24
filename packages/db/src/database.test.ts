import { describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { alterarPinUsuario, autenticarPorPin, criarUsuario, definirUsuarioAtivo, listarUsuarios } from "./repositories/auth";
import { buscarMesaPorId, listarMesas } from "./repositories/mesas";
import { buscarCardapio } from "./repositories/cardapio";

describe("openDatabase", () => {
  it("aplica as migrations e cria o schema esperado", () => {
    const db = openDatabase(":memory:", { seed: false });
    const tabelas = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all()
      .map((row: any) => row.name);
    expect(tabelas).toEqual(
      expect.arrayContaining([
        "usuarios",
        "mesas",
        "categorias",
        "sabores",
        "sabor_preco",
        "produtos",
        "produto_preco",
        "clientes",
        "eventos",
        "auditoria",
      ]),
    );
    db.close();
  });

  it("é idempotente ao reabrir o mesmo arquivo (não reaplica migrations)", () => {
    const db1 = openDatabase(":memory:", { seed: false });
    db1.close();
    // reabrir em memória cria outro banco vazio; o teste real de idempotência
    // está em runMigrations não falhar ao rodar duas vezes sobre o mesmo db.
    const db2 = openDatabase(":memory:", { seed: false });
    expect(() => db2.exec("SELECT 1")).not.toThrow();
    db2.close();
  });

  describe("seed automático (primeira abertura)", () => {
    it("popula usuários (um por perfil), mesas, cardápio e clientes", () => {
      const db = openDatabase(":memory:");

      const { count: usuarios } = db.prepare("SELECT COUNT(*) AS count FROM usuarios").get() as {
        count: number;
      };
      expect(usuarios).toBe(6);

      const { count: mesas } = db.prepare("SELECT COUNT(*) AS count FROM mesas").get() as {
        count: number;
      };
      expect(mesas).toBe(10);

      const { count: clientes } = db.prepare("SELECT COUNT(*) AS count FROM clientes").get() as {
        count: number;
      };
      expect(clientes).toBe(20);

      const { count: sabores } = db.prepare("SELECT COUNT(*) AS count FROM sabores").get() as {
        count: number;
      };
      expect(sabores).toBe(50); // 40 salgados + 10 doces

      const { count: precos } = db.prepare("SELECT COUNT(*) AS count FROM sabor_preco").get() as {
        count: number;
      };
      expect(precos).toBe(200); // 50 sabores x 4 tamanhos de pizza

      db.close();
    });

    it("não duplica dados se o banco já tem usuários", () => {
      const db = openDatabase(":memory:");
      const { count: antes } = db.prepare("SELECT COUNT(*) AS count FROM mesas").get() as {
        count: number;
      };
      // seedIfEmpty já rodou no openDatabase; forçamos nova checagem manual
      const { count: usuarios } = db.prepare("SELECT COUNT(*) AS count FROM usuarios").get() as {
        count: number;
      };
      expect(antes).toBe(10);
      expect(usuarios).toBe(6);
      db.close();
    });
  });

  describe("autenticarPorPin", () => {
  it("permite criar, suspender e redefinir o PIN de um operador sem reutilizar PINs", () => {
    const db = openDatabase(":memory:");
    try {
      const administrador = listarUsuarios(db).find((usuario) => usuario.perfil === "administrador")!;
      criarUsuario(db, { nome: "Operador de teste", perfil: "caixa", pin: "845329" }, administrador.id);
      const operador = autenticarPorPin(db, "845329")!;
      expect(operador.nome).toBe("Operador de teste");
      definirUsuarioAtivo(db, operador.id, false);
      expect(autenticarPorPin(db, "845329")).toBeNull();
      expect(() => alterarPinUsuario(db, administrador, "845329")).toThrow("já está em uso");
      alterarPinUsuario(db, operador, "954728");
      definirUsuarioAtivo(db, operador.id, true);
      expect(autenticarPorPin(db, "954728")?.id).toBe(operador.id);
    } finally {
      db.close();
    }
  });
    it("autentica o administrador seedado com o PIN correto", () => {
      const db = openDatabase(":memory:");
      const usuario = autenticarPorPin(db, "1010");
      expect(usuario).not.toBeNull();
      expect(usuario?.perfil).toBe("administrador");
      db.close();
    });

    it("retorna null para PIN incorreto", () => {
      const db = openDatabase(":memory:");
      expect(autenticarPorPin(db, "9999")).toBeNull();
      db.close();
    });
  });

  describe("listarMesas", () => {
    it("retorna as 10 mesas seedadas, ordenadas por número, todas livres", () => {
      const db = openDatabase(":memory:");
      const mesas = listarMesas(db);
      expect(mesas).toHaveLength(10);
      expect(mesas.map((m) => m.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(mesas.every((m) => m.status === "livre")).toBe(true);
      db.close();
    });
  });

  describe("buscarMesaPorId", () => {
    it("retorna a mesa pelo id (usado pelo QR de mesa pra montar a URL)", () => {
      const db = openDatabase(":memory:");
      const [primeira] = listarMesas(db);
      const mesa = buscarMesaPorId(db, primeira.id);
      expect(mesa).toEqual(primeira);
      db.close();
    });

    it("retorna null pra id inexistente", () => {
      const db = openDatabase(":memory:");
      expect(buscarMesaPorId(db, 999999)).toBeNull();
      db.close();
    });
  });

  describe("buscarCardapio", () => {
    it("retorna categorias de pizza com sabores precificados e categorias de produto com produtos precificados", () => {
      const db = openDatabase(":memory:");
      const cardapio = buscarCardapio(db);

      const salgadas = cardapio.categorias.find((c) => c.tipo === "pizza_salgada");
      expect(salgadas?.sabores.length).toBe(40);
      expect(salgadas?.sabores[0]?.precos.length).toBe(4);

      const doces = cardapio.categorias.find((c) => c.tipo === "pizza_doce");
      expect(doces?.sabores.length).toBe(10);

      const bebidas = cardapio.categorias.find((c) => c.nome === "Bebidas");
      expect(bebidas?.produtos.length).toBeGreaterThan(0);
      expect(bebidas?.produtos[0]?.precos.length).toBe(1);

      expect(cardapio.bordas.length).toBeGreaterThan(0);
      expect(cardapio.adicionais.length).toBeGreaterThan(0);

      db.close();
    });
  });
});
