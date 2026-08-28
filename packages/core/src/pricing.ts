import type { BordaChargeMode, PoliticaMeioAMeio } from "@castelinho/shared";

export interface SaborSelecionado {
  saborId: number;
  precoCentavos: number;
}

export interface AdicionalSelecionado {
  precoCentavos: number;
  quantidade: number;
}

const MAX_SABORES_POR_PIZZA = 4;

/**
 * Preço da pizza meio a meio / múltiplos sabores (seção 2). A política é
 * configurável em `configuracoes` (`pricing.meio_a_meio_policy`):
 * - maior_valor: cobra o preço do sabor mais caro escolhido.
 * - media_aritmetica: média simples entre os sabores.
 * - proporcional: cada sabor paga sua fração igual (1/N) do próprio preço —
 *   com 2 sabores dá o mesmo valor que a média, mas diverge a partir de 3.
 */
export function calcularPrecoSabores(
  sabores: SaborSelecionado[],
  politica: PoliticaMeioAMeio,
): number {
  if (sabores.length === 0) {
    throw new Error("Selecione ao menos 1 sabor.");
  }
  if (sabores.length > MAX_SABORES_POR_PIZZA) {
    throw new Error(`No máximo ${MAX_SABORES_POR_PIZZA} sabores por pizza.`);
  }

  switch (politica) {
    case "maior_valor":
      return Math.max(...sabores.map((sabor) => sabor.precoCentavos));
    case "media_aritmetica":
      return Math.round(somaCentavos(sabores) / sabores.length);
    case "proporcional": {
      const fracao = fracaoIgualPorSabor(sabores.length);
      const soma = sabores.reduce((acc, sabor) => acc + sabor.precoCentavos * fracao, 0);
      return Math.round(soma);
    }
    default: {
      const exhaustive: never = politica;
      throw new Error(`Política de preço desconhecida: ${exhaustive}`);
    }
  }
}

/** Fração igual entre os sabores (1/N) — usada tanto no preço proporcional quanto ao gravar `item_sabores`. */
export function fracaoIgualPorSabor(quantidadeSabores: number): number {
  return 1 / quantidadeSabores;
}

function somaCentavos(sabores: SaborSelecionado[]): number {
  return sabores.reduce((acc, sabor) => acc + sabor.precoCentavos, 0);
}

/**
 * Cobrança de borda/adicional em pizza com múltiplos sabores (seção 2).
 * "por_pizza": valor único, cobrado uma vez independente do nº de sabores.
 * "por_sabor": multiplica pelo nº de sabores (ex.: pizza de 2 sabores com
 * borda de catupiry cobra a borda em dobro) — modo alternativo, não é o
 * padrão do sistema.
 */
export function calcularPrecoBorda(
  precoBordaCentavos: number,
  quantidadeSabores: number,
  modo: BordaChargeMode,
): number {
  return modo === "por_sabor" ? precoBordaCentavos * quantidadeSabores : precoBordaCentavos;
}

export function calcularPrecoAdicionais(adicionais: AdicionalSelecionado[]): number {
  return adicionais.reduce((acc, adicional) => acc + adicional.precoCentavos * adicional.quantidade, 0);
}

export interface PrecoItemPizzaInput {
  sabores: SaborSelecionado[];
  politicaMeioAMeio: PoliticaMeioAMeio;
  bordaPrecoCentavos?: number;
  bordaModo?: BordaChargeMode;
  adicionais?: AdicionalSelecionado[];
}

/** Preço total de um item de pizza (sabores + borda + adicionais), pronto para gravar em `comanda_itens`. */
export function calcularPrecoItemPizza(input: PrecoItemPizzaInput): number {
  const precoSabores = calcularPrecoSabores(input.sabores, input.politicaMeioAMeio);
  const precoBorda =
    input.bordaPrecoCentavos != null
      ? calcularPrecoBorda(input.bordaPrecoCentavos, input.sabores.length, input.bordaModo ?? "por_pizza")
      : 0;
  const precoAdicionais = calcularPrecoAdicionais(input.adicionais ?? []);
  return precoSabores + precoBorda + precoAdicionais;
}
