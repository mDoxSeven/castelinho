import { useEffect, useState } from "react";
import type { ConfiguracaoEmailRelatorios } from "@castelinho/shared";
import { Banner, Button, Card, Field, Select, TextInput } from "./ui";

const VAZIA: ConfiguracaoEmailRelatorios = {
  destinatario: "",
  remetente: "",
  servidor: "",
  porta: 587,
  seguranca: "starttls",
  usuario: "",
  senhaConfigurada: false,
};

export default function EmailRelatoriosConfig(): JSX.Element {
  const [configuracao, setConfiguracao] = useState(VAZIA);
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    let ativo = true;
    window.castelinho.emailRelatorios
      .buscar()
      .then((dados) => {
        if (ativo) setConfiguracao(dados);
      })
      .catch(() => {
        if (ativo)
          setErro("Não foi possível carregar a configuração de e-mail.");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  async function salvar(): Promise<void> {
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      const { senhaConfigurada: _senhaConfigurada, ...input } = configuracao;
      const resultado = await window.castelinho.emailRelatorios.salvar({
        ...input,
        senha: senha || undefined,
      });
      if (!resultado.ok) {
        setErro(resultado.mensagem);
        return;
      }
      setConfiguracao(await window.castelinho.emailRelatorios.buscar());
      setSenha("");
      setAviso(
        "E-mail salvo. Envie o PDF em Gerenciar caixa → Relatório diário.",
      );
    } catch {
      setErro("Não foi possível salvar o e-mail.");
    } finally {
      setOcupado(false);
    }
  }

  async function testar(): Promise<void> {
    setOcupado(true);
    setErro("");
    setAviso("");
    try {
      const resultado = await window.castelinho.emailRelatorios.testar();
      if (!resultado.ok) setErro(resultado.mensagem);
      else setAviso("Conexão com o servidor de e-mail confirmada.");
    } catch {
      setErro("Não foi possível testar a conexão.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Card id="email-relatorios" tabIndex={-1} className="mb-8 max-w-3xl">
      <h2 className="text-lg font-bold">E-mail dos relatórios</h2>
      <p className="mb-4 mt-1 text-sm text-stone-600">
        Cadastre quem recebe os PDFs e a conta que fará o envio. O envio é
        solicitado no relatório diário do caixa.
      </p>
      {erro && (
        <Banner tone="error" className="mb-3">
          {erro}
        </Banner>
      )}
      {aviso && (
        <div role="status">
          <Banner tone="success" className="mb-3">
            {aviso}
          </Banner>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
      >
        <fieldset
          disabled={ocupado || carregando}
          className="grid gap-3 sm:grid-cols-2"
        >
          <Field label="Enviar relatórios para">
            <TextInput
              type="email"
              required
              value={configuracao.destinatario}
              placeholder="responsavel@exemplo.com"
              onChange={(e) =>
                setConfiguracao({
                  ...configuracao,
                  destinatario: e.target.value,
                })
              }
            />
          </Field>
          <Field label="E-mail remetente">
            <TextInput
              type="email"
              required
              value={configuracao.remetente}
              onChange={(e) =>
                setConfiguracao({ ...configuracao, remetente: e.target.value })
              }
            />
          </Field>
          <Field label="Servidor SMTP">
            <TextInput
              required
              value={configuracao.servidor}
              placeholder="smtp.seuprovedor.com"
              onChange={(e) =>
                setConfiguracao({ ...configuracao, servidor: e.target.value })
              }
            />
          </Field>
          <Field label="Porta">
            <TextInput
              type="number"
              min={1}
              max={65535}
              required
              value={configuracao.porta}
              onChange={(e) =>
                setConfiguracao({
                  ...configuracao,
                  porta: Number(e.target.value),
                })
              }
            />
          </Field>
          <Field label="Proteção da conexão">
            <Select
              value={configuracao.seguranca}
              onChange={(e) =>
                setConfiguracao({
                  ...configuracao,
                  seguranca: e.target.value as "tls" | "starttls",
                })
              }
            >
              <option value="starttls">STARTTLS (geralmente porta 587)</option>
              <option value="tls">TLS (geralmente porta 465)</option>
            </Select>
          </Field>
          <Field label="Usuário SMTP">
            <TextInput
              required
              value={configuracao.usuario}
              onChange={(e) =>
                setConfiguracao({ ...configuracao, usuario: e.target.value })
              }
            />
          </Field>
          <Field label="Senha ou senha de aplicativo">
            <TextInput
              type="password"
              autoComplete="new-password"
              value={senha}
              placeholder={
                configuracao.senhaConfigurada
                  ? "Senha cadastrada. Preencha para trocar."
                  : "Informe a senha de envio"
              }
              onChange={(e) => setSenha(e.target.value)}
            />
          </Field>
          <div className="flex items-end gap-2">
            <Button type="submit" disabled={ocupado || carregando}>
              {ocupado ? "Aguarde…" : "Salvar e-mail"}
            </Button>
            <Button
              type="button"
              variant="neutral"
              disabled={ocupado || carregando || !configuracao.senhaConfigurada}
              onClick={testar}
            >
              Testar conexão salva
            </Button>
          </div>
        </fieldset>
      </form>
      <p className="mt-3 text-xs text-stone-600">
        Solicite os dados SMTP ao provedor do e-mail. Ao mudar de computador ou
        conta Windows, cadastre novamente a senha de envio.
      </p>
    </Card>
  );
}
