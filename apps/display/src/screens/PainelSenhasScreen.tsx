import { useEffect, useRef, useState } from "react";
import type { ComandaPronta } from "@castelinho/shared";
import { buscarSenhas } from "../lib/api";
import { tocarSenhaPronta } from "../lib/som";

interface PainelSenhasScreenProps {
  sinalAtualizacao: number;
}

const TIPO_LABEL: Record<string, string> = {
  balcao: "Balcão",
  retirada: "Retirada",
  delivery: "Delivery",
  mesa: "Mesa",
};

export default function PainelSenhasScreen({ sinalAtualizacao }: PainelSenhasScreenProps): JSX.Element {
  const [prontas, setProntas] = useState<ComandaPronta[]>([]);
  const idsConhecidos = useRef<Set<number>>(new Set());
  const primeiraCarga = useRef(true);

  useEffect(() => {
    buscarSenhas()
      .then((novas) => {
        const idsNovos = new Set(novas.map((c) => c.comandaId));
        const apareceuNova = [...idsNovos].some((id) => !idsConhecidos.current.has(id));
        if (!primeiraCarga.current && apareceuNova) tocarSenhaPronta();
        idsConhecidos.current = idsNovos;
        primeiraCarga.current = false;
        setProntas(novas);
      })
      .catch(() => {
        // rede fora do ar — mantém o último painel conhecido na tela
      });
  }, [sinalAtualizacao]);

  return (
    <div className="flex h-full flex-col bg-neutral-950 p-8 text-white">
      <h1 className="mb-6 text-center text-4xl font-bold">Pronto para retirar</h1>
      {prontas.length === 0 ? (
        <p className="flex-1 text-center text-2xl text-neutral-500">Nenhuma senha chamada no momento.</p>
      ) : (
        <div className="grid flex-1 grid-cols-3 gap-6 content-start">
          {prontas.map((comanda) => (
            <div
              key={comanda.comandaId}
              className="animate-[pulse_2s_ease-in-out_3] rounded-3xl border-4 border-castelinho-verde bg-emerald-950 p-8 text-center shadow-xl shadow-emerald-900/40"
            >
              <p className="text-xl uppercase tracking-widest text-emerald-300">
                {TIPO_LABEL[comanda.tipo] ?? comanda.tipo}
              </p>
              <p className="text-7xl font-black">
                {comanda.tipo === "mesa" ? comanda.mesaId : comanda.comandaId}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
