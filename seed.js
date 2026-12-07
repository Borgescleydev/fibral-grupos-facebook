/*! MF Fibral · Divulgação em Grupos — desenvolvido por 61labs.com.br */
// Modelos prontos da MF Metalúrgica Fibral. Carregado por background.js (instalação) e panel.js (restaurar modelos).
// Os textos usam só o que o site afirma; medidas e cargas ainda "a confirmar" pela fábrica ficam de fora.
// Variáveis: {telefone} {whatsapp} {link} {site} {orcamento} {cidade} {empresa} {grupo}. Variação: {opção a|opção b}.
const SEED = {
  versao: 1,
  // páginas do site para o campo "Link do modelo"
  paginas: [
    ["/", "Página inicial"],
    ["/produtos", "Produtos"],
    ["/produtos/andaime-tubular", "Produto · Andaime tubular"],
    ["/produtos/sapata-regulavel", "Produto · Sapata regulável"],
    ["/produtos/plataforma", "Produto · Plataforma"],
    ["/produtos/travas-e-diagonais", "Produto · Travas e diagonais"],
    ["/produtos/rodizios", "Produto · Rodízios"],
    ["/aplicacoes/construtoras", "Aplicação · Construtoras"],
    ["/aplicacoes/engenharia-e-reformas", "Aplicação · Engenharia e reformas"],
    ["/aplicacoes/pintura", "Aplicação · Pintura"],
    ["/aplicacoes/comunicacao-visual-e-fachadas", "Aplicação · Fachadas"],
    ["/aplicacoes/calhas-e-telhados", "Aplicação · Calhas e telhados"],
    ["/aplicacoes/manutencao-predial", "Aplicação · Manutenção predial"],
    ["/orcamento", "Pedir orçamento"],
    ["/empresa", "A fábrica"],
    ["/blog/comprar-ou-alugar-andaime", "Blog · Comprar ou alugar"],
    ["/blog/kit-completo-de-andaime", "Blog · Kit completo"],
    ["/blog/montagem-segura-de-andaime", "Blog · Montagem segura"],
  ],
  // artes 1080x1080 em midia/ (geradas por marca/divulgacao/gerar.py)
  artes: [
    ["midia/01-direto-da-fabrica.jpg", "Direto da fábrica"],
    ["midia/02-comprar-ou-alugar.jpg", "Comprar ou alugar"],
    ["midia/03-pintor.jpg", "Pintor"],
    ["midia/04-construtoras.jpg", "Construtoras"],
    ["midia/05-fachadas.jpg", "Fachadas"],
    ["midia/06-calhas-e-telhados.jpg", "Calhas e telhados"],
    ["midia/07-manutencao-predial.jpg", "Manutenção predial"],
    ["midia/08-kit-completo.jpg", "Kit completo"],
    ["midia/09-sapata-regulavel.jpg", "Sapata regulável"],
    ["midia/10-rodizios.jpg", "Rodízios"],
    ["midia/11-plataforma.jpg", "Plataforma"],
    ["midia/12-fabricacao-propria.jpg", "Fabricação própria"],
  ],
  templates: [
    { id: "mf-01", kind: "post", ready: true, name: "Andaime direto da fábrica", publico: "Geral", link: "/produtos", image: "midia/01-direto-da-fabrica.jpg",
      text: `{Bom dia, pessoal|Olá, pessoal|Pessoal}: andaime tubular direto da fábrica, aqui em {cidade}.

A {empresa} fabrica, solda e pinta o andaime na própria oficina e vende por unidade. Você compra os painéis que a altura da obra pede e aumenta depois: a peça de hoje encaixa na de amanhã.

{Orçamento|Peça o seu orçamento|Fale com a fábrica} pelo WhatsApp {telefone}
{whatsapp}

Produtos: {link}` },
    { id: "mf-02", kind: "post", ready: true, name: "Pare de alugar andaime", publico: "Geral", link: "/blog/comprar-ou-alugar-andaime", image: "midia/02-comprar-ou-alugar.jpg",
      text: `{Quem aluga andaime toda semana paga essa conta o ano inteiro|Aluguel de andaime parece barato porque vem picado: uma semana aqui, um mês ali}. E no fim não tem nada no pátio.

Some o que você gastou com locação nos últimos doze meses, com frete de ida e volta, e compare com um kit próprio na altura que você mais usa.

Na {empresa} você compra por unidade, direto da fábrica em {cidade}: começa com o que precisa e aumenta depois.

A conta completa: {link}
WhatsApp {telefone}
{whatsapp}` },
    { id: "mf-03", kind: "post", ready: true, name: "Pintor: o andaime que é seu", publico: "Pintura", link: "/aplicacoes/pintura", image: "midia/03-pintor.jpg",
      text: `{Pintor que pinta toda semana paga aluguel toda semana|Aluguel de andaime come a margem do serviço de pintura}.

Comprando por unidade você começa com poucos painéis e aumenta conforme os serviços crescem. Com rodízio, a torre anda ao longo da parede sem desmontar.

Andaime de fábrica, em {cidade}. {Orçamento|Fale com a gente} pelo WhatsApp {telefone}
{whatsapp}

Saiba mais: {link}` },
    { id: "mf-04", kind: "post", ready: true, name: "Construtoras: andaime em quantidade", publico: "Construtoras", link: "/aplicacoes/construtoras", image: "midia/04-construtoras.jpg",
      text: `{Para construtoras|Construtora que compra com processo}: andaime tubular em quantidade, de quem fabrica.

A {empresa} é fábrica em {cidade}, com atendimento direto com quem produz. A cotação sai rápida e o lote sai igual, sem peça de lote diferente que não encaixa.

Andaime próprio acaba com a locação que corre mês a mês e fica disponível para a próxima obra.

Cotação pelo WhatsApp {telefone}
{whatsapp}
{link}` },
    { id: "mf-05", kind: "post", ready: true, name: "Fachada, letreiro e ACM", publico: "Comunicação visual", link: "/aplicacoes/comunicacao-visual-e-fachadas", image: "midia/05-fachadas.jpg",
      text: `{Quem instala fachada, letreiro e ACM sobe quase todo dia|Instalação marcada e andaime indisponível na locadora: quem trabalha com fachada conhece}.

Ter o próprio andaime sai mais em conta do que alugar a cada instalação e deixa a equipe livre para encaixar serviço de última hora.

Andaime direto da fábrica, em {cidade}. WhatsApp {telefone}
{whatsapp}

{link}` },
    { id: "mf-06", kind: "post", ready: true, name: "Calheiro e telhadista", publico: "Calhas e telhados", link: "/aplicacoes/calhas-e-telhados", image: "midia/06-calhas-e-telhados.jpg",
      text: `{Calha e rufo se instalam na borda do telhado, onde escada não dá segurança|Calheiro e telhadista: chega de trabalhar na borda em cima de escada}.

Uma torre baixa de andaime com sapata regulável resolve o acesso em terreno irregular e dá base firme na beira do telhado.

Fabricado em {cidade}, vendido por unidade. WhatsApp {telefone}
{whatsapp}

{link}` },
    { id: "mf-07", kind: "post", ready: true, name: "Manutenção predial", publico: "Condomínios", link: "/aplicacoes/manutencao-predial", image: "midia/07-manutencao-predial.jpg",
      text: `{Pastilha, infiltração, pintura, iluminação|Síndicos e equipes de manutenção}: em prédio e condomínio sempre tem serviço em altura.

Equipamento próprio, guardado no local, evita a locação a cada chamado e mantém o mesmo padrão entre as equipes.

Andaime tubular direto da fábrica, em {cidade}. WhatsApp {telefone}
{whatsapp}

{link}` },
    { id: "mf-08", kind: "post", ready: true, name: "Kit completo de andaime", publico: "Geral", link: "/blog/kit-completo-de-andaime", image: "midia/08-kit-completo.jpg",
      text: `Muita gente compra só os painéis e descobre na obra que falta peça. Andaime seguro é um conjunto:

- Painéis: a estrutura. Empilhados, definem a altura.
- Sapatas reguláveis: nivelam o pé da torre.
- Diagonais e travas: o X que impede a torre de balançar.
- Plataformas: o piso onde se trabalha.
- Rodízios: quando a torre precisa andar ao longo da parede.

{Diga a altura e o comprimento da parede e a fábrica monta a lista de peças com você|Conte a altura da obra e a gente calcula o kit} pelo WhatsApp {telefone}
{whatsapp}

{link}` },
    { id: "mf-09", kind: "post", ready: true, name: "Sapata regulável", publico: "Produto", link: "/produtos/sapata-regulavel", image: "midia/09-sapata-regulavel.jpg",
      text: `Obra nenhuma tem chão reto. A sapata regulável resolve isso.

Ela vai no pé do andaime e corrige a diferença de nível do terreno pela rosca. É a peça que deixa a torre no prumo antes de qualquer pessoa subir.

Fabricada junto com o nosso andaime, encaixa direto no tubo do painel. {Vendida por unidade|Venda por unidade}.

WhatsApp {telefone}
{whatsapp}
{link}` },
    { id: "mf-10", kind: "post", ready: true, name: "Rodízios com freio", publico: "Produto", link: "/produtos/rodizios", image: "midia/10-rodizios.jpg",
      text: `Termina um trecho, empurra e segue.

O rodízio troca a sapata quando o serviço anda ao longo da parede: pintura, forro, fachada. Trava no freio para trabalhar e solta para mover.

{Revendemos|A gente revende} os rodízios já compatíveis com o nosso andaime, para você levar o kit completo num lugar só.

WhatsApp {telefone}
{whatsapp}
{link}` },
    { id: "mf-11", kind: "post", ready: true, name: "Plataforma metálica", publico: "Produto", link: "/produtos/plataforma", image: "midia/11-plataforma.jpg",
      text: `A plataforma é o piso de trabalho do andaime: apoia nos travessões do painel e dá base firme para o profissional e o material.

Fabricamos no tamanho do nosso painel, então o encaixe é certo. {Vendida por unidade|Venda por unidade}, direto da fábrica em {cidade}.

WhatsApp {telefone}
{whatsapp}
{link}` },
    { id: "mf-12", kind: "post", ready: true, name: "Fabricação própria", publico: "Institucional", link: "/empresa", image: "midia/12-fabricacao-propria.jpg",
      text: `{Soldado e pintado na nossa oficina|Do tubo ao andaime pronto, tudo feito aqui}, em {cidade}.

Na {empresa} você fala com quem fabrica a peça. Como é tudo nosso, o painel que você comprar hoje encaixa no que comprar daqui a um ano.

Retirada na fábrica ou entrega na obra. {Orçamento|Fale com a fábrica} pelo WhatsApp {telefone}
{whatsapp}

Conheça a fábrica: {link}` },

    { id: "mf-c1", kind: "comment", ready: true, name: "Elogio simples", text: `{Serviço caprichado|Trabalho bem feito|Ficou muito bom}! {Parabéns|Parabéns pelo serviço}.` },
    { id: "mf-c2", kind: "comment", ready: true, name: "Oferta de andaime", text: `{Bom trabalho|Boa}! {Se precisar de andaime para os próximos serviços|Precisando de andaime}, a gente fabrica em {cidade}. WhatsApp {telefone}` },
    { id: "mf-c3", kind: "comment", ready: true, name: "Resposta a quem procura andaime", text: `{Temos andaime tubular direto da fábrica|Fabricamos andaime tubular}, em {cidade}, vendido por unidade. Chama no WhatsApp {telefone} que a gente calcula o kit pela altura da obra.` },
    { id: "mf-c4", kind: "comment", ready: true, name: "Dica de segurança", text: `{Dica para quem vai subir|Vale lembrar}: base nivelada com sapata regulável e diagonais em todos os níveis antes de subir. {Bom serviço|Bom trabalho}!` },
  ],
};

if (typeof module !== "undefined") module.exports = SEED;
