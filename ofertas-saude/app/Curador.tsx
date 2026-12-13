"use client";

import {
  Bot,
  Check,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Copy,
  FileJson,
  LoaderCircle,
  Lock,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { EXEMPLOS } from "@/lib/curador/exemplos";
import type { Marketplace, ResultadoCuradoria } from "@/lib/curador/tipos";

type Campos = {
  marketplace: Marketplace;
  titulo: string;
  categoria: string;
  preco_atual: string;
  preco_anterior: string;
  cupom: string;
  url_produto: string;
  link_afiliado: string;
  asin: string;
  avaliacao: string;
  num_avaliacoes: string;
};

const VAZIO: Campos = {
  marketplace: "shopee",
  titulo: "",
  categoria: "",
  preco_atual: "",
  preco_anterior: "",
  cupom: "",
  url_produto: "",
  link_afiliado: "",
  asin: "",
  avaliacao: "",
  num_avaliacoes: "",
};

type Estado = {
  ia: boolean;
  modelo: string | null;
  precisaSenha: boolean;
  senhaNaoConfigurada: boolean;
  autorizado: boolean;
  etiquetaAmazonDeExemplo: boolean;
};

const CHAVE_SENHA = "curador:senha";

function lerSenhaGuardada(): string {
  try {
    return window.localStorage.getItem(CHAVE_SENHA) ?? "";
  } catch {
    return "";
  }
}

function texto(valor: unknown): string {
  if (valor === undefined || valor === null) return "";
  return typeof valor === "number" ? String(valor).replace(".", ",") : String(valor);
}

function camposDoExemplo(produto: Record<string, unknown>): Campos {
  return {
    marketplace: (produto.marketplace as Marketplace) ?? "shopee",
    titulo: texto(produto.titulo),
    categoria: texto(produto.categoria),
    preco_atual: texto(produto.preco_atual),
    preco_anterior: texto(produto.preco_anterior),
    cupom: texto(produto.cupom),
    url_produto: texto(produto.url_produto),
    link_afiliado: texto(produto.link_afiliado),
    asin: texto(produto.asin),
    avaliacao: texto(produto.avaliacao),
    num_avaliacoes: texto(produto.num_avaliacoes),
  };
}

function montarProduto(c: Campos): Record<string, string> {
  const produto: Record<string, string> = {
    marketplace: c.marketplace,
    titulo: c.titulo,
    categoria: c.categoria,
    preco_atual: c.preco_atual,
    preco_anterior: c.preco_anterior,
    url_produto: c.url_produto,
    avaliacao: c.avaliacao,
    num_avaliacoes: c.num_avaliacoes,
  };
  if (c.cupom.trim()) produto.cupom = c.cupom;
  if (c.marketplace === "amazon") {
    if (c.asin.trim()) produto.asin = c.asin;
  } else if (c.link_afiliado.trim()) {
    produto.link_afiliado = c.link_afiliado;
  }
  return produto;
}

/** Mostra *negrito* e ~riscado~ do jeito que o WhatsApp mostra. */
function formatarWhatsApp(mensagem: string): ReactNode[] {
  return mensagem.split(/(\*[^*\n]+\*|~[^~\n]+~)/g).map((parte, i) => {
    if (parte.length > 2 && parte.startsWith("*") && parte.endsWith("*")) return <strong key={i}>{parte.slice(1, -1)}</strong>;
    if (parte.length > 2 && parte.startsWith("~") && parte.endsWith("~")) return <s key={i}>{parte.slice(1, -1)}</s>;
    return <span key={i}>{parte}</span>;
  });
}

const entrada =
  "min-h-12 w-full rounded-xl border border-linha bg-cartao px-3.5 text-[16px] placeholder:text-suave/70 focus:border-marca focus:outline-none focus:ring-2 focus:ring-marca/20";

function Campo({
  rotulo,
  dica,
  htmlFor,
  children,
}: {
  rotulo: string;
  dica?: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13.5px] font-medium">
        {rotulo}
      </label>
      {children}
      {dica && <p className="mt-1 text-[12px] text-suave">{dica}</p>}
    </div>
  );
}

