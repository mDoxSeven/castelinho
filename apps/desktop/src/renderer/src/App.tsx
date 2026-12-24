import { useEffect } from "react";
import { useSessionStore } from "./store/useSessionStore";
import { useNavegacaoStore } from "./store/useNavegacaoStore";
import LoginScreen from "./screens/LoginScreen";
import HomeScreen from "./screens/HomeScreen";
import PedidoScreen from "./screens/PedidoScreen";
import ConfiguracoesScreen from "./screens/ConfiguracoesScreen";
import CardapioScreen from "./screens/CardapioScreen";
import CaixaScreen from "./screens/CaixaScreen";
import ClientesScreen from "./screens/ClientesScreen";
import DiagnosticoScreen from "./screens/DiagnosticoScreen";
import EntregasScreen from "./screens/EntregasScreen";
import RelatoriosScreen from "./screens/RelatoriosScreen";
import EstoqueScreen from "./screens/EstoqueScreen";
import EquipeScreen from "./screens/EquipeScreen";
import NotificacaoGarcom from "./components/NotificacaoGarcom";
import NotificacaoPedidoSugerido from "./components/NotificacaoPedidoSugerido";
import AlertasOperacionaisPainel from "./components/AlertasOperacionaisPainel";

function TelaAtual(): JSX.Element {
  const comandaId = useNavegacaoStore((s) => s.comandaId);
  const configuracoesAbertas = useNavegacaoStore((s) => s.configuracoesAbertas);
  const cardapioAberto = useNavegacaoStore((s) => s.cardapioAberto);
  const caixaAberto = useNavegacaoStore((s) => s.caixaAberto);
  const clientesAberto = useNavegacaoStore((s) => s.clientesAberto);
  const diagnosticoAberto = useNavegacaoStore((s) => s.diagnosticoAberto);
  const entregasAberto = useNavegacaoStore((s) => s.entregasAberto);
  const relatoriosAberto = useNavegacaoStore((s) => s.relatoriosAberto);
  const estoqueAberto = useNavegacaoStore((s) => s.estoqueAberto);
  const equipeAberta = useNavegacaoStore((s) => s.equipeAberta);

  if (equipeAberta) return <EquipeScreen />;
  if (configuracoesAbertas) return <ConfiguracoesScreen />;
  if (cardapioAberto) return <CardapioScreen />;
  if (caixaAberto) return <CaixaScreen />;
  if (clientesAberto) return <ClientesScreen />;
  if (diagnosticoAberto) return <DiagnosticoScreen />;
  if (entregasAberto) return <EntregasScreen />;
  if (relatoriosAberto) return <RelatoriosScreen />;
  if (estoqueAberto) return <EstoqueScreen />;
  return comandaId != null ? <PedidoScreen /> : <HomeScreen />;
}

export default function App(): JSX.Element {
  const usuario = useSessionStore((s) => s.usuario);
  const restaurarSessao = useSessionStore((s) => s.restaurarSessao);

  useEffect(() => {
    restaurarSessao();
  }, [restaurarSessao]);

  if (!usuario) return <LoginScreen />;

  return (
    <>
      <NotificacaoGarcom />
      <NotificacaoPedidoSugerido />
      <AlertasOperacionaisPainel />
      <TelaAtual />
    </>
  );
}
