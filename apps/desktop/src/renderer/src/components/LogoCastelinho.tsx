interface LogoCastelinhoProps {
  className?: string;
}

/**
 * Lê de `public/logo-castelinho.png` (servido como arquivo estático, não
 * importado pelo bundler) — assim, se o arquivo ainda não tiver sido salvo
 * na pasta, o build não quebra: só some o ícone via onError. Caminho
 * relativo (não `/logo-castelinho.png`): o build de produção carrega o HTML
 * via `file://`, onde um caminho absoluto resolve pra raiz do sistema de
 * arquivos, não pra pasta do app — só funcionava por acidente no dev server.
 */
export default function LogoCastelinho({ className }: LogoCastelinhoProps): JSX.Element {
  return (
    <img
      src="./logo-castelinho.png"
      alt="Pizzaria Castelinho"
      className={className}
      onError={(e) => {
        (e.currentTarget as HTMLImageElement).style.display = "none";
      }}
    />
  );
}
