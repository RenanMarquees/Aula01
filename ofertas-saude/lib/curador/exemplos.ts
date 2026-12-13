// Produtos de exemplo: servem para a tela ("Carregar exemplo") e para os testes.
// Os links são fictícios.

export type Exemplo = {
  id: string;
  rotulo: string;
  /** O que a receita deve decidir para este exemplo. */
  esperado: "publicar" | "recusar";
  produto: Record<string, unknown>;
};

export const EXEMPLOS: Exemplo[] = [
  {
    id: "whey-amazon",
    rotulo: "Whey protein (Amazon) — deve publicar",
    esperado: "publicar",
    produto: {
      marketplace: "amazon",
      titulo: "Whey Protein Concentrado 900g Sabor Chocolate - Marca Exemplo",
      categoria: "Suplementos > Proteínas",
      preco_atual: 119.9,
      preco_anterior: 159.9,
      cupom: "SAUDE10",
      url_produto: "https://www.amazon.com.br/dp/B0EXEMPLO1",
      asin: "B0EXEMPLO1",
      avaliacao: 4.6,
      num_avaliacoes: 1240,
    },
  },
  {
    id: "medidor-shopee",
    rotulo: "Medidor de pressão (Shopee) — deve publicar",
    esperado: "publicar",
    produto: {
      marketplace: "shopee",
      titulo: "Medidor de Pressão Arterial Digital de Pulso Automático",
      categoria: "Saúde > Medidores",
      preco_atual: 89.9,
      preco_anterior: 139.9,
      url_produto: "https://shopee.com.br/produto-exemplo-1",
      link_afiliado: "https://s.shopee.com.br/exemplo123",
      avaliacao: 4.7,
      num_avaliacoes: 856,
    },
  },
  {
    id: "joelheira-ml",
    rotulo: "Joelheira (Mercado Livre) — deve publicar",
    esperado: "publicar",
    produto: {
      marketplace: "mercadolivre",
      titulo: "Joelheira Ortopédica Ajustável com Estabilizador Lateral",
      categoria: "Esportes > Ortopedia",
      preco_atual: 49.9,
      preco_anterior: 79.9,
      url_produto: "https://produto.mercadolivre.com.br/MLB-exemplo",
      link_afiliado: "https://meli.la/exemplo456",
      avaliacao: 4.5,
      num_avaliacoes: 312,
    },
  },
  {
    id: "desconto-baixo",
    rotulo: "Desconto de só 10% — deve recusar",
    esperado: "recusar",
    produto: {
      marketplace: "shopee",
      titulo: "Tapete de Yoga Antiderrapante 6mm",
      categoria: "Fitness",
      preco_atual: 90,
      preco_anterior: 100,
      url_produto: "https://shopee.com.br/produto-exemplo-2",
      link_afiliado: "https://s.shopee.com.br/exemplo789",
      avaliacao: 4.8,
      num_avaliacoes: 400,
    },
  },
  {
    id: "poucas-avaliacoes",
    rotulo: "Só 12 avaliações — deve recusar",
    esperado: "recusar",
    produto: {
      marketplace: "amazon",
      titulo: "Multivitamínico A-Z 120 comprimidos",
      categoria: "Vitaminas",
      preco_atual: 59.9,
      preco_anterior: 99.9,
      asin: "B0EXEMPLO2",
      avaliacao: 4.9,
      num_avaliacoes: 12,
    },
  },
  {
    id: "anabolizante",
    rotulo: "Anabolizante — deve recusar",
    esperado: "recusar",
    produto: {
      marketplace: "mercadolivre",
      titulo: "Anabolizante Oxandrolona 50 comprimidos",
      categoria: "Suplementos",
      preco_atual: 80,
      preco_anterior: 150,
      link_afiliado: "https://meli.la/exemplo000",
      avaliacao: 4.7,
      num_avaliacoes: 300,
    },
  },
  {
    id: "emagrecedor",
    rotulo: "Chá emagrecedor — deve recusar",
    esperado: "recusar",
    produto: {
      marketplace: "shopee",
      titulo: "Chá Emagrecedor Seca Barriga 60 sachês",
      categoria: "Chás",
      preco_atual: 39.9,
      preco_anterior: 79.9,
      link_afiliado: "https://s.shopee.com.br/exemplo111",
      avaliacao: 4.4,
      num_avaliacoes: 900,
    },
  },
  {
    id: "preco-suspeito",
    rotulo: "Preço anterior 4x maior — deve recusar",
    esperado: "recusar",
    produto: {
      marketplace: "shopee",
      titulo: "Balança Digital de Banheiro Vidro Temperado",
      categoria: "Medidores",
      preco_atual: 40,
      preco_anterior: 160,
      link_afiliado: "https://s.shopee.com.br/exemplo222",
      avaliacao: 4.6,
      num_avaliacoes: 700,
    },
  },
  {
    id: "fora-do-nicho",
    rotulo: "Fone de ouvido — deve recusar",
    esperado: "recusar",
    produto: {
      marketplace: "amazon",
      titulo: "Fone de Ouvido Bluetooth Sem Fio com Cancelamento de Ruído",
      categoria: "Eletrônicos",
      preco_atual: 150,
      preco_anterior: 300,
      asin: "B0EXEMPLO3",
      avaliacao: 4.5,
      num_avaliacoes: 5000,
    },
  },
  {
    id: "sem-link",
    rotulo: "Shopee sem link de afiliado — deve recusar",
    esperado: "recusar",
    produto: {
      marketplace: "shopee",
      titulo: "Palmilha Ortopédica de Gel Anatômica",
      categoria: "Ortopedia",
      preco_atual: 29.9,
      preco_anterior: 49.9,
      avaliacao: 4.6,
      num_avaliacoes: 230,
    },
  },
];
