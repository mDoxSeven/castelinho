import { useComandaStore } from "../store/useComandaStore";
import { LuPrinter } from "react-icons/lu";
import { useEffect, useState } from "react";
import type { BairroTaxa, ComandaTipo } from "@castelinho/shared";
import { formatCentavos, reaisParaCentavos } from "../lib/shared-runtime";
import { Button, TextArea, TextInput } from "./ui";

interface ImpressaoAcoesProps {
  comandaId: number;
  tipo: ComandaTipo;
  totalCentavos: number;
  clienteId?: number | null;
  enderecoId?: number | null;
}

type Acao = "cozinha" | "conta" | "entregador" | "salvar";

export default function ImpressaoAcoes({
  comandaId,
  tipo,
  totalCentavos,
  clienteId,
  enderecoId,
}: ImpressaoAcoesProps): JSX.Element {
  const [executando, setExecutando] = useState<Acao | null>(null);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "aviso" | "erro"; texto: string } | null>(null);
  const [acaoFormulario, setAcaoFormulario] = useState<Acao>("entregador");
  const [pedidoPago, setPedidoPago] = useState(false);
  const [formularioAberto, setFormularioAberto] = useState(false);
  const [carregandoDados, setCarregandoDados] = useState(false);
  const [endereco, setEndereco] = useState("");
  const [bairro, setBairro] = useState("");
  const [bairros, setBairros] = useState<BairroTaxa[]>([]);
  const [complemento, setComplemento] = useState("");
  const [referencia, setReferencia] = useState("");
  const [telefone, setTelefone] = useState("");
  const [precisaTroco, setPrecisaTroco] = useState<"" | "sim" | "nao">("");
  const [taxaEntrega, setTaxaEntrega] = useState("0,00");
  const [subtotalItens, setSubtotalItens] = useState(totalCentavos);
  const [pagoCom, setPagoCom] = useState("");
  const [formaPagamento, setFormaPagamento] = useState<"dinheiro" | "pix" | "credito" | "debito" | "online">("dinheiro");

  useEffect(() => {
    window.castelinho.comandas.buscarComItens(comandaId).then((pedido) => {
      const forma = pedido?.pagamentoPrevisto;
      if (forma && ["dinheiro","pix","credito","debito","online"].includes(forma))
        setFormaPagamento(forma as typeof formaPagamento);
    }).catch(() => setMensagem({tipo: "erro", texto: "Falha ao consultar pagamento do pedido."}));
  }, [comandaId]);

  async function abrirFormulario(acao: Acao = "entregador"): Promise<void> {
    setAcaoFormulario(acao);
    setFormularioAberto(true);
    setMensagem(null);
    setCarregandoDados(true);
    try {
      const [cliente, enderecos, pedido, bairrosAtivos] = await Promise.all([
        clienteId != null ? window.castelinho.clientes.buscarPorId(clienteId) : Promise.resolve(null),
        clienteId != null ? window.castelinho.clientes.listarEnderecos(clienteId) : Promise.resolve([]),
        window.castelinho.comandas.buscarComItens(comandaId),
        tipo === "delivery" ? window.castelinho.bairros.listar() : Promise.resolve([]),
      ]);
      if (!pedido) throw new Error("Pedido inexistente.");
      setPedidoPago(pedido.status === "fechada");
      setSubtotalItens(pedido.totalCentavos - (pedido.taxaEntregaCentavos ?? 0));
      setTaxaEntrega(((pedido.taxaEntregaCentavos ?? 0) / 100).toFixed(2));
      const nota = pedido.dadosEntregaNota;
      const enderecoSalvo = enderecos.find(e => e.id === enderecoId);
      setEndereco(nota?.enderecoOuObservacao ?? enderecoSalvo?.endereco ?? "");
      setBairro(nota?.bairro ?? enderecoSalvo?.bairroNome ?? "");
      setBairros(bairrosAtivos.filter(b => b.ativo));
      setComplemento(nota?.complemento ?? enderecoSalvo?.complemento ?? "");
      setReferencia(nota?.referencia ?? enderecoSalvo?.referencia ?? "");
      setTelefone(nota?.telefoneCliente ?? cliente?.telefone ?? "");
      setPrecisaTroco(nota?.formaPagamento === "dinheiro" ? (nota.trocoParaCentavos != null ? "sim" : "nao") : "");
      setPagoCom(nota?.trocoParaCentavos != null ? (nota.trocoParaCentavos / 100).toFixed(2) : "");
      const forma = pedido.pagamentoPrevisto;
      if (forma && ["dinheiro","pix","credito","debito","online"].includes(forma)) setFormaPagamento(forma as typeof formaPagamento);
    } catch {
      setMensagem({tipo: "erro", texto: "Falha ao carregar os dados do pedido. Tente novamente."});
      setFormularioAberto(false);
    } finally { setCarregandoDados(false); }
  }

  async function imprimirCozinha(): Promise<void> {
    if (tipo === "delivery" || tipo === "retirada") { await abrirFormulario("cozinha"); return; }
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
    if (tipo === "delivery" || tipo === "retirada") { await abrirFormulario("conta"); return; }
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
    if (tipo === "retirada") {
      setExecutando(acaoFormulario);
      try {
        const salvo = await window.castelinho.impressao.salvarDadosNota(comandaId, {enderecoOuObservacao: "", valorAReceberCentavos: totalCentavos, telefoneCliente: telefone.trim()});
        if (!salvo.ok) { setMensagem({tipo:"erro",texto:salvo.mensagem}); return; }
        const resultado = acaoFormulario === "cozinha" ? await window.castelinho.impressao.imprimirCozinha(comandaId) : acaoFormulario === "conta" ? await window.castelinho.impressao.imprimirConta(comandaId) : null;
        if (resultado && !resultado.ok) { setMensagem({tipo:"erro",texto:resultado.mensagem}); return; }
        setMensagem(resultado && !resultado.dado.impresso ? {tipo:"aviso",texto:resultado.dado.mensagem ?? "Nota na fila de impressão."} : {tipo:"ok",texto:resultado ? "Nota impressa." : "Telefone salvo."});
        setFormularioAberto(false);
        await useComandaStore.getState().carregar(comandaId);
      } catch { setMensagem({tipo:"erro",texto:"Não foi possível salvar ou imprimir. Confira a fila."}); }
      finally { setExecutando(null); }
      return;
    }
    if (endereco.trim().length === 0) {
      setMensagem({ tipo: "erro", texto: "Digite o endereço de entrega." });
      return;
    }

    if (!bairro.trim()) { setMensagem({tipo:"erro",texto:"Informe o bairro da entrega."}); return; }
    let taxaConfirmada: number;
    try { taxaConfirmada = reaisParaCentavos(taxaEntrega); }
    catch { setMensagem({tipo: "erro", texto: "Informe uma taxa de entrega valida."}); return; }
    if (!Number.isSafeInteger(taxaConfirmada) || taxaConfirmada < 0) {
      setMensagem({tipo: "erro", texto: "Informe uma taxa de entrega valida."}); return;
    }
    let trocoParaCentavos: number | undefined;
    if (formaPagamento === "dinheiro" && !pedidoPago && !precisaTroco) {
      setMensagem({tipo: "erro", texto: "Confirme se o cliente precisa de troco."});
      return;
    }
    if (formaPagamento === "dinheiro" && !pedidoPago && precisaTroco === "sim") {
      if (!pagoCom.trim()) {
        setMensagem({tipo: "erro", texto: "Informe o valor em Troco para quanto."});
        return;
      }
      try { trocoParaCentavos = reaisParaCentavos(pagoCom); }
      catch { setMensagem({tipo: "erro", texto: "Informe um valor valido para o troco."}); return; }
      if (!Number.isSafeInteger(trocoParaCentavos) || trocoParaCentavos <= totalComEntrega) {
        setMensagem({tipo: "erro", texto: "Para precisar de troco, o valor informado deve ser maior que o total do pedido."}); return;
      }
    }
    setExecutando(acaoFormulario);
    setMensagem(null);
    try {
      const dados = {
        enderecoOuObservacao: endereco.trim(), bairro: bairro.trim(), complemento: complemento.trim() || undefined,
        referencia: referencia.trim() || undefined, telefoneCliente: telefone.trim() || undefined,
        valorAReceberCentavos: totalComEntrega, taxaEntregaCentavos: taxaConfirmada, trocoParaCentavos, formaPagamento,
      };
      // Persiste endereço e taxa inclusive antes de receber ou imprimir a conta.
      const salvo = await window.castelinho.impressao.salvarDadosNota(comandaId, dados);
      if (!salvo.ok) { setMensagem({tipo:"erro",texto:salvo.mensagem}); return; }
      await useComandaStore.getState().carregar(comandaId);
      if (acaoFormulario === "salvar") { setMensagem({tipo:"ok",texto:"Dados da entrega salvos."}); setFormularioAberto(false); return; }
      const resultado = acaoFormulario === "cozinha"
        ? await window.castelinho.impressao.imprimirCozinha(comandaId)
        : acaoFormulario === "conta" ? await window.castelinho.impressao.imprimirConta(comandaId)
        : await window.castelinho.impressao.imprimirEntregador(comandaId, dados);
      if (!resultado.ok) { setMensagem({tipo: "erro", texto: resultado.mensagem}); return; }
      setMensagem(resultado.dado.impresso ? {tipo: "ok", texto: "Nota impressa com os dados da entrega."}
        : {tipo: "aviso", texto: resultado.dado.mensagem ?? "A nota ficou na fila de impressao."});
      setFormularioAberto(false);
      await useComandaStore.getState().carregar(comandaId);
    } catch { setMensagem({tipo: "erro", texto: "Falha ao imprimir. Confira a fila antes de tentar novamente."}); }
    finally { setExecutando(null); }
  }

  let taxaDigitada = 0;
  try { taxaDigitada = reaisParaCentavos(taxaEntrega); } catch { /* O formulário valida antes de salvar. */ }
  const totalComEntrega = subtotalItens + Math.max(0, taxaDigitada);
  const valorAReceber = pedidoPago || formaPagamento === "online" ? 0
    : totalComEntrega + (formaPagamento === "credito" ? Math.round(totalComEntrega * 0.05) : 0);
  const troco = formaPagamento === "dinheiro" && precisaTroco === "sim" && pagoCom.trim()
    ? Math.max(0, Number(pagoCom.replace(",", ".")) * 100 - valorAReceber) : 0;

  const corMensagem =
    mensagem?.tipo === "erro"
      ? "bg-red-100 text-red-800"
      : mensagem?.tipo === "aviso"
        ? "bg-amber-100 text-amber-800"
        : "bg-emerald-100 text-emerald-800";

  return (
    <div className="border-t border-neutral-200 p-4">
      {mensagem && <p className={`mb-3 rounded-xl px-3 py-2 text-sm ${corMensagem}`}>{mensagem.texto}</p>}

      <div className="grid gap-2">
        {(tipo === "delivery" || tipo === "retirada") && <Button variant="neutral" onClick={() => abrirFormulario("salvar")} disabled={executando != null}>{tipo === "delivery" ? "Dados da entrega e taxa" : "Telefone do cliente (opcional)"}</Button>}
        <Button variant="neutral" className="flex-1" onClick={imprimirCozinha} disabled={executando != null}>
          <LuPrinter aria-hidden className="h-4 w-4 shrink-0" />
          {executando === "cozinha" ? "Imprimindo…" : "Imprimir via da cozinha"}
        </Button>
        <Button variant="neutral" className="flex-1" onClick={imprimirConta} disabled={executando != null}>
          <LuPrinter aria-hidden className="h-4 w-4 shrink-0" />
          {executando === "conta" ? "Imprimindo…" : "Imprimir conta para o cliente"}
        </Button>
        {tipo === "delivery" && (
          <Button className="flex-1" onClick={() => abrirFormulario("entregador")} disabled={executando != null}>
            Nota do entregador
          </Button>
        )}
      </div>

      {formularioAberto && (
        <div role="dialog" aria-modal="true" aria-label={tipo === "retirada" ? "Dados da retirada" : "Confirmar entrega e pagamento"} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-xl bg-white p-5">
          <h2 className="text-lg font-bold">{tipo === "retirada" ? "Dados da retirada" : "Confirmar entrega e pagamento"}</h2>
          {mensagem?.tipo === "erro" && <p role="alert" className="text-red-700">{mensagem.texto}</p>}
          {carregandoDados && <p className="text-xs text-neutral-400">Carregando endereço salvo…</p>}
          {tipo === "delivery" && <>
          <TextArea
            value={endereco}
            onChange={(e) => setEndereco(e.target.value)}
            placeholder="Endereço (rua e número)"
            rows={2}
          />
          <label className="block text-sm font-bold">Bairro
            <TextInput aria-label="Bairro" list="bairros-entrega" value={bairro} onChange={e => {
              const nome = e.target.value; setBairro(nome);
              const cadastrado = bairros.find(b => b.nome.toLocaleLowerCase() === nome.trim().toLocaleLowerCase());
              if (cadastrado && !pedidoPago) setTaxaEntrega((cadastrado.taxaCentavos / 100).toFixed(2));
            }} placeholder="Digite ou selecione o bairro" className="mt-1 h-10 w-full" />
            <datalist id="bairros-entrega">{bairros.map(b => <option key={b.id} value={b.nome} />)}</datalist>
          </label>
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
          </>}
          <div className="flex gap-2">
            <TextInput
              aria-label="Telefone do cliente" inputMode="tel"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              placeholder="Telefone (opcional)"
              className="h-10 flex-1"
            />

          </div>
          {tipo === "delivery" && <>
          <label className="block text-sm font-bold">Taxa de entrega
            <TextInput aria-label="Taxa de entrega" inputMode="decimal" value={taxaEntrega}
              disabled={pedidoPago || carregandoDados || executando != null}
              onChange={e => setTaxaEntrega(e.target.value)} className="mt-1 h-10 w-full" />
          </label>
          {formaPagamento === "dinheiro" && !pedidoPago && (
            <div className="space-y-2">
              <label className="block text-sm font-bold">Precisa de troco?
                <select aria-label="Precisa de troco?" value={precisaTroco}
                  disabled={executando != null || carregandoDados}
                  onChange={e => { setPrecisaTroco(e.target.value as typeof precisaTroco); setPagoCom(""); }}
                  className="mt-1 h-10 w-full rounded-lg border px-2">
                  <option value="">Selecione</option>
                  <option value="nao">Não</option>
                  <option value="sim">Sim</option>
                </select>
              </label>
              {precisaTroco === "sim" && (
                <label className="block text-sm font-bold">Troco para quanto?
                  <TextInput aria-label="Troco para quanto?" value={pagoCom}
                    disabled={executando != null || carregandoDados}
                    onChange={e => setPagoCom(e.target.value)}
                    placeholder="Ex.: 100,00" inputMode="decimal" required className="mt-1 h-10 w-full" />
                </label>
              )}
            </div>
          )}
          <p>Subtotal dos itens: {formatCentavos(subtotalItens)}</p>
          <p className="font-bold">Total com entrega: {formatCentavos(totalComEntrega + (formaPagamento === "credito" ? Math.round(totalComEntrega * 0.05) : 0))}</p>
          <p className="font-bold">A receber na entrega {formatCentavos(valorAReceber)}</p>
          {formaPagamento === "credito" && !pedidoPago && <p>Inclui credito +5% de {formatCentavos(Math.round(totalComEntrega * 0.05))}</p>}
          {formaPagamento === "dinheiro" && !pedidoPago && <p>Troco a levar {formatCentavos(Number.isFinite(troco) ? Math.round(troco) : 0)}</p>}
          {formaPagamento === "pix" && !pedidoPago && <p>O QR Code Pix sera incluido na nota.</p>}
          {pedidoPago && <p className="font-bold">Pedido ja pago.</p>}
          <label className="block text-sm">Pagamento na entrega
            <select aria-label="Pagamento na entrega" disabled={pedidoPago || executando != null} className="ml-2 h-10 rounded-lg border px-2" value={formaPagamento} onChange={(e) => { setFormaPagamento(e.target.value as typeof formaPagamento); setPrecisaTroco(""); setPagoCom(""); }}>
              <option value="online">Pago online pelo app</option><option value="dinheiro">Dinheiro</option><option value="pix">Pix</option><option value="debito">Debito</option><option value="credito">Credito (+5%)</option>
            </select>
          </label>
          </>}
          <Button
            variant="secondary"
            className="h-10 w-full"
            onClick={imprimirEntregador}
            disabled={executando != null || carregandoDados}
          >
            {executando ? "Aguarde…" : acaoFormulario === "salvar" ? "Salvar dados" : acaoFormulario === "conta" ? "Imprimir conta" : acaoFormulario === "cozinha" ? "Imprimir via da cozinha" : "Imprimir nota do entregador"}
          </Button>
          <Button variant="ghost" disabled={executando != null} onClick={() => setFormularioAberto(false)}>Cancelar</Button>
          </div>
        </div>
      )}
    </div>
  );
}
