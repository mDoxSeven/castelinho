export function calcularTroco(valorRecebidoCentavos: number, valorDevidoCentavos: number): number {
  if (valorRecebidoCentavos < valorDevidoCentavos) {
    throw new Error("Valor recebido é menor que o valor devido.");
  }
  return valorRecebidoCentavos - valorDevidoCentavos;
}

export interface DescontoInput {
  tipo: "valor" | "percentual";
  /** Centavos se tipo="valor", 0-100 se tipo="percentual". */
  valor: number;
}

export function calcularDesconto(totalCentavos: number, desconto: DescontoInput): number {
  if (desconto.tipo === "percentual") {
    if (desconto.valor < 0 || desconto.valor > 100) {
      throw new Error("Desconto percentual deve estar entre 0 e 100.");
    }
    return Math.round((totalCentavos * desconto.valor) / 100);
  }
  if (desconto.valor < 0) {
    throw new Error("Desconto não pode ser negativo.");
  }
  return Math.min(desconto.valor, totalCentavos);
}

export function calcularTaxaServico(totalCentavos: number, percentual: number): number {
  if (percentual < 0) {
    throw new Error("Taxa de serviço não pode ser negativa.");
  }
  return Math.round((totalCentavos * percentual) / 100);
}

/** Divide o total igualmente entre N pessoas sem perder centavo — o resto da divisão vai pras primeiras pessoas. */
export function calcularDivisaoIgual(totalCentavos: number, numeroPessoas: number): number[] {
  if (!Number.isInteger(numeroPessoas) || numeroPessoas <= 0) {
    throw new Error("Número de pessoas deve ser um inteiro maior que zero.");
  }
  const base = Math.floor(totalCentavos / numeroPessoas);
  const resto = totalCentavos - base * numeroPessoas;
  return Array.from({ length: numeroPessoas }, (_, indice) => base + (indice < resto ? 1 : 0));
}

export interface PagamentoParaValidar {
  valorCentavos: number;
}

/** Critério de aceite: soma dos pagamentos precisa bater exatamente com o total da conta fechada. */
export function validarSomaPagamentos(
  pagamentos: PagamentoParaValidar[],
  totalDevidoCentavos: number,
): void {
  if (pagamentos.length === 0) {
    throw new Error("Informe ao menos uma forma de pagamento.");
  }
  const soma = pagamentos.reduce((acc, pagamento) => acc + pagamento.valorCentavos, 0);
  if (soma !== totalDevidoCentavos) {
    throw new Error(
      `A soma dos pagamentos (${soma} centavos) não bate com o total da conta (${totalDevidoCentavos} centavos).`,
    );
  }
}

export interface OpcoesFechamento {
  desconto?: DescontoInput;
  taxaServicoAceita: boolean;
  taxaServicoPercentual: number;
}

export interface TotalComDescontoETaxa {
  totalDevidoCentavos: number;
  descontoCentavos: number;
  taxaServicoCentavos: number;
}

/** Desconto se aplica antes da taxa de serviço (taxa incide sobre o valor já descontado). */
export function calcularTotalComDescontoETaxa(
  totalCentavos: number,
  opcoes: OpcoesFechamento,
): TotalComDescontoETaxa {
  const descontoCentavos = opcoes.desconto ? calcularDesconto(totalCentavos, opcoes.desconto) : 0;
  const baseAposDesconto = totalCentavos - descontoCentavos;
  const taxaServicoCentavos = opcoes.taxaServicoAceita
    ? calcularTaxaServico(baseAposDesconto, opcoes.taxaServicoPercentual)
    : 0;

  return {
    totalDevidoCentavos: baseAposDesconto + taxaServicoCentavos,
    descontoCentavos,
    taxaServicoCentavos,
  };
}
