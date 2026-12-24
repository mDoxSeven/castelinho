import PagamentosEquipe from "../components/PagamentosEquipe";
import { useEffect, useState } from "react";
import type { AcessoOperadorInput, NovoOperadorInput, PerfilCodigo, Resultado, Usuario } from "@castelinho/shared";
import { PERFIS } from "@castelinho/shared/dist/types";
import { Banner, Button, Card, Field, PageHeader, Select, TextInput } from "../components/ui";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { useSessionStore } from "../store/useSessionStore";

const PERFIL_LABEL: Record<PerfilCodigo, string> = {
  administrador: "Administrador", gerente: "Gerente", caixa: "Caixa",
  garcom: "Garçom", cozinha: "Cozinha", entregador: "Entregador (cadastro)",
};

const VAZIO: NovoOperadorInput = { nome: "", perfil: "caixa", pin: "" };

export default function EquipeScreen(): JSX.Element {
  const voltar = useNavegacaoStore((s) => s.fecharEquipe);
  const usuarioAtual = useSessionStore((s) => s.usuario);
  const [equipe, setEquipe] = useState<Usuario[]>([]);
  const [novo, setNovo] = useState<NovoOperadorInput>(VAZIO);
  const [redefinindo, setRedefinindo] = useState<number | null>(null);
  const [novoPin, setNovoPin] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  async function carregar(): Promise<void> {
    try {
      const resultado = await window.castelinho.usuarios.listar();
      if (resultado.ok) setEquipe(resultado.dado);
      else setErro(resultado.mensagem);
    } catch {
      setErro("Não foi possível carregar a equipe.");
    }
  }

  useEffect(() => { if (usuarioAtual?.perfil === "administrador") void carregar(); }, [usuarioAtual?.perfil]);

  async function salvar(acao: () => Promise<Resultado<void>>, sucesso: string): Promise<boolean> {
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      const resultado = await acao();
      if (!resultado.ok) { setErro(resultado.mensagem); return false; }
      setAviso(sucesso);
      await carregar();
      return true;
    } catch {
      setErro("Não foi possível salvar a alteração.");
      return false;
    } finally {
      setOcupado(false);
    }
  }

  function atualizar(input: AcessoOperadorInput): Promise<boolean> {
    return salvar(() => window.castelinho.usuarios.atualizarAcesso(input), "Acesso atualizado.");
  }

  return (
    <div className="flex h-full flex-col bg-[#f5f3ef]">
      <PageHeader title="Gerenciar equipe" onVoltar={voltar} />
      <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-4 overflow-y-auto p-6">
        {erro && <Banner tone="error">{erro}</Banner>}
        {aviso && <div role="status"><Banner tone="success">{aviso}</Banner></div>}
        {usuarioAtual?.perfil === "administrador" && <>
        <Card>
          <h2 className="mb-4 text-lg font-bold">Cadastrar operador</h2>
          <form className="grid items-end gap-3 md:grid-cols-[2fr_1fr_1fr_auto]"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await salvar(() => window.castelinho.usuarios.criar(novo), "Operador cadastrado.")) setNovo(VAZIO);
            }}>
            <Field label="Nome"><TextInput required maxLength={80} value={novo.nome}
              onChange={(e) => setNovo({ ...novo, nome: e.target.value })} /></Field>
            <Field label="Perfil"><Select value={novo.perfil} onChange={(e) => setNovo({ ...novo, perfil: e.target.value as PerfilCodigo })}>
              {PERFIS.filter((perfil) => perfil !== "entregador").map((perfil) => <option key={perfil} value={perfil}>{PERFIL_LABEL[perfil]}</option>)}
            </Select></Field>
            <Field label="PIN de seis dígitos"><TextInput type="password" autoComplete="new-password"
              inputMode="numeric" maxLength={6} value={novo.pin}
              onChange={(e) => setNovo({ ...novo, pin: e.target.value.replace(/\D/g, "") })} /></Field>
            <Button type="submit" disabled={ocupado || !novo.nome.trim() || novo.pin.length !== 6}>Cadastrar</Button>
          </form>
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-bold">Operadores cadastrados</h2>
          <ul className="divide-y divide-stone-200">
            {equipe.map((operador) => (
              <li key={operador.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="mr-auto min-w-48">
                  <p className="font-semibold">{operador.nome}</p>
                  <p className="text-sm text-stone-600">{PERFIL_LABEL[operador.perfil]} · {operador.ativo ? "Ativo" : "Inativo"}</p>
                </div>
                {operador.id !== usuarioAtual?.id && <>
                  {redefinindo === operador.id ? (
                    <form className="flex items-center gap-2" onSubmit={async (event) => {
                      event.preventDefault();
                      if (await atualizar({ acao: "pin", id: operador.id, pin: novoPin })) {
                        setRedefinindo(null);
                        setNovoPin("");
                      }
                    }}>
                      <TextInput aria-label="Novo PIN" className="w-28" type="password" inputMode="numeric" maxLength={6}
                        value={novoPin} onChange={(e) => setNovoPin(e.target.value.replace(/\D/g, ""))} />
                      <Button type="submit" size="sm" disabled={ocupado || novoPin.length !== 6}>Salvar PIN</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setRedefinindo(null); setNovoPin(""); }}>Cancelar</Button>
                    </form>
                  ) : <Button size="sm" variant="ghost" onClick={() => { setRedefinindo(operador.id); setNovoPin(""); }}>Redefinir PIN</Button>}
                  <Button size="sm" variant="ghost" disabled={ocupado}
                    onClick={() => atualizar({ acao: "ativo", id: operador.id, ativo: !operador.ativo })}>
                    {operador.ativo ? "Desativar" : "Ativar"}
                  </Button>
                </>}
              </li>
            ))}
          </ul>
        </Card>
        </>}
        <PagamentosEquipe />
      </main>
    </div>
  );
}
