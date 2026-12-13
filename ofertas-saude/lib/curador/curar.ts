import { descreverErroIA, encurtarNome, frasePadrao, type Julgador } from "./julgador";
import {
  cortarNoLimite,
  conferirMensagem,
  cupomValido,
  limparTexto,
  montarMensagem,
  problemasNaFrase,
  problemasNoNome,
  type PecasMensagem,
} from "./mensagem";
import { ROTULO_CATEGORIA, SUPLEMENTOS, type CategoriaNicho } from "./receita";
import {
  TAG_EXEMPLO,
  descontoReal,
  formatarReais,
  obterLink,
  procurarProibido,
  verificarQualidade,
} from "./regras";
import { produtoSchema, type ResultadoCuradoria, type Verificacao } from "./tipos";

export type OpcoesCuradoria = {
  /** Quem decide o nicho e escreve o nome curto e a frase (Claude, ou o modo sem IA). */
  julgador: Julgador;
  /** Etiqueta de afiliado da Amazon. */
  amazonTag: string;
  /** Só informativo: mostra na tela se a IA foi usada. */
  usaIA: boolean;
  /** Chamado quando a consulta à IA falha (para registrar o motivo técnico em log). */
  aoErrar?: (erro: unknown) => void;
};

const LIMITE_NOME = 40;
const LIMITE_FRASE = 90;

/**
 * Decide se UM produto deve ser publicado e, se sim, escreve a mensagem.
 * Regra de ouro: qualquer erro, dúvida ou resposta estranha resulta em NÃO publicar.
 */
