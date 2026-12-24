import { useEffect, useState } from "react";
import { conectarRealtime } from "./lib/realtime";
import ConexaoBanner from "./components/ConexaoBanner";
import KdsScreen from "./screens/KdsScreen";
import PainelSenhasScreen from "./screens/PainelSenhasScreen";
import CardapioClienteScreen from "./screens/CardapioClienteScreen";
import GarcomScreen from "./screens/GarcomScreen";

type Tela = "kds" | "senhas" | "mesa" | "garcom";

const POLLING_DE_SEGURANCA_MS = 20_000;

function lerTelaDaUrl(): Tela | null {
  const valor = new URLSearchParams(window.location.search).get("tela");
  return valor === "kds" || valor === "senhas" || valor === "mesa" || valor === "garcom" ? valor : null;
}

/** `?tela=mesa` sempre carrega com `mesaId`/`numero` na URL — vem do QR impresso, nunca digitado à mão. */
function lerParametrosDaMesa(): { mesaId: number; numero: number; assinatura: string } | null {
  const params = new URLSearchParams(window.location.search);
  const mesaId = Number(params.get("mesaId"));
  const numero = Number(params.get("numero"));
  const assinatura = params.get("assinatura");
  return Number.isInteger(mesaId) && mesaId > 0 && Number.isInteger(numero) && numero > 0 &&
    assinatura && /^[a-f0-9]{64}$/.test(assinatura) ? { mesaId, numero, assinatura } : null;
}

export default function App(): JSX.Element {
  const [tela, setTela] = useState<Tela | null>(lerTelaDaUrl);
  const [conectado, setConectado] = useState(false);
  const [sinalAtualizacao, setSinalAtualizacao] = useState(0);

  useEffect(() => {
    // A tela do cliente (QR de mesa) é só leitura via fetch avulso — não
    // precisa de WS nem do polling de segurança do KDS/senhas.
    if (tela === "mesa") return;

    const protocolo = window.location.protocol === "https:" ? "wss" : "ws";
    const cliente = conectarRealtime(`${protocolo}://${window.location.host}/ws`, {
      onConectado: () => {
        setConectado(true);
        setSinalAtualizacao((n) => n + 1);
      },
      onDesconectado: () => setConectado(false),
      onEvento: () => setSinalAtualizacao((n) => n + 1),
    });

    // Rede local falha (seção 14) — mesmo com WS ok, um polling de segurança
    // garante que a tela nunca fique presa num estado velho por muito tempo.
    const intervalo = setInterval(() => setSinalAtualizacao((n) => n + 1), POLLING_DE_SEGURANCA_MS);

    return () => {
      cliente.fechar();
      clearInterval(intervalo);
    };
  }, [tela]);

  if (tela == null) {
    return (
      <div className="relative flex h-full flex-col items-center justify-center gap-8 overflow-hidden bg-neutral-950 text-white">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-castelinho-vermelho/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-16 h-[28rem] w-[28rem] rounded-full bg-castelinho-verde/20 blur-3xl" />
        <h1 className="relative text-3xl font-bold tracking-tight">Castelinho — escolha a tela</h1>
        <div className="relative flex gap-4">
          <button
            type="button"
            onClick={() => setTela("kds")}
            className="h-16 rounded-2xl bg-castelinho-vermelho px-8 text-xl font-bold shadow-lg shadow-black/30 transition hover:bg-castelinho-vermelho-escuro active:scale-95"
          >
            Preparar pedidos
          </button>
          <button
            type="button"
            onClick={() => setTela("senhas")}
            className="h-16 rounded-2xl bg-castelinho-verde px-8 text-xl font-bold shadow-lg shadow-black/30 transition hover:bg-castelinho-verde-escuro active:scale-95"
          >
            Ver pedidos prontos
          </button>
          <button
            type="button"
            onClick={() => setTela("garcom")}
            className="h-16 rounded-2xl bg-amber-500 px-8 text-xl font-bold text-neutral-950 shadow-lg shadow-black/30 transition hover:bg-amber-400 active:scale-95"
          >
            Anotar pedidos nas mesas
          </button>
        </div>
      </div>
    );
  }

  if (tela === "mesa") {
    const parametros = lerParametrosDaMesa();
    if (!parametros) {
      return (
        <div className="flex h-full items-center justify-center bg-neutral-50 p-6 text-center">
          <p className="text-neutral-500">QR inválido — peça pra equipe reimprimir a ficha da mesa.</p>
        </div>
      );
    }
    return <CardapioClienteScreen {...parametros} />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ConexaoBanner conectado={conectado} />
      <div className="min-h-0 flex-1">{tela === "garcom" ? (
        <GarcomScreen sinalAtualizacao={sinalAtualizacao} />
      ) : tela === "kds" ? (
        <KdsScreen sinalAtualizacao={sinalAtualizacao} />
      ) : (
        <PainelSenhasScreen sinalAtualizacao={sinalAtualizacao} />
      )}</div>
    </div>
  );
}
