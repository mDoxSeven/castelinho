/** Mesmo padrão de beep por osciladores usado no painel de TV (apps/display/src/lib/som.ts) — sem arquivo de áudio. */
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

export function tocarChamadoGarcom(): void {
  tocarTom(740, 180);
  setTimeout(() => tocarTom(740, 180), 220);
}

/** Tom mais grave e em 3 batidas — diferencia de "chamar garçom" no ouvido, sem precisar olhar a tela. */
export function tocarPedidoSugerido(): void {
  tocarTom(520, 150);
  setTimeout(() => tocarTom(520, 150), 190);
  setTimeout(() => tocarTom(660, 220), 380);
}
