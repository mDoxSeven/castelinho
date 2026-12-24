import {Component,type ReactNode} from 'react';

export default class TerminalErrorBoundary extends Component<{children:ReactNode},{falhou:boolean}>{
  state={falhou:false};
  static getDerivedStateFromError(){return {falhou:true};}
  render():ReactNode{
    if(!this.state.falhou)return this.props.children;
    return <main className="flex h-full flex-col items-center justify-center gap-4 bg-white p-6 text-center text-neutral-900"><h1 className="text-xl font-bold">Não foi possível mostrar esta tela</h1><p>Reabra o terminal e confira a comanda antes de reenviar um pedido.</p><button type="button" onClick={()=>window.location.reload()} className="min-h-12 rounded-xl bg-castelinho-vermelho px-6 font-bold text-white">Reabrir terminal</button></main>;
  }
}
