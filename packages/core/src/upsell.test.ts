import { describe, expect, it } from "vitest";
import { sugerirUpsell, type CestaHistorica } from "./upsell";

function cesta(temPizza: boolean, chaves: string[]): CestaHistorica {
  return { temPizza, chaves };
}

const CINCO_COM_COCA: CestaHistorica[] = Array.from({ length: 5 }, () => cesta(true, ["produto:coca"]));

describe("sugerirUpsell", () => {
  it("sem histórico nenhum, não sugere nada", () => {
    expect(sugerirUpsell([], [])).toBeNull();
  });

  it("abaixo do mínimo de amostras, não sugere (poucos dados pra confiar)", () => {
    const historico = Array.from({ length: 4 }, () => cesta(true, ["produto:coca"]));
    expect(sugerirUpsell(historico, [])).toBeNull();
  });

  it("com amostras suficientes e taxa alta, sugere o item mais frequente", () => {
    const resultado = sugerirUpsell(CINCO_COM_COCA, []);
    expect(resultado).toEqual({ chave: "produto:coca", taxa: 1, amostras: 5 });
  });

  it("não sugere item que já está na comanda atual", () => {
    expect(sugerirUpsell(CINCO_COM_COCA, ["produto:coca"])).toBeNull();
  });

  it("só considera comandas que tinham pizza no denominador", () => {
    const historico: CestaHistorica[] = [
      ...CINCO_COM_COCA,
      // 20 comandas sem pizza também com coca não devem diluir a taxa.
      ...Array.from({ length: 20 }, () => cesta(false, ["produto:coca"])),
    ];
    const resultado = sugerirUpsell(historico, []);
    expect(resultado?.taxa).toBe(1);
    expect(resultado?.amostras).toBe(5);
  });

  it("abaixo do limiar de taxa, não sugere", () => {
    const historico: CestaHistorica[] = [
      cesta(true, ["produto:coca"]),
      cesta(true, []),
      cesta(true, []),
      cesta(true, []),
      cesta(true, []),
    ];
    // taxa = 1/5 = 0.2, exatamente no limiar padrão — passa; testar abaixo com limiar customizado maior.
    expect(sugerirUpsell(historico, [], 5, 0.3)).toBeNull();
  });

  it("escolhe a chave de maior taxa entre vários candidatos", () => {
    const historico: CestaHistorica[] = [
      cesta(true, ["produto:coca"]),
      cesta(true, ["produto:coca"]),
      cesta(true, ["produto:coca"]),
      cesta(true, ["produto:coca", "borda:catupiry"]),
      cesta(true, ["borda:catupiry"]),
    ];
    const resultado = sugerirUpsell(historico, []);
    expect(resultado?.chave).toBe("produto:coca");
    expect(resultado?.taxa).toBe(4 / 5);
  });
});
