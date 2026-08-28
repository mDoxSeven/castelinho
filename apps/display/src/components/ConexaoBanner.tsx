interface ConexaoBannerProps {
  conectado: boolean;
}

/** Faixa vermelha fixa quando cai a conexão com o caixa (seção 7.2) — a tela mantém o último estado conhecido embaixo. */
export default function ConexaoBanner({ conectado }: ConexaoBannerProps): JSX.Element | null {
  if (conectado) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-50 bg-red-700 py-2 text-center text-lg font-bold uppercase tracking-wide text-white shadow-lg shadow-black/30">
      Sem conexão com o caixa — tentando reconectar…
    </div>
  );
}
