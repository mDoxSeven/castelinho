import { sql as sql0001 } from "./0001_init";
import { sql as sql0002 } from "./0002_comandas";
import { sql as sql0003 } from "./0003_impressao";
import { sql as sql0004 } from "./0004_caixa";
import { sql as sql0005 } from "./0005_recibo";
import { sql as sql0006 } from "./0006_relatorio_caixa";
import { sql as sql0007 } from "./0007_mesa_qr";
import { sql as sql0008 } from "./0008_delivery";
import { sql as sql0009 } from "./0009_impressora_serial";
import { sql as sql0010 } from "./0010_pedidos_sugeridos";
import { sql as sql0011 } from "./0011_fechamento_dia";
import { sql as sql0012 } from "./0012_estoque";
import { sql as sql0013 } from "./0013_gestao_estoque_financeira";

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const migrations: Migration[] = [
  { version: 1, name: "init", sql: sql0001 },
  { version: 2, name: "comandas", sql: sql0002 },
  { version: 3, name: "impressao", sql: sql0003 },
  { version: 4, name: "caixa", sql: sql0004 },
  { version: 5, name: "recibo", sql: sql0005 },
  { version: 6, name: "relatorio_caixa", sql: sql0006 },
  { version: 7, name: "mesa_qr", sql: sql0007 },
  { version: 8, name: "delivery", sql: sql0008 },
  { version: 9, name: "impressora_serial", sql: sql0009 },
  { version: 10, name: "pedidos_sugeridos", sql: sql0010 },
  { version: 11, name: "fechamento_dia", sql: sql0011 },
  { version: 12, name: "estoque", sql: sql0012 },
  { version: 13, name: "gestao_estoque_financeira", sql: sql0013 },
];
