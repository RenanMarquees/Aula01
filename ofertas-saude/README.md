# Curador de ofertas · Saúde e bem-estar

Decide se uma oferta deve ser publicada no grupo de WhatsApp e escreve a mensagem.

## Como decide (Fase 1)

| Quem | O que faz |
| --- | --- |
| **Código** (`lib/curador/regras.ts`) | Desconto ≥ 15%, nota ≥ 4,0 com ≥ 50 avaliações, preço anterior não maior que 3x o atual, link de afiliado (Amazon: montado com o ASIN; Shopee e Mercado Livre: exatamente o recebido) e lista de itens proibidos (medicamentos, anabolizantes, emagrecedores, cigarro eletrônico). |
| **Claude** (`lib/curador/julgador.ts`) | Diz se o produto pertence ao nicho e escreve só o **nome curto** e a **frase de utilidade**. Sem a chave, o "modo sem IA" usa palavras-chave e frases genéricas. |
| **Fiscal** (`lib/curador/mensagem.ts`) | Limpa o texto da IA, barra promessas de saúde, links e emojis, monta a mensagem e confere: até 500 caracteres, até 3 emojis, link idêntico, avisos obrigatórios. |

Qualquer erro, dúvida ou resposta estranha resulta em **não publicar**.

Decisões de formato que a receita deixava em aberto:
- Para suplementos, o aviso "Consulte um profissional de saúde antes de usar." vem logo antes da última linha, para que **toda** mensagem termine com o aviso de link de afiliado.
- O preço anterior usa o riscado do WhatsApp com um til (`~texto~`), a forma documentada.
- O desconto mostrado é arredondado para baixo (nunca exagera).

## Rodar

```
npm install
npm run dev      # http://localhost:3000
npm test         # 55 testes automáticos
```

## Variáveis (veja `.env.example`)

| Nome | Para que serve |
| --- | --- |
| `CURADOR_SENHA` | Senha da página e da API. **Obrigatória em produção** (protege o gasto com a IA). |
| `ANTHROPIC_API_KEY` | Chave do Claude. Sem ela, funciona em modo sem IA. |
| `ANTHROPIC_MODEL` | Modelo do Claude. Padrão: `claude-sonnet-5-5`. |
| `AMAZON_TAG` | Sua etiqueta de afiliado da Amazon. Padrão: `SEUTAG-20` (só um modelo). |

## Publicar na Vercel

Projeto separado do cardápio, no mesmo repositório:
1. Importe o repositório de novo e, em **Root Directory**, escolha `ofertas-saude`.
2. Cadastre as quatro variáveis acima em *Settings > Environment Variables*.

## Próximas fases

2. Busca automática (Shopee e Amazon conforme as aprovações; Mercado Livre com link colado).
3. Envio ao WhatsApp (número exclusivo, intervalos, limite diário, modo "aprovar antes de enviar").
4. Painel de acompanhamento (publicados, recusados e erros).
