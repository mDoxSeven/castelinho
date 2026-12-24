import { useEffect, useState } from "react";
import type {
  LancamentoFuncionario,
  TipoLancamentoFuncionario,
} from "@castelinho/shared";
import { formatCentavos, reaisParaCentavos } from "../lib/shared-runtime";
import { hojeIso } from "../lib/datas";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Select,
  TextInput,
} from "./ui";

export default function PagamentosEquipe(): JSX.Element {
  const [dataInicioFinanceiro, setDataInicio] = useState(
    () => hojeIso().slice(0, 8) + "01",
  );
  const [dataFimFinanceiro, setDataFim] = useState(hojeIso);
  const [lancamentosFuncionarios, setLancamentosFuncionarios] = useState<
    LancamentoFuncionario[] | null
  >(null);
  const [funcionarioNome, setFuncionarioNome] = useState("");
  const [tipoFuncionario, setTipoFuncionario] =
    useState<TipoLancamentoFuncionario>("pagamento");
  const [valorFuncionario, setValorFuncionario] = useState("");
  const [dataFuncionario, setDataFuncionario] = useState(hojeIso);
  const [descricaoFuncionario, setDescricaoFuncionario] = useState("");
  const [mensagemFinanceira, setMensagemFinanceira] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [revisao, setRevisao] = useState(0);

  useEffect(() => {
    let ativo = true;
    setLancamentosFuncionarios(null);
    window.castelinho.relatorios
      .listarLancamentosFuncionarios(dataInicioFinanceiro, dataFimFinanceiro)
      .then((itens) => {
        if (ativo) setLancamentosFuncionarios(itens);
      })
      .catch(() => {
        if (ativo) {
          setLancamentosFuncionarios([]);
          setMensagemFinanceira("Confira o período e tente novamente.");
        }
      });
    return () => {
      ativo = false;
    };
  }, [dataInicioFinanceiro, dataFimFinanceiro, revisao]);

  async function salvarLancamentoFuncionario(): Promise<void> {
    let valorCentavos: number;
    try {
      valorCentavos = reaisParaCentavos(valorFuncionario);
    } catch {
      valorCentavos = 0;
    }
    if (!funcionarioNome.trim() || valorCentavos <= 0) {
      setMensagemFinanceira("Informe funcionário e valor maior que zero.");
      return;
    }
    setOcupado(true);
    try {
      const resultado =
        await window.castelinho.relatorios.registrarLancamentoFuncionario({
          funcionarioNome,
          tipo: tipoFuncionario,
          valorCentavos,
          dataCompetencia: dataFuncionario,
          descricao: descricaoFuncionario,
        });
      if (!resultado.ok) {
        setMensagemFinanceira(resultado.mensagem);
        return;
      }
      setFuncionarioNome("");
      setValorFuncionario("");
      setDescricaoFuncionario("");
      setMensagemFinanceira("Lançamento registrado.");
      setRevisao((valor) => valor + 1);
    } catch {
      setMensagemFinanceira("Não foi possível registrar o lançamento.");
    } finally {
      setOcupado(false);
    }
  }

  async function removerLancamentoFuncionario(id: number): Promise<void> {
    if (!window.confirm("Excluir este lançamento de funcionário?")) return;
    setOcupado(true);
    try {
      const resultado =
        await window.castelinho.relatorios.excluirLancamentoFuncionario(id);
      setMensagemFinanceira(
        resultado.ok ? "Lançamento excluído." : resultado.mensagem,
      );
      if (resultado.ok) setRevisao((valor) => valor + 1);
    } catch {
      setMensagemFinanceira("Não foi possível excluir o lançamento.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Card id="funcionarios" tabIndex={-1} className="mb-8">
      <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">
        Pagamentos e descontos de funcionários
      </h2>
      <p className="mb-4 text-xs text-neutral-500">
        Registre salários, adiantamentos e descontos da equipe.
      </p>
      <div className="mb-4 flex flex-wrap gap-3">
        <Field label="De">
          <TextInput
            type="date"
            value={dataInicioFinanceiro}
            onChange={(e) => setDataInicio(e.target.value)}
          />
        </Field>
        <Field label="Até">
          <TextInput
            type="date"
            value={dataFimFinanceiro}
            onChange={(e) => setDataFim(e.target.value)}
          />
        </Field>
      </div>
      <div className="mb-4 flex flex-wrap items-end gap-2 rounded-xl bg-neutral-50 p-3">
        <Field label="Funcionário" className="w-48">
          <TextInput
            value={funcionarioNome}
            onChange={(e) => setFuncionarioNome(e.target.value)}
            placeholder="Nome"
          />
        </Field>
        <Field label="Tipo" className="w-36">
          <Select
            value={tipoFuncionario}
            onChange={(e) =>
              setTipoFuncionario(e.target.value as TipoLancamentoFuncionario)
            }
          >
            <option value="pagamento">Pagamento</option>
            <option value="desconto">Desconto</option>
          </Select>
        </Field>
        <Field label="Valor (R$)" className="w-32">
          <TextInput
            value={valorFuncionario}
            onChange={(e) => setValorFuncionario(e.target.value)}
            placeholder="0,00"
          />
        </Field>
        <Field label="Data" className="w-40">
          <TextInput
            type="date"
            value={dataFuncionario}
            onChange={(e) => setDataFuncionario(e.target.value)}
          />
        </Field>
        <Field label="Descrição" className="w-52">
          <TextInput
            value={descricaoFuncionario}
            onChange={(e) => setDescricaoFuncionario(e.target.value)}
            placeholder="Salário, adiantamento…"
          />
        </Field>
        <Button
          size="sm"
          disabled={ocupado}
          onClick={salvarLancamentoFuncionario}
        >
          Registrar
        </Button>
      </div>
      {mensagemFinanceira && (
        <p className="mb-3 text-xs text-neutral-500">{mensagemFinanceira}</p>
      )}
      {lancamentosFuncionarios === null ? (
        <p className="text-sm text-neutral-500">Carregando…</p>
      ) : lancamentosFuncionarios.length === 0 ? (
        <EmptyState>Nenhum lançamento de funcionário no período.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-neutral-500">
                <th className="py-2 pr-3">Data</th>
                <th className="px-2 py-2">Funcionário</th>
                <th className="px-2 py-2">Tipo</th>
                <th className="px-2 py-2">Descrição</th>
                <th className="px-2 py-2 text-right">Valor</th>
                <th className="pl-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {lancamentosFuncionarios.map((lancamento) => (
                <tr key={lancamento.id} className="border-b border-neutral-100">
                  <td className="py-2 pr-3 text-neutral-500">
                    {new Date(
                      `${lancamento.dataCompetencia}T12:00:00`,
                    ).toLocaleDateString("pt-BR")}
                  </td>
                  <td className="px-2 py-2 font-medium text-neutral-800">
                    {lancamento.funcionarioNome}
                  </td>
                  <td className="px-2 py-2">
                    <Badge
                      tone={
                        lancamento.tipo === "pagamento" ? "warning" : "success"
                      }
                    >
                      {lancamento.tipo === "pagamento"
                        ? "Pagamento"
                        : "Desconto"}
                    </Badge>
                  </td>
                  <td className="px-2 py-2 text-neutral-500">
                    {lancamento.descricao ?? "—"}
                  </td>
                  <td className="px-2 py-2 text-right font-semibold">
                    {formatCentavos(lancamento.valorCentavos)}
                  </td>
                  <td className="pl-2 py-2 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={ocupado}
                      onClick={() =>
                        removerLancamentoFuncionario(lancamento.id)
                      }
                    >
                      Excluir
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
