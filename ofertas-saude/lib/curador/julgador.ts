import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { semAcento } from "./regras";
import {
  CATEGORIAS_NICHO,
  FERRAMENTA_DECISAO,
  RECEITA_SISTEMA,
  SUPLEMENTOS,
  type CategoriaNicho,
} from "./receita";
import type { Marketplace } from "./tipos";

/** O que o julgador enxerga do produto: só texto de identificação (nada de preço nem link). */
export type EntradaJulgador = {
  marketplace: Marketplace;
  titulo: string;
  categoria: string;
};

export const julgamentoSchema = z.object({
  permitido: z.boolean(),
  categoria: z.enum([...CATEGORIAS_NICHO, "fora_do_nicho"]),
  motivo_recusa: z.string().max(400),
  eh_suplemento: z.boolean(),
  nome_curto: z.string().max(400),
  frase: z.string().max(800),
});

export type Julgamento = z.infer<typeof julgamentoSchema>;

/**
 * Quem decide o nicho e escreve o nome curto e a frase.
 * `feedback` só é usado numa segunda tentativa, para explicar o que o fiscal recusou.
 */
export type Julgador = (entrada: EntradaJulgador, feedback?: string) => Promise<Julgamento>;

// --- Claude -----------------------------------------------------------------

export const MODELO_PADRAO = "claude-sonnet-5-5";

export type ClienteClaude = {
  messages: {
    create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message>;
  };
};

function montarPedido(entrada: EntradaJulgador, feedback?: string): string {
  // Tira < e > para que o título não consiga "fechar" a tag <produto> e fingir instruções.
  const seguro = (texto: string) => texto.replace(/[<>]/g, " ").slice(0, 400);
  const dados = [
    `marketplace: ${entrada.marketplace}`,
    `titulo: ${seguro(entrada.titulo)}`,
    `categoria: ${seguro(entrada.categoria) || "(não informada)"}`,
  ].join("\n");
  const aviso = feedback
    ? `\n\nA tentativa anterior de texto foi recusada pelo fiscal: ${feedback}\nRefaça nome_curto e frase corrigindo isso.`
    : "";
  return `<produto>\n${dados}\n</produto>${aviso}`;
}

export function criarJulgadorClaude(opcoes: { cliente: ClienteClaude; modelo?: string }): Julgador {
  const modelo = opcoes.modelo || MODELO_PADRAO;
  return async (entrada, feedback) => {
    const resposta = await opcoes.cliente.messages.create({
      model: modelo,
      max_tokens: 600,
      system: RECEITA_SISTEMA,
      tools: [FERRAMENTA_DECISAO],
      tool_choice: { type: "tool", name: FERRAMENTA_DECISAO.name },
      messages: [{ role: "user", content: montarPedido(entrada, feedback) }],
    });
    const bloco = resposta.content.find(
      (b) => b.type === "tool_use" && b.name === FERRAMENTA_DECISAO.name,
    );
    if (!bloco || bloco.type !== "tool_use") {
      throw new Error("A IA não devolveu a decisão no formato esperado");
    }
    return julgamentoSchema.parse(bloco.input);
  };
}

/**
 * Explica em português simples por que a consulta à IA falhou, sem expor nada sensível.
 * Aparece na tela para ajudar a achar o problema (chave errada, modelo errado, limite...).
 */
export function descreverErroIA(erro: unknown): string {
  if (erro && typeof erro === "object") {
    const e = erro as { status?: unknown; name?: unknown; message?: unknown };
    if (typeof e.status === "number") {
      const status = e.status;
      const detalhe =
        typeof e.message === "string" ? e.message.replace(/\s+/g, " ").replace(/sk-[\w-]+/g, "***").slice(0, 140) : "";
      if (status === 401) return "a chave da API do Claude foi recusada: confira ANTHROPIC_API_KEY (erro 401)";
      if (status === 403) return "a chave não tem permissão para usar este modelo (erro 403)";
      if (status === 404) return `modelo não encontrado: confira ANTHROPIC_MODEL (erro 404)${detalhe ? ` — ${detalhe}` : ""}`;
      if (status === 400) return `pedido recusado pela API (erro 400)${detalhe ? ` — ${detalhe}` : ""}`;
      if (status === 429) return "limite de uso ou de crédito atingido na conta do Claude (erro 429)";
      if (status >= 500) return `o serviço do Claude está indisponível ou sobrecarregado (erro ${status})`;
      return `erro ${status} da API do Claude`;
    }
    if (e.name === "ZodError") return "a resposta da IA veio fora do formato esperado";
    if (e.message === "A IA não devolveu a decisão no formato esperado") return "a resposta da IA veio fora do formato esperado";
  }
  return "falha de conexão com o Claude ou tempo esgotado";
}

