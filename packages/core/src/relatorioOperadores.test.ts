import { describe, expect, it } from "vitest";
import { combinarCancelamentosEDescontos } from "./relatorioOperadores";

describe("combinarCancelamentosEDescontos", () => {
  it("sem ocorrência nenhuma, lista vazia", () => {
    expect(combinarCancelamentosEDescontos([], [])).toEqual([]);
  });

  it("operador só com cancelamento aparece com desconto zerado", () => {
    const resultado = combinarCancelamentosEDescontos(
      [{ usuarioId: 1, quantidade: 3, valorCentavos: 9000 }],
      [],
    );
    expect(resultado).toEqual([
      { usuarioId: 1, cancelamentos: 3, valorCanceladoCentavos: 9000, descontos: 0, valorDescontoCentavos: 0 },
    ]);
  });

  it("operador só com desconto aparece com cancelamento zerado", () => {
    const resultado = combinarCancelamentosEDescontos(
      [],
      [{ usuarioId: 2, quantidade: 5, valorCentavos: 5000 }],
    );
    expect(resultado).toEqual([
      { usuarioId: 2, cancelamentos: 0, valorCanceladoCentavos: 0, descontos: 5, valorDescontoCentavos: 5000 },
    ]);
  });

  it("junta os dois lados pro mesmo operador", () => {
    const resultado = combinarCancelamentosEDescontos(
      [{ usuarioId: 1, quantidade: 2, valorCentavos: 4000 }],
      [{ usuarioId: 1, quantidade: 1, valorCentavos: 1000 }],
    );
    expect(resultado).toEqual([
      { usuarioId: 1, cancelamentos: 2, valorCanceladoCentavos: 4000, descontos: 1, valorDescontoCentavos: 1000 },
    ]);
  });

  it("ordena por total de ocorrências (cancelamentos + descontos), maior primeiro", () => {
    const resultado = combinarCancelamentosEDescontos(
      [
        { usuarioId: 1, quantidade: 1, valorCentavos: 100 },
        { usuarioId: 2, quantidade: 10, valorCentavos: 100 },
      ],
      [],
    );
    expect(resultado.map((r) => r.usuarioId)).toEqual([2, 1]);
  });
});