export async function curar(entrada: unknown, opcoes: OpcoesCuradoria): Promise<ResultadoCuradoria> {
  const detalhes: ResultadoCuradoria["detalhes"] = {
    desconto_pct: null,
    verificacoes: [],
    avisos: [],
    caracteres: null,
    emojis: null,
    link: null,
    usou_ia: opcoes.usaIA,
  };
  const verificacoes = detalhes.verificacoes;

  const rejeitar = (motivo: string): ResultadoCuradoria => ({
    resultado: { publicar: false, motivo, mensagem: "" },
    detalhes,
  });

  // 1. Os dados chegaram no formato certo?
  const lido = produtoSchema.safeParse(entrada);
  if (!lido.success) {
    const campos = [...new Set(lido.error.issues.map((i) => String(i.path[0] ?? "dados")))];
    return rejeitar(`Dados inválidos: confira ${campos.join(", ")}`);
  }
  const produto = lido.data;
  detalhes.desconto_pct = Math.round(descontoReal(produto.preco_atual, produto.preco_anterior) * 10) / 10;

  // 2. Link
  const link = obterLink(produto, opcoes.amazonTag);
  verificacoes.push({
    item: "Link de afiliado",
    ok: link.ok,
    detalhe: link.ok ? "Link pronto, sem alterações" : link.motivo,
  });
  if (link.ok) {
    detalhes.link = link.link;
    if (produto.marketplace === "amazon" && opcoes.amazonTag === TAG_EXEMPLO) {
      detalhes.avisos.push(
        `A etiqueta de afiliado da Amazon ainda é a de exemplo (${TAG_EXEMPLO}). Troque pela sua antes de publicar de verdade.`,
      );
    }
  }

  // 3. Itens proibidos (busca por termos)
  const proibido = procurarProibido(produto);
  verificacoes.push({
    item: "Itens proibidos",
    ok: !proibido,
    detalhe: proibido
      ? `Produto proibido (${proibido.grupo}): encontrei "${proibido.termo}" no título ou na categoria`
      : "Nenhum termo proibido encontrado",
  });

  // 4. Qualidade (desconto, avaliações, preço anterior)
  verificacoes.push(...verificarQualidade(produto));

  const falhas = verificacoes.filter((v) => !v.ok);
  if (falhas.length > 0) return rejeitar(falhas.map((f) => f.detalhe).join("; "));
  if (!link.ok) return rejeitar(link.motivo); // (já coberto acima; deixa o TypeScript tranquilo)

  // 5. Nicho e texto: quem decide é o julgador (Claude). Falha = não publica.
  const dadosParaJulgar = {
    marketplace: produto.marketplace,
    titulo: produto.titulo,
    categoria: produto.categoria,
  };
  let julgamento;
  try {
    julgamento = await opcoes.julgador(dadosParaJulgar);
  } catch (erro) {
    opcoes.aoErrar?.(erro);
    verificacoes.push({
      item: "Análise do nicho",
      ok: false,
      detalhe: `Não consegui consultar a IA: ${descreverErroIA(erro)}`,
    });
    return rejeitar(
      `Não foi possível analisar o produto agora (erro ao consultar a IA: ${descreverErroIA(erro)}). Nada foi publicado`,
    );
  }

  const categoria = julgamento.categoria;
  if (!julgamento.permitido || categoria === "fora_do_nicho") {
    const motivo = limparTexto(julgamento.motivo_recusa).slice(0, 160) || "Produto fora do nicho de saúde e bem-estar";
    verificacoes.push({ item: "Nicho", ok: false, detalhe: motivo });
    return rejeitar(motivo);
  }
  verificacoes.push({ item: "Nicho", ok: true, detalhe: `Categoria: ${ROTULO_CATEGORIA[categoria]}` });

  // 6. Texto: limpa e confere. Se a frase tiver promessa proibida, pede uma segunda tentativa.
  let nome = cortarNoLimite(limparTexto(julgamento.nome_curto), LIMITE_NOME);
  if (problemasNoNome(nome).length > 0) {
    nome = encurtarNome(limparTexto(produto.titulo), LIMITE_NOME);
    detalhes.avisos.push("O nome curto sugerido pela IA não serviu; usei o início do título do produto.");
  }

  let frase = limparTexto(julgamento.frase);
  let problemas = problemasNaFrase(frase);
  if (problemas.length > 0) {
    try {
      const segunda = await opcoes.julgador(dadosParaJulgar, problemas.join("; "));
      frase = limparTexto(segunda.frase);
      problemas = problemasNaFrase(frase);
    } catch {
      problemas = ["sem resposta da IA na segunda tentativa"];
    }
  }
  if (problemas.length > 0) {
    frase = frasePadrao(categoria as CategoriaNicho);
    detalhes.avisos.push(`A frase escrita pela IA foi recusada pelo fiscal (${problemas.join(", ")}); usei uma frase neutra.`);
  }
  frase = cortarNoLimite(frase, LIMITE_FRASE);

  const cupom = cupomValido(produto.cupom);
  if (produto.cupom && !cupom) {
    detalhes.avisos.push("O cupom informado tem formato estranho e foi deixado de fora da mensagem.");
  }

  // 7. Monta e confere. Se passar de 500 caracteres, tenta encurtar nome e frase.
  const suplemento = julgamento.eh_suplemento || SUPLEMENTOS.includes(categoria);
  const base: PecasMensagem = {
    nome,
    frase,
    precoAnterior: produto.preco_anterior,
    precoAtual: produto.preco_atual,
    cupom,
    marketplace: produto.marketplace,
    link: link.link,
    suplemento,
  };
  const esperado = { link: link.link, suplemento };

  let mensagem = montarMensagem(base);
  let conferencia = conferirMensagem(mensagem, esperado);
  if (!conferencia.ok && conferencia.problemas.every((p) => p.startsWith("passa de"))) {
    const menor: PecasMensagem = {
      ...base,
      nome: cortarNoLimite(nome, 28),
      frase: cortarNoLimite(frase, 60),
    };
    mensagem = montarMensagem(menor);
    conferencia = conferirMensagem(mensagem, esperado);
    if (conferencia.ok) detalhes.avisos.push("Encurtei o nome e a frase para caber em 500 caracteres.");
  }

  detalhes.caracteres = conferencia.caracteres;
  detalhes.emojis = conferencia.emojis;
  const verificacaoMensagem: Verificacao = {
    item: "Formato da mensagem",
    ok: conferencia.ok,
    detalhe: conferencia.ok
      ? `${conferencia.caracteres} caracteres (máx. 500) e ${conferencia.emojis} emojis (máx. 3)`
      : conferencia.problemas.join("; "),
  };
  verificacoes.push(verificacaoMensagem);
  if (!conferencia.ok) {
    return rejeitar(`A mensagem não passou na conferência de formato: ${conferencia.problemas.join("; ")}`);
  }

  const pct = Math.floor(descontoReal(produto.preco_atual, produto.preco_anterior));
  return {
    resultado: {
      publicar: true,
      motivo: `Aprovado: ${pct}% de desconto (${formatarReais(produto.preco_anterior)} → ${formatarReais(produto.preco_atual)}), nota ${produto.avaliacao.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} com ${produto.num_avaliacoes} avaliações, categoria ${ROTULO_CATEGORIA[categoria]}`,
      mensagem,
    },
    detalhes,
  };
}