export function Curador() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [senha, setSenha] = useState(lerSenhaGuardada);
  const [rascunhoSenha, setRascunhoSenha] = useState("");
  const [erroSenha, setErroSenha] = useState(false);

  const [aba, setAba] = useState<"formulario" | "json">("formulario");
  const [campos, setCampos] = useState<Campos>(VAZIO);
  const [jsonTexto, setJsonTexto] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resposta, setResposta] = useState<ResultadoCuradoria | null>(null);
  const [copiado, setCopiado] = useState<"mensagem" | "json" | null>(null);

  async function buscarEstado(senhaUsada: string): Promise<Estado | null> {
    try {
      const r = await fetch("/api/curar", { headers: { "x-senha": senhaUsada }, cache: "no-store" });
      return (await r.json()) as Estado;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    let cancelado = false;
    buscarEstado(senha).then((e) => {
      if (!cancelado) setEstado(e);
    });
    return () => {
      cancelado = true;
    };
    // Só na primeira carga: depois, a tela atualiza o estado ao digitar a senha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function entrarComSenha(evento: FormEvent) {
    evento.preventDefault();
    setErroSenha(false);
    const novo = await buscarEstado(rascunhoSenha);
    if (novo?.autorizado) {
      try {
        window.localStorage.setItem(CHAVE_SENHA, rascunhoSenha);
      } catch {
        // sem armazenamento: vale só nesta visita
      }
      setSenha(rascunhoSenha);
      setEstado(novo);
    } else {
      setErroSenha(true);
    }
  }

  function atualizar<K extends keyof Campos>(campo: K, valor: Campos[K]) {
    setCampos((atual) => ({ ...atual, [campo]: valor }));
  }

  function carregarExemplo(id: string) {
    const exemplo = EXEMPLOS.find((e) => e.id === id);
    if (!exemplo) return;
    setCampos(camposDoExemplo(exemplo.produto));
    setJsonTexto(JSON.stringify(exemplo.produto, null, 2));
    setResposta(null);
    setErro(null);
  }

  function mudarAba(nova: "formulario" | "json") {
    if (nova === "json" && aba === "formulario") {
      setJsonTexto(JSON.stringify(montarProduto(campos), null, 2));
    }
    setAba(nova);
  }

  async function analisar(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);
    setResposta(null);

    let produto: unknown;
    if (aba === "json") {
      try {
        produto = JSON.parse(jsonTexto);
      } catch {
        setErro("O texto não é um JSON válido. Confira vírgulas, aspas e chaves.");
        return;
      }
    } else {
      produto = montarProduto(campos);
    }

    setCarregando(true);
    try {
      const r = await fetch("/api/curar", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-senha": senha },
        body: JSON.stringify({ produto }),
      });
      const corpo = await r.json();
      if (r.status === 401) {
        setEstado((e) => (e ? { ...e, autorizado: false } : e));
        setErro("Senha incorreta. Digite novamente.");
      } else if (!r.ok) {
        setErro(corpo.erro ?? "Não foi possível analisar agora.");
      } else {
        setResposta(corpo as ResultadoCuradoria);
      }
    } catch {
      setErro("Sem conexão com o servidor. Confira a internet e tente de novo.");
    } finally {
      setCarregando(false);
    }
  }

  async function copiar(conteudo: string, qual: "mensagem" | "json") {
    try {
      await navigator.clipboard.writeText(conteudo);
    } catch {
      const area = document.createElement("textarea");
      area.value = conteudo;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopiado(qual);
    setTimeout(() => setCopiado(null), 2000);
  }

  const bloqueado = estado !== null && !estado.autorizado;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pb-16 pt-6">
      <header className="mb-5">
        <p className="text-[11.5px] font-semibold uppercase tracking-wider text-marca">Saúde e bem-estar</p>
        <h1 className="text-[26px] font-bold leading-tight tracking-tight">Curador de ofertas</h1>
        <p className="mt-1 text-[13.5px] text-suave">
          Cole os dados de um produto: eu digo se ele deve ser publicado e escrevo a mensagem do WhatsApp.
        </p>
        {estado && (
          <p
            className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium ${
              estado.ia ? "bg-marca-clara text-marca-escura" : "bg-alerta-claro text-alerta"
            }`}
          >
            <Bot size={14} strokeWidth={1.8} aria-hidden />
            {estado.ia ? `IA ativa (${estado.modelo})` : "Modo sem IA: frases genéricas"}
          </p>
        )}
      </header>

      {estado?.senhaNaoConfigurada && (
        <p role="alert" className="mb-4 flex gap-2.5 rounded-xl bg-perigo-claro p-3.5 text-[13.5px] leading-snug text-perigo">
          <TriangleAlert size={18} strokeWidth={1.7} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            O servidor ainda não tem a senha de acesso (<code>CURADOR_SENHA</code>). Cadastre-a para liberar o uso.
          </span>
        </p>
      )}

      {bloqueado && !estado.senhaNaoConfigurada ? (
        <form onSubmit={entrarComSenha} className="space-y-3 rounded-2xl border border-linha bg-cartao p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <Lock size={17} strokeWidth={1.7} aria-hidden /> Acesso protegido
          </h2>
          <Campo rotulo="Senha de acesso" htmlFor="senha-acesso">
            <input
              id="senha-acesso"
              type="password"
              value={rascunhoSenha}
              onChange={(e) => {
                setRascunhoSenha(e.target.value);
                setErroSenha(false);
              }}
              autoComplete="current-password"
              className={entrada}
            />
          </Campo>
          {erroSenha && (
            <p role="alert" className="text-[13px] font-medium text-perigo">
              Senha incorreta.
            </p>
          )}
          <button
            type="submit"
            disabled={!rascunhoSenha}
            className="min-h-12 w-full rounded-full bg-marca px-6 text-[14px] font-semibold text-white active:bg-marca-escura disabled:opacity-50"
          >
            Entrar
          </button>
        </form>
      ) : (
        !estado?.senhaNaoConfigurada && (
          <form onSubmit={analisar} className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <div role="tablist" aria-label="Como informar o produto" className="inline-flex rounded-full bg-marca-clara p-1">
                {(
                  [
                    ["formulario", "Preencher"],
                    ["json", "Colar JSON"],
                  ] as const
                ).map(([id, rotulo]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={aba === id}
                    onClick={() => mudarAba(id)}
                    className={`min-h-10 rounded-full px-4 text-[13px] font-semibold ${
                      aba === id ? "bg-cartao text-marca-escura shadow-sm" : "text-suave"
                    }`}
                  >
                    {rotulo}
                  </button>
                ))}
              </div>
              <label className="sr-only" htmlFor="exemplo">
                Carregar um exemplo
              </label>
              <select
                id="exemplo"
                value=""
                onChange={(e) => carregarExemplo(e.target.value)}
                className="min-h-10 flex-1 rounded-full border border-linha bg-cartao px-3 text-[13px] text-suave"
              >
                <option value="">Carregar um exemplo…</option>
                {EXEMPLOS.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.rotulo}
                  </option>
                ))}
              </select>
            </div>

            {aba === "formulario" ? (
              <div className="space-y-4 rounded-2xl border border-linha bg-cartao p-4">
                <Campo rotulo="Loja" htmlFor="marketplace">
                  <select
                    id="marketplace"
                    value={campos.marketplace}
                    onChange={(e) => atualizar("marketplace", e.target.value as Marketplace)}
                    className={entrada}
                  >
                    <option value="amazon">Amazon</option>
                    <option value="shopee">Shopee</option>
                    <option value="mercadolivre">Mercado Livre</option>
                  </select>
                </Campo>
                <Campo rotulo="Título do produto" htmlFor="titulo">
                  <input id="titulo" value={campos.titulo} onChange={(e) => atualizar("titulo", e.target.value)} maxLength={300} className={entrada} />
                </Campo>
                <Campo rotulo="Categoria na loja" htmlFor="categoria" dica="Como a loja classifica o produto (ex.: Suplementos > Proteínas).">
                  <input id="categoria" value={campos.categoria} onChange={(e) => atualizar("categoria", e.target.value)} maxLength={200} className={entrada} />
                </Campo>
                <div className="grid grid-cols-2 gap-3">
                  <Campo rotulo="Preço atual (R$)" htmlFor="preco_atual">
                    <input id="preco_atual" inputMode="decimal" value={campos.preco_atual} onChange={(e) => atualizar("preco_atual", e.target.value)} placeholder="89,90" className={entrada} />
                  </Campo>
                  <Campo rotulo="Preço anterior (R$)" htmlFor="preco_anterior">
                    <input id="preco_anterior" inputMode="decimal" value={campos.preco_anterior} onChange={(e) => atualizar("preco_anterior", e.target.value)} placeholder="139,90" className={entrada} />
                  </Campo>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Campo rotulo="Nota (0 a 5)" htmlFor="avaliacao">
                    <input id="avaliacao" inputMode="decimal" value={campos.avaliacao} onChange={(e) => atualizar("avaliacao", e.target.value)} placeholder="4,6" className={entrada} />
                  </Campo>
                  <Campo rotulo="Nº de avaliações" htmlFor="num_avaliacoes">
                    <input id="num_avaliacoes" inputMode="numeric" value={campos.num_avaliacoes} onChange={(e) => atualizar("num_avaliacoes", e.target.value)} placeholder="1240" className={entrada} />
                  </Campo>
                </div>
                {campos.marketplace === "amazon" ? (
                  <Campo rotulo="ASIN" htmlFor="asin" dica="Código de 10 letras e números que aparece na página do produto. O link é montado por mim.">
                    <input id="asin" value={campos.asin} onChange={(e) => atualizar("asin", e.target.value)} maxLength={20} autoCapitalize="characters" className={entrada} />
                  </Campo>
                ) : (
                  <Campo rotulo="Link de afiliado" htmlFor="link_afiliado" dica="O link pronto, gerado no seu programa de afiliados. Eu uso exatamente como você colar.">
                    <input id="link_afiliado" inputMode="url" value={campos.link_afiliado} onChange={(e) => atualizar("link_afiliado", e.target.value)} autoCapitalize="none" className={entrada} />
                  </Campo>
                )}
                <Campo rotulo="Cupom (opcional)" htmlFor="cupom">
                  <input id="cupom" value={campos.cupom} onChange={(e) => atualizar("cupom", e.target.value)} maxLength={60} autoCapitalize="characters" className={entrada} />
                </Campo>
                <Campo rotulo="Endereço do produto (opcional)" htmlFor="url_produto">
                  <input id="url_produto" inputMode="url" value={campos.url_produto} onChange={(e) => atualizar("url_produto", e.target.value)} autoCapitalize="none" className={entrada} />
                </Campo>
              </div>
            ) : (
              <div className="rounded-2xl border border-linha bg-cartao p-4">
                <Campo rotulo="Dados do produto em JSON" htmlFor="json" dica="Os mesmos campos do formulário: marketplace, titulo, categoria, preco_atual, preco_anterior, cupom, url_produto, link_afiliado, asin, avaliacao, num_avaliacoes.">
                  <textarea
                    id="json"
                    value={jsonTexto}
                    onChange={(e) => setJsonTexto(e.target.value)}
                    rows={14}
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    className={`${entrada} resize-y py-3 font-mono text-[14px] leading-snug`}
                  />
                </Campo>
              </div>
            )}

            {erro && (
              <p role="alert" className="flex gap-2.5 rounded-xl bg-perigo-claro p-3.5 text-[13.5px] font-medium leading-snug text-perigo">
                <TriangleAlert size={18} strokeWidth={1.7} aria-hidden className="mt-0.5 shrink-0" />
                {erro}
              </p>
            )}

            <button
              type="submit"
              disabled={carregando}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-marca px-6 text-[15px] font-semibold text-white active:bg-marca-escura disabled:opacity-60"
            >
              {carregando ? (
                <>
                  <LoaderCircle size={19} strokeWidth={1.8} aria-hidden className="animate-spin" /> Analisando…
                </>
              ) : (
                "Analisar produto"
              )}
            </button>
          </form>
        )
      )}

      {resposta && (
        <section aria-live="polite" aria-labelledby="titulo-resultado" className="mt-8 space-y-4">
          <h2 id="titulo-resultado" className="sr-only">
            Resultado
          </h2>

          <div
            className={`flex gap-3 rounded-2xl p-4 ${
              resposta.resultado.publicar ? "bg-marca-clara text-marca-escura" : "bg-perigo-claro text-perigo"
            }`}
          >
            {resposta.resultado.publicar ? (
              <CircleCheck size={24} strokeWidth={1.7} aria-hidden className="shrink-0" />
            ) : (
              <CircleX size={24} strokeWidth={1.7} aria-hidden className="shrink-0" />
            )}
            <div>
              <p className="text-[17px] font-bold leading-tight">{resposta.resultado.publicar ? "Publicar" : "Não publicar"}</p>
              <p className="mt-1 text-[13.5px] leading-snug">{resposta.resultado.motivo}</p>
            </div>
          </div>

          {resposta.resultado.publicar && (
            <div>
              <p className="mb-2 px-1 text-[13px] font-semibold">Mensagem pronta</p>
              <div className="rounded-2xl rounded-tl-sm border border-[#c9e8ad] bg-balao p-4 text-[14px] leading-relaxed text-[#111]">
                <p className="whitespace-pre-wrap break-words">{formatarWhatsApp(resposta.resultado.mensagem)}</p>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 px-1">
                <p className="text-[12px] tabular-nums text-suave">
                  {resposta.detalhes.caracteres}/500 caracteres · {resposta.detalhes.emojis}/3 emojis
                </p>
                <button
                  type="button"
                  onClick={() => copiar(resposta.resultado.mensagem, "mensagem")}
                  className="flex min-h-11 items-center gap-2 rounded-full bg-marca px-5 text-[13.5px] font-semibold text-white active:bg-marca-escura"
                >
                  {copiado === "mensagem" ? <ClipboardCheck size={16} strokeWidth={1.8} aria-hidden /> : <Copy size={16} strokeWidth={1.8} aria-hidden />}
                  {copiado === "mensagem" ? "Copiada!" : "Copiar mensagem"}
                </button>
              </div>
            </div>
          )}

          {resposta.detalhes.avisos.length > 0 && (
            <div className="rounded-xl bg-alerta-claro p-3.5 text-[13px] leading-snug text-alerta">
              <p className="mb-1 flex items-center gap-1.5 font-semibold">
                <TriangleAlert size={15} strokeWidth={1.8} aria-hidden /> Atenção
              </p>
              <ul className="list-disc space-y-1 pl-5">
                {resposta.detalhes.avisos.map((aviso) => (
                  <li key={aviso}>{aviso}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-linha bg-cartao p-4">
            <p className="mb-2.5 text-[13px] font-semibold">O que foi conferido</p>
            <ul className="space-y-2">
              {resposta.detalhes.verificacoes.map((v) => (
                <li key={v.item} className="flex gap-2.5 text-[13px] leading-snug">
                  {v.ok ? (
                    <Check size={16} strokeWidth={2} aria-label="Passou" className="mt-0.5 shrink-0 text-marca" />
                  ) : (
                    <CircleX size={16} strokeWidth={1.8} aria-label="Não passou" className="mt-0.5 shrink-0 text-perigo" />
                  )}
                  <span>
                    <strong className="font-semibold">{v.item}:</strong> {v.detalhe}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <details className="rounded-2xl border border-linha bg-cartao p-4">
            <summary className="flex min-h-8 cursor-pointer items-center gap-2 text-[13px] font-semibold">
              <FileJson size={16} strokeWidth={1.7} aria-hidden /> Resultado em JSON (para automação)
            </summary>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-fundo p-3 font-mono text-[12.5px] leading-snug">
              {JSON.stringify(resposta.resultado, null, 2)}
            </pre>
            <button
              type="button"
              onClick={() => copiar(JSON.stringify(resposta.resultado), "json")}
              className="mt-3 flex min-h-11 items-center gap-2 rounded-full border border-linha px-4 text-[13px] font-medium active:bg-fundo"
            >
              {copiado === "json" ? <ClipboardCheck size={15} strokeWidth={1.8} aria-hidden /> : <Copy size={15} strokeWidth={1.8} aria-hidden />}
              {copiado === "json" ? "Copiado!" : "Copiar JSON"}
            </button>
          </details>
        </section>
      )}
    </main>
  );
}
