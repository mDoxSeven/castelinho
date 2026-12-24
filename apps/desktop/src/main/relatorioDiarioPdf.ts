import { app, BrowserWindow } from "electron";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { formatCentavos, type RelatorioDiario } from "@castelinho/shared";

const FORMAS: Record<string, string> = {
  dinheiro: "Dinheiro",
  pix: "Pix",
  debito: "Débito",
  credito: "Crédito",
  online: "Pagamento online",
  vale_refeicao: "Vale-refeição",
  fiado: "Fiado",
};
const CANAIS: Record<string, string> = {
  salao: "Salão e balcão",
  retirada: "Retirada",
  delivery: "Delivery",
};

function escapar(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function linha(rotulo: string, valor: string): string {
  return (
    "<tr><td>" + escapar(rotulo) + "</td><td>" + escapar(valor) + "</td></tr>"
  );
}

export function htmlRelatorioDiario(relatorio: RelatorioDiario, logoBase64?: string): string {
  const { vendas, financeiro } = relatorio;
  const logo = logoBase64 ?? readFileSync(
    join(app.getAppPath(), "out/renderer/logo-castelinho.png"),
  ).toString("base64");
  const data = new Date(relatorio.dataIso + "T12:00:00").toLocaleDateString(
    "pt-BR",
  );
  const linhasVendas = vendas.totalPorForma
    .map((item) =>
      linha(
        FORMAS[item.forma] ?? item.forma,
        formatCentavos(item.totalCentavos),
      ),
    )
    .join("");
  const linhasCanais = vendas.totalPorCanal
    .map((item) =>
      linha(
        CANAIS[item.canal] ?? item.canal,
        formatCentavos(item.totalCentavos),
      ),
    )
    .join("");
  const itens=relatorio.itensVendidos;
  const detalhes='<h2>Pizzas vendidas por tamanho</h2><table>'+itens.pizzasPorTamanho.map(item=>linha(item.tamanhoNome+' — '+item.quantidade+' un.',formatCentavos(item.totalCentavos))).join('')+'</table><h2>Bebidas e produtos vendidos</h2><table>'+ (itens.produtosPorTamanho.map(item=>linha(item.quantidade+'x '+item.produtoNome+' — '+item.tamanhoNome,formatCentavos(item.totalCentavos))).join('')||linha('Nenhum produto vendido','0'))+'</table><h2>Sabores por tamanho</h2><table>'+itens.saboresPorTamanho.map(item=>linha(item.saborNome+' — '+item.tamanhoNome,item.quantidadeEquivalente.toLocaleString('pt-BR',{maximumFractionDigits:2})+' pizza(s) equivalentes')).join('')+'</table><p class="nota">Itens de comandas fechadas no dia, sem cancelados. Valores antes de descontos e taxa de serviço. A contagem dos sabores considera as frações de cada pizza.</p>';
  return [
    '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório diário</title>',
    "<style>@page{size:A4;margin:18mm}body{font:12px Arial;color:#292524}header{display:flex;gap:16px;align-items:center;border-bottom:2px solid #99332b;padding-bottom:14px}header img{width:70px}h1{font-size:24px;margin:0 0 8px}h2{font-size:15px;margin-top:23px}table{width:100%;border-collapse:collapse}tr{break-inside:avoid}td{padding:8px;border-bottom:1px solid #ddd}td:last-child{text-align:right;font-weight:bold}.total{font-size:20px;color:#863127}.nota{color:#57534e;font-size:11px;line-height:1.5}</style></head><body>",
    '<header><img alt="Castelinho" src="data:image/png;base64,' +
      logo +
      '"><div><h1>Relatório diário</h1><div>Pizzaria Castelinho · ' +
      data +
      "</div></div></header>",
    "<h2>Vendas registradas</h2><table>",
    linha("Total vendido", formatCentavos(vendas.totalVendidoCentavos)),
    linha("Pedidos pagos", String(vendas.numeroComandas)),
    linha("Valor médio por pedido", formatCentavos(vendas.ticketMedioCentavos)),
    linha("Pedidos abertos do dia", String(relatorio.pedidosAbertos)),
    "</table>",
    detalhes,
    "<h2>Por forma de pagamento</h2><table>",
    linhasVendas || linha("Sem pagamentos", formatCentavos(0)),
    "</table><h2>Por canal de venda</h2><table>",
    linhasCanais || linha("Sem vendas", formatCentavos(0)),
    "</table><h2>Movimentações de dinheiro do dia</h2><table>",
    linha("Suprimentos", formatCentavos(relatorio.suprimentosCentavos)),
    linha("Sangrias", formatCentavos(relatorio.sangriasCentavos)),
    "</table><h2>Custos registrados e resultado</h2><table>",
    linha(
      "Custo do estoque vendido",
      formatCentavos(financeiro.custoMercadoriasVendidasCentavos),
    ),
    linha(
      "Pagamentos da equipe",
      formatCentavos(financeiro.pagamentosFuncionariosCentavos),
    ),
    linha(
      "Descontos da equipe",
      formatCentavos(financeiro.descontosFuncionariosCentavos),
    ),
    linha("Taxa do app (10%)", formatCentavos(-financeiro.taxaOnlineCentavos)),
    linha(
      "Resultado após custos e taxa",
      formatCentavos(financeiro.lucroLiquidoCentavos),
    ),
    '</table><p class="nota">Totais do dia calendário no horário local do computador. Vendas consideram pagamentos registrados. Custos dependem dos cadastros de estoque e equipe. Outras despesas precisam ser consideradas na análise do resultado.</p>',
    '<p class="nota">Gerado em ' +
      escapar(new Date(relatorio.geradoEm).toLocaleString("pt-BR")) +
      "</p></body></html>",
  ].join("");
}

export async function gerarRelatorioDiarioPdf(
  relatorio: RelatorioDiario,
): Promise<Buffer> {
  const janela = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  try {
    await janela.loadURL(
      "data:text/html;charset=utf-8," +
        encodeURIComponent(htmlRelatorioDiario(relatorio)),
    );
    return await janela.webContents.printToPDF({
      printBackground: true,
      pageSize: "A4",
      preferCSSPageSize: true,
    });
  } finally {
    janela.destroy();
  }
}
