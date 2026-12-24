import { LuArrowRight, LuDelete, LuEraser } from "react-icons/lu";
import { useEffect, useState } from "react";
import { useSessionStore } from "../store/useSessionStore";
import LogoCastelinho from "../components/LogoCastelinho";

const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "limpar", "0", "apagar"] as const;
const TECLAS_ESPECIAIS = new Set(["limpar", "apagar"]);

export default function LoginScreen(): JSX.Element {
  const [pin, setPin] = useState("");
  const [novoPin, setNovoPin] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const login = useSessionStore((s) => s.login);
  const carregando = useSessionStore((s) => s.carregando);
  const erro = useSessionStore((s) => s.erro);
  const precisaTrocarPin = useSessionStore((s) => s.precisaTrocarPin);

  function digitar(tecla: (typeof TECLAS)[number]): void {
    if (tecla === "limpar") {
      setPin("");
      return;
    }
    if (tecla === "apagar") {
      setPin((atual) => atual.slice(0, -1));
      return;
    }
    setPin((atual) => (atual.length < 6 ? atual + tecla : atual));
  }

  async function entrar(): Promise<void> {
    if (pin.length < 4 || carregando) return;
    const ok = await login(pin);
    if (!ok && !useSessionStore.getState().precisaTrocarPin) setPin("");
  }

  useEffect(() => {
    if (precisaTrocarPin || carregando) return;
    function teclado(evento: KeyboardEvent): void {
      if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.defaultPrevented) return;
      if (/^\d$/.test(evento.key)) digitar(evento.key as (typeof TECLAS)[number]);
      if (evento.key === "Backspace") digitar("apagar");
      if (evento.key === "Escape") digitar("limpar");
      if (evento.key === "Enter") {
        evento.preventDefault();
        void entrar();
      }
    }
    window.addEventListener("keydown", teclado);
    return () => window.removeEventListener("keydown", teclado);
  }, [pin, precisaTrocarPin, carregando]);

  if (precisaTrocarPin) {
    return (
      <main className="grid h-full place-items-center bg-[#24201e] p-6">
        <form className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-7"
          onSubmit={(event) => {
            event.preventDefault();
            if (novoPin === confirmacao && /^\d{6}$/.test(novoPin) && !carregando) void login(pin, novoPin);
          }}>
          <h1 className="text-xl font-bold">Defina seu PIN pessoal</h1>
          <p className="text-sm text-stone-600">Seu acesso de demonstração precisa ser substituído por um PIN de seis dígitos.</p>
          <label className="block text-sm font-semibold">Novo PIN
            <input className="mt-1 w-full rounded-lg border p-3" type="password" inputMode="numeric"
              autoComplete="new-password" autoFocus maxLength={6} value={novoPin}
              onChange={(e) => setNovoPin(e.target.value.replace(/\D/g, ""))} />
          </label>
          <label className="block text-sm font-semibold">Confirme o novo PIN
            <input className="mt-1 w-full rounded-lg border p-3" type="password" inputMode="numeric"
              autoComplete="new-password" maxLength={6} value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value.replace(/\D/g, ""))} />
          </label>
          {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
          <button className="w-full rounded-lg bg-castelinho-vermelho px-4 py-3 font-semibold text-white disabled:opacity-50"
            disabled={carregando || novoPin.length !== 6 || novoPin !== confirmacao}>Salvar PIN</button>
          <button type="button" className="text-sm font-semibold text-stone-600" onClick={() => {
            useSessionStore.setState({ precisaTrocarPin: false, erro: null });
            setPin("");
            setNovoPin("");
            setConfirmacao("");
          }}>Voltar</button>
        </form>
      </main>
    );
  }

  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-auto bg-[#24201e] text-white">
      {/* Glows decorativos, só pra dar profundidade ao fundo — sem imagens extras. */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-16 h-[28rem] w-[28rem] rounded-full bg-castelinho-verde/20 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center animate-fade-in-up">
        <div className="relative mb-3">
          <div className="absolute inset-0 scale-110 rounded-full bg-white/25 blur-2xl" />
          <LogoCastelinho className="relative h-40 w-40 object-contain drop-shadow-lg" />
        </div>
        <p className="mb-6 text-lg text-castelinho-creme">Digite seu PIN para entrar</p>

        <div className="mb-5 flex gap-3" data-testid="pin-dots">
          {Array.from({ length: 6 }).map((_, i) => {
            const preenchido = i < pin.length;
            return (
              <span
                key={i}
                className={`h-5 w-5 rounded-full border-2 border-castelinho-creme transition-all duration-200 ${
                  preenchido ? "bg-castelinho-verde shadow-[0_0_10px_rgba(47,143,70,0.8)]" : "bg-transparent"
                }`}
              />
            );
          })}
        </div>

        {erro && (
          <p
            className="mb-4 rounded bg-red-700/90 px-4 py-2 text-sm shadow-lg shadow-black/20"
            role="alert"
          >
            {erro}
          </p>
        )}

        <div className="grid grid-cols-3 gap-4">
          {TECLAS.map((tecla) => (
            <button
              key={tecla}
              type="button"
              onClick={() => digitar(tecla)}
              aria-label={tecla === "limpar" ? "Limpar" : tecla === "apagar" ? "Apagar" : tecla}
              className={`flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 text-2xl font-semibold shadow-sm backdrop-blur-sm transition-all duration-150 active:scale-90 ${
                TECLAS_ESPECIAIS.has(tecla)
                  ? "bg-white/5 text-castelinho-creme/80 hover:bg-white/15"
                  : "bg-white/10 hover:bg-white/20"
              }`}
            >
              {tecla === "limpar" ? <LuEraser aria-hidden /> : tecla === "apagar" ? <LuDelete aria-hidden /> : tecla}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={entrar}
          disabled={pin.length < 4 || carregando}
          className="mt-6 flex h-14 w-56 items-center justify-center gap-2 rounded-2xl bg-castelinho-verde text-xl font-bold text-white shadow-lg shadow-black/20 transition-all duration-150 hover:bg-castelinho-verde-escuro hover:shadow-xl active:scale-95 disabled:opacity-40 disabled:shadow-none"
        >
          {carregando ? "Entrando..." : (
            <>
              Entrar <LuArrowRight aria-hidden className="h-5 w-5" />
            </>
          )}
        </button>
        <button type="button" className="mt-3 text-sm text-stone-300 hover:text-white disabled:opacity-40"
          disabled={pin.length < 4 || carregando}
          onClick={() => useSessionStore.setState({ precisaTrocarPin: true, erro: null })}>
          Alterar PIN
        </button>
      </div>
    </div>
  );
}
