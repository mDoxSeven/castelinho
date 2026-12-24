interface Atalho {
  id: string;
  rotulo: string;
}

export default function AtalhosDaTela({ atalhos }: { atalhos: readonly Atalho[] }): JSX.Element {
  return (
    <nav aria-label="Seções desta tela" className="mb-5 flex flex-wrap gap-2">
      {atalhos.map(({ id, rotulo }) => (
        <button key={id} type="button"
          className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-semibold text-stone-700 hover:border-stone-400"
          onClick={() => {
            const secao = document.getElementById(id);
            secao?.focus({ preventScroll: true });
            secao?.scrollIntoView({ block: "start" });
          }}>
          {rotulo}
        </button>
      ))}
    </nav>
  );
}
