import { z } from "zod";

export const MARKETPLACES = ["amazon", "shopee", "mercadolivre"] as const;
export type Marketplace = (typeof MARKETPLACES)[number];

export const NOME_LOJA: Record<Marketplace, string> = {
  amazon: "Amazon",
  shopee: "Shopee",
  mercadolivre: "Mercado Livre",
};

/** Aceita número ou texto no jeito brasileiro ("1.234,56", "R$ 89,90"). */
const numero = z.preprocess((valor) => {
  if (typeof valor !== "string") return valor;
  let limpo = valor.replace(/[R$\s]/g, "");
  if (limpo === "") return undefined;
  // "1.240" digitado à mão é mil duzentos e quarenta (ponto como separador de milhar).
  if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) limpo = limpo.replace(/\./g, "");
  const normalizado = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normalizado);
  return Number.isFinite(n) ? n : valor;
}, z.number());

/** Dados de UM produto, como chegam da loja (veja a "ENTRADA" da receita). */
export const produtoSchema = z.object({
  marketplace: z.enum(MARKETPLACES),
  titulo: z.string().trim().min(3).max(300),
  categoria: z.string().trim().max(200).default(""),
  preco_atual: numero.pipe(z.number().positive().max(1_000_000)),
  preco_anterior: numero.pipe(z.number().positive().max(10_000_000)),
  cupom: z.string().trim().max(60).optional(),
  url_produto: z.string().trim().max(2000).default(""),
  link_afiliado: z.string().trim().max(2000).optional(),
  asin: z.string().trim().max(20).optional(),
  avaliacao: numero.pipe(z.number().min(0).max(5)),
  num_avaliacoes: numero.pipe(z.number().int().min(0)),
});

export type Produto = z.infer<typeof produtoSchema>;

/** A saída da receita: exatamente estes três campos. */
export type Saida = {
  publicar: boolean;
  motivo: string;
  mensagem: string;
};

export type Verificacao = {
  item: string;
  ok: boolean;
  detalhe: string;
};

/** Saída + informações extras para a tela (as contas e as conferências feitas). */
export type ResultadoCuradoria = {
  resultado: Saida;
  detalhes: {
    desconto_pct: number | null;
    verificacoes: Verificacao[];
    avisos: string[];
    caracteres: number | null;
    emojis: number | null;
    link: string | null;
    usou_ia: boolean;
  };
};
