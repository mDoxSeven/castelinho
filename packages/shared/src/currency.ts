const BRL_FORMATTER = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

// U+00A0 (NBSP): o ICU mais recente separa "R$" do valor com esse caractere
// em vez de um espaço comum. Usamos o código numérico para evitar depender
// de como o caractere é digitado/renderizado no editor.
const NON_BREAKING_SPACE = String.fromCharCode(160);

/** Formata um valor em centavos (inteiro) como moeda brasileira, ex: 4590 -> "R$ 45,90". */
export function formatCentavos(centavos: number): string {
  return BRL_FORMATTER.format(centavos / 100).split(NON_BREAKING_SPACE).join(" ");
}

/** Converte um valor em reais (aceita ponto ou vírgula decimal) para centavos inteiros. */
export function reaisParaCentavos(reais: number | string): number {
  const valor = typeof reais === "string" ? Number(reais.replace(",", ".")) : reais;
  if (!Number.isFinite(valor)) {
    throw new Error(`Valor monetário inválido: ${reais}`);
  }
  return Math.round(valor * 100);
}

export function formatDataHoraBR(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}
