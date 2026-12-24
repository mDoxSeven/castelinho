import { z } from "zod";
import { PERFIS } from "./types";

export const novoOperadorSchema = z.object({
  nome: z.string().trim().min(1).max(80),
  perfil: z.enum(PERFIS),
  pin: z.string().regex(/^\d{6}$/),
});
export type NovoOperadorInput = z.infer<typeof novoOperadorSchema>;

export const acessoOperadorSchema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("ativo"), id: z.number().int().positive(), ativo: z.boolean() }),
  z.object({ acao: z.literal("pin"), id: z.number().int().positive(), pin: z.string().regex(/^\d{6}$/) }),
]);
export type AcessoOperadorInput = z.infer<typeof acessoOperadorSchema>;

export const loginInputSchema = z.object({
  pin: z.string().regex(/^\d{4,6}$/, "PIN deve ter de 4 a 6 dígitos numéricos."),
  novoPin: z.string().regex(/^\d{6}$/, "O novo PIN deve ter seis dígitos.").optional(),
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
  adicionalIds: z.array(idPositivo).max(30).optional(),
  observacoes: z.array(z.string().max(200)).max(10).optional(),
});

export const itemSugeridoProdutoSchema = z.object({
  tipo: z.literal("produto"),
  produtoId: idPositivo,
  tamanhoId: idPositivo,
  quantidade: z.number().int().positive().max(50).optional(),
  adicionalIds: z.array(idPositivo).max(30).optional(),
  observacoes: z.array(z.string().max(200)).max(10).optional(),
});

export const novoPedidoSugeridoBodySchema = z.object({
  itens: z
    .array(z.discriminatedUnion("tipo", [itemSugeridoPizzaSchema, itemSugeridoProdutoSchema]))
    .min(1, "O pedido está vazio.")
    .max(30, "Pedido com itens demais — chame a equipe."),
});
export type NovoPedidoSugeridoBody = z.infer<typeof novoPedidoSugeridoBodySchema>;
