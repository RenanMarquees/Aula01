import Anthropic from "@anthropic-ai/sdk";
import { createHash, timingSafeEqual } from "node:crypto";
import { curar } from "@/lib/curador/curar";
import { criarJulgadorClaude, julgadorSemIA, MODELO_PADRAO } from "@/lib/curador/julgador";
import { TAG_EXEMPLO } from "@/lib/curador/regras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEM_CACHE = { "Cache-Control": "no-store" };
const TAMANHO_MAXIMO = 20_000;
const LIMITE_POR_JANELA = 30;
const JANELA_MS = 10 * 60 * 1000;

function configuracao() {
  return {
    apiKey: process.env.ANTHROPIC_API_KEY || undefined,
    modelo: process.env.ANTHROPIC_MODEL || MODELO_PADRAO,
    senha: process.env.CURADOR_SENHA || undefined,
    tag: process.env.AMAZON_TAG || TAG_EXEMPLO,
  };
}

function json(corpo: unknown, status = 200) {
  return Response.json(corpo, { status, headers: SEM_CACHE });
}

/** Compara senhas sem vazar, pelo tempo de resposta, quantas letras estavam certas. */
function senhaConfere(enviada: string, correta: string): boolean {
  const a = createHash("sha256").update(enviada).digest();
  const b = createHash("sha256").update(correta).digest();
  return timingSafeEqual(a, b);
}

type Acesso = "ok" | "negado" | "sem-senha-configurada";

function verificarAcesso(request: Request, senha: string | undefined): Acesso {
  if (!senha) {
    // Em produção a senha é obrigatória: sem ela qualquer pessoa gastaria a chave da IA.
    return process.env.NODE_ENV === "production" ? "sem-senha-configurada" : "ok";
  }
  return senhaConfere(request.headers.get("x-senha") ?? "", senha) ? "ok" : "negado";
}

// Limite simples de uso por endereço (vale por instância do servidor; é uma proteção extra).
const usos = new Map<string, number[]>();
function passouDoLimite(request: Request): boolean {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const agora = Date.now();
  const recentes = (usos.get(ip) ?? []).filter((t) => agora - t < JANELA_MS);
  recentes.push(agora);
  usos.set(ip, recentes);
  if (usos.size > 5000) usos.clear();
  return recentes.length > LIMITE_POR_JANELA;
}

/** Estado do sistema para a tela (nunca devolve chaves nem senhas). */
export async function GET(request: Request) {
  const { apiKey, modelo, senha, tag } = configuracao();
  const acesso = verificarAcesso(request, senha);
  return json({
    ia: Boolean(apiKey),
    modelo: apiKey ? modelo : null,
    precisaSenha: Boolean(senha),
    senhaNaoConfigurada: acesso === "sem-senha-configurada",
    autorizado: acesso === "ok",
    etiquetaAmazonDeExemplo: tag === TAG_EXEMPLO,
  });
}

export async function POST(request: Request) {
  const { apiKey, modelo, senha, tag } = configuracao();

  const acesso = verificarAcesso(request, senha);
  if (acesso === "sem-senha-configurada") {
    return json({ erro: "O servidor ainda não tem a senha configurada (CURADOR_SENHA). Cadastre-a para liberar o uso." }, 503);
  }
  if (acesso === "negado") return json({ erro: "Senha incorreta." }, 401);

  if (passouDoLimite(request)) {
    return json({ erro: "Muitas análises em pouco tempo. Aguarde alguns minutos e tente de novo." }, 429);
  }

  const texto = await request.text();
  if (texto.length > TAMANHO_MAXIMO) return json({ erro: "Dados grandes demais." }, 413);

  let corpo: unknown;
  try {
    corpo = JSON.parse(texto);
  } catch {
    return json({ erro: "O texto enviado não é um JSON válido." }, 400);
  }
  const produto =
    corpo && typeof corpo === "object" && "produto" in corpo ? (corpo as { produto: unknown }).produto : corpo;

  const julgador = apiKey
    ? criarJulgadorClaude({
        cliente: new Anthropic({ apiKey, timeout: 30_000, maxRetries: 2 }),
        modelo,
      })
    : julgadorSemIA;

  const resposta = await curar(produto, {
    julgador,
    amazonTag: tag,
    usaIA: Boolean(apiKey),
    aoErrar: (erro) => console.error("Falha ao consultar a IA:", erro instanceof Error ? erro.message : erro),
  });
  return json(resposta);
}
