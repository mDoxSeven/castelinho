import { z } from "zod";

export const loginInputSchema = z.object({
  pin: z.string().regex(/^\d{4,6}$/, "PIN deve ter de 4 a 6 dígitos numéricos."),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

/**
 * Validação do pedido montado pelo cliente no celular (QR da mesa) — rota
 * pública sem autenticação, então valida forma/limites aqui antes de deixar
 * chegar em `packages/db` (que confere preço/existência de novo no aceite).
 */
const idPositivo = z.number().int().positive();

export const itemSugeridoPizzaSchema = z.object({
  tipo: z.literal("pizza"),
  tamanhoId: idPositivo,
  saborIds: z.array(idPositivo).min(1, "Escolha ao menos 1 sabor.").max(4, "No máximo 4 sabores por pizza."),
  bordaId: idPositivo.optional(),
  adicionalIds: z.array(idPositivo).optional(),
  observacoes: z.array(z.string().max(200)).optional(),
});

export const itemSugeridoProdutoSchema = z.object({
  tipo: z.literal("produto"),
  produtoId: idPositivo,
  tamanhoId: idPositivo,
  quantidade: z.number().int().positive().max(50).optional(),
  adicionalIds: z.array(idPositivo).optional(),
  observacoes: z.array(z.string().max(200)).optional(),
});

export const novoPedidoSugeridoBodySchema = z.object({
  itens: z
    .array(z.discriminatedUnion("tipo", [itemSugeridoPizzaSchema, itemSugeridoProdutoSchema]))
    .min(1, "O pedido está vazio.")
    .max(30, "Pedido com itens demais — chame a equipe."),
});
export type NovoPedidoSugeridoBody = z.infer<typeof novoPedidoSugeridoBodySchema>;