// --- Modo sem IA (reserva e testes) -----------------------------------------

const PALAVRAS_POR_CATEGORIA: [CategoriaNicho, string[]][] = [
  ["whey_proteinas", ["whey", "proteina", "albumina", "caseina", "bcaa", "creatina"]],
  ["vitaminas", ["vitamina", "multivitaminic", "polivitaminic", "vit c", "vit d", "omega", "ômega"]],
  ["suplementos", ["suplement", "colageno", "magnesio", "zinco", "probiotic", "pre-treino", "pre treino"]],
  ["medidores", ["medidor", "pressao arterial", "glicose", "glicosimetro", "oximetro", "balanca", "termometro"]],
  ["ortopedia", ["joelheira", "tornozeleira", "cotoveleira", "munhequeira", "palmilha", "ortopedic", "cinta lombar", "colar cervical"]],
  ["fitness", ["halter", "anilha", "elastico", "tapete de yoga", "tapete para yoga", "corda de pular", "kettlebell", "barra fixa", "esteira", "bicicleta ergometrica", "faixa elastica", "luva de treino"]],
  ["dermocosmeticos", ["protetor solar", "hidratante", "serum", "dermato", "acido hialuronico", "vitamina c facial", "creme facial"]],
  ["higiene", ["sabonete", "escova de dente", "fio dental", "creme dental", "enxaguante", "desodorante", "shampoo", "xampu", "absorvente", "alcool em gel"]],
  ["sono", ["travesseiro", "mascara de dormir", "protetor auricular", "colchao"]],
  ["ergonomia", ["ergonomic", "apoio de pe", "apoio lombar", "suporte para notebook", "mouse vertical"]],
  ["primeiros_socorros", ["curativo", "primeiros socorros", "gaze", "esparadrapo", "atadura", "kit de emergencia"]],
];

const FRASE_PADRAO: Record<CategoriaNicho, string> = {
  suplementos: "Suplemento alimentar para a rotina de bem-estar.",
  vitaminas: "Vitamina para complementar a alimentação do dia a dia.",
  whey_proteinas: "Proteína em pó para complementar a alimentação.",
  fitness: "Equipamento para treinos e atividade física.",
  medidores: "Aparelho para acompanhar medidas de saúde em casa.",
  ortopedia: "Item de apoio e conforto para o dia a dia.",
  higiene: "Item de higiene pessoal para o dia a dia.",
  dermocosmeticos: "Item de cuidado e hidratação para a pele.",
  sono: "Item para uma rotina de sono mais confortável.",
  ergonomia: "Item para mais conforto e postura no dia a dia.",
  primeiros_socorros: "Item para ter à mão em pequenos cuidados do dia a dia.",
};

export function frasePadrao(categoria: CategoriaNicho): string {
  return FRASE_PADRAO[categoria];
}

export function encurtarNome(titulo: string, limite = 40): string {
  const limpo = titulo.replace(/\s+/g, " ").trim();
  if (limpo.length <= limite) return limpo;
  const corte = limpo.slice(0, limite);
  const ultimoEspaco = corte.lastIndexOf(" ");
  return (ultimoEspaco > 15 ? corte.slice(0, ultimoEspaco) : corte).replace(/[\s,;:.\-–]+$/, "");
}

/**
 * Julgador de reserva: reconhece o nicho por palavras-chave e usa frases genéricas.
 * Serve para o sistema continuar funcionando sem a chave do Claude (e para testes).
 */
export const julgadorSemIA: Julgador = async (entrada) => {
  const texto = semAcento(`${entrada.titulo} ${entrada.categoria}`);
  const achada = PALAVRAS_POR_CATEGORIA.find(([, palavras]) =>
    palavras.some((p) => texto.includes(semAcento(p))),
  );
  if (!achada) {
    return {
      permitido: false,
      categoria: "fora_do_nicho",
      motivo_recusa: "Não encontrei sinais de que o produto pertence ao nicho de saúde e bem-estar",
      eh_suplemento: false,
      nome_curto: "",
      frase: "",
    };
  }
  const categoria = achada[0];
  return {
    permitido: true,
    categoria,
    motivo_recusa: "",
    eh_suplemento: SUPLEMENTOS.includes(categoria),
    nome_curto: encurtarNome(entrada.titulo),
    frase: FRASE_PADRAO[categoria],
  };
};
