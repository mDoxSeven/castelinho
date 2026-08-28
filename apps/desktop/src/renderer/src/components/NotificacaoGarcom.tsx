import { useEffect, useRef } from "react";
import { useGarcomStore } from "../store/useGarcomStore";
import { tocarChamadoGarcom } from "../lib/som";

/**
 * Banner fixo, visível em cima de qualquer tela do app (montado no App.tsx),
 * pra chamada de garçom nunca passar despercebida só porque o operador está
 * no meio de outro pedido.
 */
export default function NotificacaoGarcom(): JSX.Element | null {
  const iniciar = useGarcomStore((s) => s.iniciar);
  const chamadas = useGarcomStore((s) => s.chamadas);
  const atender = useGarcomStore((s) => s.atender);
  const quantidadeAnterior = useRef(0);

  useEffect(() => {
    iniciar();
  }, [iniciar]);

  useEffect(() => {
    if (chamadas.length > quantidadeAnterior.current) tocarChamadoGarcom();
    quantidadeAnterior.current = chamadas.length;
  }, [chamadas.length]);

  if (chamadas.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[100] flex w-80 flex-col gap-2">
      {chamadas.map((chamada) => (
        <div
          key={chamada.id}
          className="flex items-center gap-3 rounded-2xl bg-castelinho-verde px-4 py-3 text-white shadow-2xl ring-1 ring-black/5 animate-fade-in-up"
        >
          <span className="text-2xl">🔔</span>
          <div className="flex-1">
            <p className="font-bold">
              {chamada.numero != null ? `Mesa ${chamada.numero}` : "Mesa"} chamou o garçom
            </p>
            <p className="text-xs text-white/80">
              {new Date(chamada.chamadoEm).toLocaleTimeString("pt-BR")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => atender(chamada.id)}
            className="h-9 shrink-0 rounded-lg bg-white/20 px-3 text-sm font-semibold transition hover:bg-white/30"
          >
            Atendido
          </button>
        </div>
      ))}
    </div>
  );
}
