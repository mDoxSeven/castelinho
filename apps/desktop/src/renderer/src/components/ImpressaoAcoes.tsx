import { useState } from "react";
import type { ComandaTipo } from "@castelinho/shared";
import { formatCentavos, reaisParaCentavos } from "../lib/shared-runtime";
import { Button, TextArea, TextInput } from "./ui";

interface ImpressaoAcoesProps {
  comandaId: number;
  tipo: ComandaTipo;
  totalCentavos: number;
  clienteId?: number | null;
  enderecoId?: number | null;
}

type Acao = "cozinha" | "conta" | "entregador";

export default function ImpressaoAcoes({
  comandaId,
  tipo,
  totalCentavos,
  clienteId,
  enderecoId,
}: ImpressaoAcoesProps): JSX.Element {
  const [executando, setExecutando] = useState<Acao | null>(null);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "aviso" | "erro"; texto: string } | null>(null);
  const [formularioAberto, setFormularioAberto] = useState(false);
  const [carregandoDados, setCarregandoDados] = useState(false);
  const [endereco, setEndereco] = useState("");
  const [complemento, setComplemento] = useState("");
  const [referencia, setReferencia] = useState("");
  const [telefone, setTelefone] = useState("");
  const [pagoCom, setPagoCom] = useState("");

  async function abrirFormulario(): Promise<void> {
    const abrindo = !formularioAberto;
    setFormularioAberto(abrindo);
    if (!abrindo || endereco.trim().length > 0) return;

    setCarregandoDados(true);
    const [cliente, enderecos] = await Promise.all([
      clienteId != null ? window.castelinho.clientes.buscarPorId(clienteId) : Promise.resolve(null),
      clienteId != null ? window.castelinho.clientes.listarEnderecos(clienteId) : Promise.resolve([]),
    ]);
    const enderecoSalvo = enderecos.find((e) => e.id === enderecoId);
    if (enderecoSalvo) {
      setEndereco(enderecoSalvo.endereco + (enderecoSalvo.bairroNome ? ` — ${enderecoSalvo.bairroNome}` : ""));
      setComplemento(enderecoSalvo.complemento ?? "");
      setReferencia(enderecoSalvo.referencia ?? "");
    }
    if (cliente) setTelefone(cliente.telefone);
    setCarregandoDados(false);
  }

  async function imprimirCozinha(): Promise<void> {
    setExecutando("cozinha");
    setMensagem(null);
    const resultado = await window.castelinho.impressao.imprimirCozinha(comandaId);
    setExecutando(null);
    if (!resultado.ok) {
      setMensagem({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    setMensagem(
      resultado.dado.impresso
        ? { tipo: "ok", texto: "Via da cozinha impressa." }
        : { tipo: "aviso", texto: resultado.dado.mensagem ?? "Ficou na fila de impressão." },
    );
  }

  async function imprimirConta(): Promise<void> {
    setExecutando("conta");
    setMensagem(null);
    const resultado = await window.castelinho.impressao.imprimirConta(comandaId);
    setExecutando(null);
    if (!resultado.ok) {
      setMensagem({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    setMensagem(
      resultado.dado.impresso
        ? { tipo: "ok", texto: "Conta impressa." }
        : { tipo: "aviso", texto: resultado.dado.mensagem ?? "Ficou na fila de impressão." },
    );
  }

  async function imprimirEntregador(): Promise<void> {
    if (endereco.trim().length === 0) {
      setMensagem({ tipo: "erro", texto: "Digite o endereço de entrega." });
      return;
    }

    let trocoParaCentavos: number | undefined;
    if (pagoCom.trim().length > 0) {
      const valorPago = reaisParaCentavos(pagoCom);
      if (valorPago > totalCentavos) trocoParaCentavos = valorPago;
    }

    setExecutando("entregador");
    setMensagem(null);
    const resultado = await window.castelinho.impressao.imprimirEntregador(comandaId, {
      enderecoOuObservacao: endereco.trim(),
      complemento: complemento.trim() || undefined,
      referencia: referencia.trim() || undefined,
      telefoneCliente: telefone.trim() || undefined,
      valorAReceberCentavos: totalCentavos,
      trocoParaCentavos,
    });
    setExecutando(null);
    if (!resultado.ok) {
      setMensagem({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    setMensagem(
      resultado.dado.impresso
        ? { tipo: "ok", texto: "Nota do entregador impressa." }
        : { tipo: "aviso", texto: resultado.dado.mensagem ?? "Ficou na fila de impressão." },
    );
    if (resultado.dado.impresso) setFormularioAberto(false);
  }

  const corMensagem =
    mensagem?.tipo === "erro"
      ? "bg-red-100 text-red-800"
      : mensagem?.tipo === "aviso"
        ? "bg-amber-100 text-amber-800"
        : "bg-emerald-100 text-emerald-800";

  return (
    <div className="border-t border-neutral-200 p-4">
      {mensagem && <p className={`mb-3 rounded-xl px-3 py-2 text-sm ${corMensagem}`}>{mensagem.texto}</p>}

      <div className="flex flex-wrap gap-2">
        <Button variant="neutral" className="flex-1" onClick={imprimirCozinha} disabled={executando != null}>
          {executando === "cozinha" ? "Imprimindo…" : "Imprimir cozinha"}
        </Button>
        <Button variant="neutral" className="flex-1" onClick={imprimirConta} disabled={executando != null}>
          {executando === "conta" ? "Imprimindo…" : "Imprimir conta"}
        </Button>
        {tipo === "delivery" && (
          <Button className="flex-1" onClick={abrirFormulario} disabled={executando != null}>
            Nota do entregador
          </Button>
        )}
      </div>

      {formularioAberto && (
        <div className="mt-3 space-y-2 rounded-xl bg-neutral-50 p-3">
          {carregandoDados && <p className="text-xs text-neutral-400">Carregando endereço salvo…</p>}
          <TextArea
            value={endereco}
            onChange={(e) => setEndereco(e.target.value)}
            placeholder="Endereço completo (rua, número, bairro)"
            rows={2}
          />
          <TextInput
            value={complemento}
            onChange={(e) => setComplemento(e.target.value)}
            placeholder="Complemento (opcional)"
            className="h-10"
          />
          <TextInput
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="Ponto de referência (opcional)"
            className="h-10"
          />
          <div className="flex gap-2">
            <TextInput
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              placeholder="Telefone (opcional)"
              className="h-10 flex-1"
            />
            <TextInput
              value={pagoCom}
              onChange={(e) => setPagoCom(e.target.value)}
              placeholder="Cliente paga com quanto? (opcional)"
              className="h-10 flex-1"
            />
          </div>
          <p className="text-xs text-neutral-500">A receber: {formatCentavos(totalCentavos)}</p>
          <Button
            variant="secondary"
            className="h-10 w-full"
            onClick={imprimirEntregador}
            disabled={executando != null}
          >
            {executando === "entregador" ? "Imprimindo…" : "Imprimir nota do entregador"}
          </Button>
        </div>
      )}
    </div>
  );
}
