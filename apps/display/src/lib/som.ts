function criarContexto(): AudioContext | null {
  try {
    const Classe =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Classe ? new Classe() : null;
  } catch {
    return null;
  }
}

function tocarTom(frequencia: number, duracaoMs: number): void {
  const ctx = criarContexto();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const ganho = ctx.createGain();
  osc.frequency.value = frequencia;
  osc.connect(ganho);
  ganho.connect(ctx.destination);
  ganho.gain.setValueAtTime(0.25, ctx.currentTime);
  osc.start();
  osc.stop(ctx.currentTime + duracaoMs / 1000);
  osc.onended = () => void ctx.close();
}

export function tocarNovoPedido(): void {
  tocarTom(880, 150);
}

export function tocarSenhaPronta(): void {
  tocarTom(660, 200);
  setTimeout(() => tocarTom(880, 250), 220);
}
