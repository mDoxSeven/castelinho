/** Minúsculo, sem acento, sem espaço nas pontas — pra comparar "Calabresa" com "calabreza" ou "Açaí" com "acai". */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Distância de edição clássica (inserção/remoção/substituição) entre duas strings já normalizadas. */
export function distanciaLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let linhaAnterior = new Int32Array(n + 1);
  for (let j = 0; j <= n; j++) linhaAnterior[j] = j;

  for (let i = 1; i <= m; i++) {
    const linhaAtual = new Int32Array(n + 1);
    linhaAtual[0] = i;
    for (let j = 1; j <= n; j++) {
      const custoSubstituicao = a[i - 1] === b[j - 1] ? 0 : 1;
      linhaAtual[j] = Math.min(
        linhaAnterior[j]! + 1,
        linhaAtual[j - 1]! + 1,
        linhaAnterior[j - 1]! + custoSubstituicao,
      );
    }
    linhaAnterior = linhaAtual;
  }
  return linhaAnterior[n]!;
}

function limiarDeTolerancia(tamanhoTermo: number): number {
  if (tamanhoTermo <= 4) return 1;
  if (tamanhoTermo <= 8) return 2;
  return 3;
}

/**
 * Busca instantânea com tolerância a erro de digitação (seção 6, item 11):
 * bate substring normalizada primeiro (caso comum, busca parcial "calabr…"),
 * e cai pra distância de Levenshtein palavra a palavra quando não bate —
 * é o que pega "calabreza" → Calabresa.
 */
export function correspondeComTolerancia(nome: string, termo: string): boolean {
  const nomeNormalizado = normalizarTexto(nome);
  const termoNormalizado = normalizarTexto(termo);
  if (!termoNormalizado) return true;
  if (nomeNormalizado.includes(termoNormalizado)) return true;

  const limiar = limiarDeTolerancia(termoNormalizado.length);
  const palavras = nomeNormalizado.split(/\s+/);
  return palavras.some((palavra) => distanciaLevenshtein(palavra, termoNormalizado) <= limiar);
}
