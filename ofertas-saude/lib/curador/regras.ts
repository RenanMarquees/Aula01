import type { Marketplace, Produto, Verificacao } from "./tipos";

// ---------------------------------------------------------------------------
// Regras feitas em código (contas, links e proibições). Aqui não há "opinião":
// o mesmo produto sempre dá o mesmo resultado.
// ---------------------------------------------------------------------------

export const DESCONTO_MINIMO_PCT = 15;
export const AVALIACAO_MINIMA = 4.0;
export const AVALIACOES_MINIMAS = 50;
export const FATOR_PRECO_SUSPEITO = 3;

const emCentavos = (valor: number) => Math.round(valor * 100);

/** Desconto em % (com decimais): 1 - atual/anterior. Negativo se o "anterior" for menor. */
export function descontoReal(atual: number, anterior: number): number {
  const a = emCentavos(atual);
  const b = emCentavos(anterior);
  return ((b - a) / b) * 100;
}

/** O número que aparece na mensagem: sempre para baixo, para nunca exagerar o desconto. */
export function descontoExibido(atual: number, anterior: number): number {
  return Math.floor(descontoReal(atual, anterior));
}

/** "R$ 1.234,56" (espaço comum, não o espaço "invisível" do Intl). */
export function formatarReais(valor: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(valor)
    .replace(/ /g, " ");
}

function formatarNota(nota: number): string {
  return nota.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// --- Qualidade --------------------------------------------------------------

export function verificarQualidade(produto: Produto): Verificacao[] {
  const { preco_atual: atual, preco_anterior: anterior, avaliacao, num_avaliacoes: qtd } = produto;
  const a = emCentavos(atual);
  const b = emCentavos(anterior);
  const resultados: Verificacao[] = [];

  // Compara em centavos (inteiros): 15% exatos passam, sem erro de arredondamento.
  const descontoOk = a * 100 <= b * (100 - DESCONTO_MINIMO_PCT);
  const pct = descontoReal(atual, anterior);
  resultados.push({
    item: "Desconto",
    ok: descontoOk,
    detalhe:
      b <= a
        ? `Sem desconto: o preço atual (${formatarReais(atual)}) não é menor que o anterior (${formatarReais(anterior)})`
        : `Desconto de ${pct.toFixed(1).replace(".", ",")}% (mínimo ${DESCONTO_MINIMO_PCT}%)`,
  });

  const avaliacaoOk = avaliacao >= AVALIACAO_MINIMA && qtd >= AVALIACOES_MINIMAS;
  resultados.push({
    item: "Avaliações",
    ok: avaliacaoOk,
    detalhe: `Nota ${formatarNota(avaliacao)} com ${qtd} avaliações (mínimo ${formatarNota(AVALIACAO_MINIMA)} e ${AVALIACOES_MINIMAS} avaliações)`,
  });

  // "Mais que 3x o atual = suspeito". Exatamente 3x ainda é aceito.
  const precoAnteriorOk = b <= a * FATOR_PRECO_SUSPEITO;
  resultados.push({
    item: "Preço anterior plausível",
    ok: precoAnteriorOk,
    detalhe: precoAnteriorOk
      ? "O preço anterior está dentro do esperado"
      : `Preço anterior suspeito: mais de ${FATOR_PRECO_SUSPEITO}x o preço atual`,
  });

  return resultados;
}

// --- Link de afiliado -------------------------------------------------------

export const TAG_EXEMPLO = "SEUTAG-20";

export type ResultadoLink = { ok: true; link: string } | { ok: false; motivo: string };

/**
 * Amazon: monta o link com o ASIN e a etiqueta de afiliado.
 * Shopee e Mercado Livre: usa EXATAMENTE o link recebido (só tira espaços das pontas).
 * Nunca inventa, encurta ou altera um link.
 */
export function obterLink(produto: Produto, amazonTag: string): ResultadoLink {
  const marketplace: Marketplace = produto.marketplace;

  if (marketplace === "amazon") {
    const asin = (produto.asin ?? "").toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(asin)) {
      return { ok: false, motivo: "ASIN ausente ou inválido (precisa ter 10 letras e números)" };
    }
    if (!/^[a-z0-9-]{3,40}$/i.test(amazonTag)) {
      return { ok: false, motivo: "Etiqueta de afiliado da Amazon inválida" };
    }
    return { ok: true, link: `https://www.amazon.com.br/dp/${asin}?tag=${amazonTag}` };
  }

  const link = produto.link_afiliado ?? "";
  if (link === "") return { ok: false, motivo: "Sem link de afiliado" };
  if (!/^https?:\/\/\S+$/i.test(link)) {
    return { ok: false, motivo: "O link de afiliado recebido não é um endereço válido" };
  }
  return { ok: true, link };
}

// --- Proibições de nicho ----------------------------------------------------

type Bloqueio = { grupo: string; padroes: string[] };

// Padrões em texto sem acento e minúsculo. Valem como "começo de palavra":
// "emagrec" pega emagrecedor, emagrecimento, emagrecer...
const BLOQUEIOS: Bloqueio[] = [
  {
    grupo: "medicamento",
    padroes: [
      "medicament", "remedio", "tarja (preta|vermelha)", "receita medica", "antibiotic",
      "dipirona", "paracetamol", "ibuprofeno", "omeprazol", "amoxicilina", "dorflex", "neosaldina",
      "novalgina", "tylenol", "rivotril", "ozempic", "mounjaro", "wegovy", "saxenda", "viagra",
      "sildenafil", "tadalafil", "cialis", "minoxidil", "finasterida", "isotretinoina", "roacutan",
    ],
  },
  {
    grupo: "anabolizante",
    padroes: [
      "anabolizante", "esteroide", "testosterona", "clembuterol", "oxandrolona", "stanozolol",
      "trembolona", "durateston", "deca durabolin", "sarms?\\b", "ostarina", "cardarina", "hcg\\b",
    ],
  },
  {
    grupo: "emagrecedor ou milagroso",
    padroes: [
      "emagrec", "queimador de gordura", "fat burner", "inibidor de apetite", "moderador de apetite",
      "secar barriga", "seca barriga", "milagr",
    ],
  },
  {
    grupo: "cigarro eletrônico",
    padroes: ["cigarro eletronico", "vapes?\\b", "e-?cig", "juul\\b", "elfbar", "pod descartavel"],
  },
];

const COMPILADOS = BLOQUEIOS.map((b) => ({
  grupo: b.grupo,
  regex: new RegExp(`(?<![a-z0-9])(${b.padroes.join("|")})`),
}));

export function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Procura termos proibidos no título e na categoria. Devolve o que achou, ou null. */
export function procurarProibido(produto: Produto): { grupo: string; termo: string } | null {
  const texto = semAcento(`${produto.titulo} ${produto.categoria}`);
  for (const { grupo, regex } of COMPILADOS) {
    const achou = regex.exec(texto);
    if (achou) return { grupo, termo: achou[1] };
  }
  return null;
}
