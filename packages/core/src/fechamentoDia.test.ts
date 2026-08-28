import { describe, expect, it } from "vitest";
import { calcularFechamentoDoDia, type PagamentoParaFechamento } from "./fechamentoDia";

describe("calcularFechamentoDoDia", () => {
  it("sem pagamento nenhum, tudo zerado", () => {
    expect(calcularFechamentoDoDia([])).toEqual({
      totalVendidoCentavos: 0,
      numeroComandas: 0,
      ticketMedioCentavos: 0,
      totalPorForma: [],
      totalPorCanal: [],
    });
  });

  it("soma total vendido e conta comandas distintas (não pagamentos)", () => {
    const pagamentos: PagamentoParaFechamento[] = [
      { comandaId: 1, forma: "dinheiro", valorCentavos: 3000, canal: "salao" },
      { comandaId: 1, forma: "pix", valorCentavos: 2000, canal: "salao" }, // pagamento múltiplo na mesma comanda
      { comandaId: 2, forma: "credito", valorCentavos: 5000, canal: "salao" },
    ];
    const resultado = calcularFechamentoDoDia(pagamentos);
    expect(resultado.totalVendidoCentavos).toBe(10000);
    expect(resultado.numeroComandas).toBe(2);
    expect(resultado.ticketMedioCentavos).toBe(5000);
  });

  it("agrupa por forma de pagamento", () => {
    const pagamentos: PagamentoParaFechamento[] = [
      { comandaId: 1, forma: "dinheiro", valorCentavos: 1000, canal: "salao" },
      { comandaId: 2, forma: "dinheiro", valorCentavos: 2000, canal: "salao" },
      { comandaId: 3, forma: "pix", valorCentavos: 1500, canal: "salao" },
    ];
    const resultado = calcularFechamentoDoDia(pagamentos);
    expect(resultado.totalPorForma).toEqual(
      expect.arrayContaining([
        { forma: "dinheiro", totalCentavos: 3000 },
        { forma: "pix", totalCentavos: 1500 },
      ]),
    );
  });

  it("agrupa por canal, com número de comandas por canal", () => {
    const pagamentos: PagamentoParaFechamento[] = [
      { comandaId: 1, forma: "dinheiro", valorCentavos: 1000, canal: "salao" },
      { comandaId: 2, forma: "dinheiro", valorCentavos: 2000, canal: "delivery" },
      { comandaId: 3, forma: "pix", valorCentavos: 1500, canal: "delivery" },
      { comandaId: 4, forma: "pix", valorCentavos: 800, canal: "retirada" },
    ];
    const resultado = calcularFechamentoDoDia(pagamentos);
    expect(resultado.totalPorCanal).toEqual(
      expect.arrayContaining([
        { canal: "salao", totalCentavos: 1000, numeroComandas: 1 },
        { canal: "delivery", totalCentavos: 3500, numeroComandas: 2 },
        { canal: "retirada", totalCentavos: 800, numeroComandas: 1 },
      ]),
    );
  });

  it("ticket médio arredonda pro centavo mais próximo", () => {
    const pagamentos: PagamentoParaFechamento[] = [
      { comandaId: 1, forma: "dinheiro", valorCentavos: 1000, canal: "salao" },
      { comandaId: 2, forma: "dinheiro", valorCentavos: 1000, canal: "salao" },
      { comandaId: 3, forma: "dinheiro", valorCentavos: 1001, canal: "salao" },
    ];
    // total 3001 / 3 comandas = 1000.33 -> 1000
    expect(calcularFechamentoDoDia(pagamentos).ticketMedioCentavos).toBe(1000);
  });
});
