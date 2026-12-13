import { descontoExibido, formatarReais, semAcento } from "./regras";
import { NOME_LOJA, type Marketplace } from "./tipos";

// ---------------------------------------------------------------------------
// Monta a mensagem final e confere se ela obedece ao formato.
// O código escreve preços, desconto, cupom, loja, link e avisos; do Claude vêm
// apenas o nome curto e a frase, que passam por limpeza e por um "fiscal".
// ---------------------------------------------------------------------------

export const LIMITE_CARACTERES = 500;
export const LIMITE_EMOJIS = 3;
export const AVISO_SUPLEMENTO = "Consulte um profissional de saúde antes de usar.";
export const AVISO_AFILIADO = "🔗 Link de afiliado. Posso ganhar comissão, sem custo extra pra você.";

const REGEX_EMOJI = /\p{Extended_Pictographic}/gu;

export function contarEmojis(texto: string): number {
  return (texto.match(REGEX_EMOJI) ?? []).length;
}

/** Deixa o texto "seguro" para entrar na mensagem: uma linha, sem formatação do WhatsApp e sem emojis. */
export function limparTexto(texto: string): string {
  return texto
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[*_~`]/g, "")
    .replace(/\p{Extended_Pictographic}|️|‍/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Corta no limite sem partir palavra no meio. */
export function cortarNoLimite(texto: string, limite: number): string {
  if (texto.length <= limite) return texto;
  const corte = texto.slice(0, limite);
  const espaco = corte.lastIndexOf(" ");
  const base = espaco > limite * 0.5 ? corte.slice(0, espaco) : corte;
  return base.replace(/[\s,;:.\-–]+$/, "");
}

// Promessas e alegações que a receita proíbe na frase de utilidade.
const ALEGACOES: { regex: RegExp; motivo: string }[] = [
  { regex: /\bcur(a|as|ar|am|ado|ada)\b/, motivo: "promete cura" },
  { regex: /\btrat(a|am|ar|amento|amentos)\b/, motivo: "fala em tratamento" },
  { regex: /emagrec|perd(e|er|a)\s+peso|queim(a|ar)\s+gordura|secar\s+(a\s+)?barriga|definir\s+o\s+corpo/, motivo: "promete emagrecimento" },
  { regex: /garantid|garantia\s+de\s+resultado|comprovad|infalivel|milagr|revolucionari|100%\s+eficaz|eficaz/, motivo: "promete resultado garantido" },
  { regex: /(recomendad|indicad|aprovad|aconselhad|atestad)[oa]s?\s+(por|pel[oa]s?)|\bmedic[oa]s?\b|\bmedicina\b|dermatologist|nutricionist/, motivo: "cita aprovação ou recomendação de profissionais" },
  { regex: /anvisa/, motivo: "cita a Anvisa" },
  { regex: /\b(elimina|eliminar|previne|prevenir|combate|combater|alivia|aliviar)\b/, motivo: "usa verbo de efeito terapêutico" },
  { regex: /https?:|www\.|\.com\b|\.br\b/, motivo: "contém endereço de internet" },
];

/** Lista o que está errado na frase (vazio = ok). */
export function problemasNaFrase(frase: string): string[] {
  const limpa = limparTexto(frase);
  const problemas: string[] = [];
  if (limpa.length < 8) problemas.push("frase vazia ou curta demais");
  const texto = semAcento(limpa);
  for (const { regex, motivo } of ALEGACOES) {
    if (regex.test(texto)) problemas.push(motivo);
  }
  return problemas;
}

export function problemasNoNome(nome: string): string[] {
  const limpo = limparTexto(nome);
  const problemas: string[] = [];
  if (limpo.length < 2) problemas.push("nome do produto vazio");
  if (/https?:|www\./i.test(limpo)) problemas.push("nome contém endereço de internet");
  return problemas;
}

/** Cupom precisa parecer um código (letras, números e poucos símbolos); senão não vai para a mensagem. */
export function cupomValido(cupom: string | undefined): string | null {
  if (!cupom) return null;
  const limpo = cupom.trim();
  return /^[\p{L}\p{N}_\-%.]{2,30}$/u.test(limpo) ? limpo : null;
}

export type PecasMensagem = {
  nome: string;
  frase: string;
  precoAnterior: number;
  precoAtual: number;
  cupom: string | null;
  marketplace: Marketplace;
  link: string;
  suplemento: boolean;
};

export function montarMensagem(p: PecasMensagem): string {
  const pct = descontoExibido(p.precoAtual, p.precoAnterior);
  const linhas = [
    `*${p.nome}*`,
    `~${formatarReais(p.precoAnterior)}~ → *${formatarReais(p.precoAtual)}* (-${pct}%)`,
    p.frase,
  ];
  if (p.cupom) linhas.push(`🎟️ Cupom: ${p.cupom}`);
  linhas.push(`🛒 ${NOME_LOJA[p.marketplace]}: ${p.link}`);
  if (p.suplemento) linhas.push(AVISO_SUPLEMENTO);
  linhas.push(AVISO_AFILIADO);
  return linhas.join("\n");
}

export type ConferenciaMensagem = {
  ok: boolean;
  caracteres: number;
  emojis: number;
  problemas: string[];
};

/** Fiscal final: confere o texto já montado. */
export function conferirMensagem(
  mensagem: string,
  esperado: { link: string; suplemento: boolean },
): ConferenciaMensagem {
  const caracteres = mensagem.length;
  const emojis = contarEmojis(mensagem);
  const problemas: string[] = [];
  if (caracteres > LIMITE_CARACTERES) problemas.push(`passa de ${LIMITE_CARACTERES} caracteres (${caracteres})`);
  if (emojis > LIMITE_EMOJIS) problemas.push(`tem mais de ${LIMITE_EMOJIS} emojis (${emojis})`);
  if (!mensagem.endsWith(AVISO_AFILIADO)) problemas.push("não termina com o aviso de link de afiliado");
  if (esperado.suplemento && !mensagem.includes(AVISO_SUPLEMENTO)) problemas.push("falta o aviso para suplementos");
  if (!esperado.suplemento && mensagem.includes(AVISO_SUPLEMENTO)) problemas.push("aviso de suplemento fora de lugar");
  if (!mensagem.includes(esperado.link)) problemas.push("o link não aparece exatamente como recebido");
  const ocorrenciasDoLink = mensagem.split(esperado.link).length - 1;
  if (ocorrenciasDoLink !== 1) problemas.push("o link deve aparecer uma única vez");
  return { ok: problemas.length === 0, caracteres, emojis, problemas };
}
