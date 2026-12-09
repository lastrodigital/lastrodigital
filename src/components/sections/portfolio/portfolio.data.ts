/**
 * Dados do portfólio — PROVISÓRIOS (locais).
 *
 * Mesma forma que os projetos terão quando vierem do CMS (`services/`, Supabase): os
 * componentes não mudam, só a origem dos dados. Até lá: thumbnails, enquadramentos, nomes e
 * posições do Figma (392:11 — Cases); categorias genéricas; link só nos cases com página.
 */

/**
 * Formato do card no grid (colunas × linhas de "card horizontal").
 * Para criar um formato novo, basta acrescentá-lo aqui e em `cardFormats`.
 */
export type PortfolioCardFormat = "horizontal" | "vertical";

export const cardFormats: Record<PortfolioCardFormat, { cols: number; rows: number }> = {
  /** Figma 368:9 — 366 × 238.724 */
  horizontal: { cols: 1, rows: 1 },
  /** Figma 392:62 — 366 × 507.992 = dois horizontais + o espaço entre eles */
  vertical: { cols: 1, rows: 2 },
};

/**
 * Enquadramento da thumbnail dentro do card (equivalente a object-fit: cover + zoom):
 *   x, y — ponto da imagem (0–1) que fica no centro do card;
 *   zoom — ampliação sobre o "cover" (1 = cover puro).
 * O mesmo cálculo é usado no CSS (fallback/sem WebGL) e no shader do Water Ripple, para que
 * a imagem distorcida coincida exatamente com a estática.
 */
export interface ThumbnailCrop {
  x: number;
  y: number;
  zoom: number;
}

export interface PortfolioThumbnail {
  src: string;
  width: number;
  height: number;
  /** texto alternativo */
  alt: string;
  crop: ThumbnailCrop;
}

/**
 * Posição no grid de 3 colunas (desktop), em colunas/linhas de "card horizontal" a partir de 1.
 * Explícita porque o layout do Figma não segue a ordem do posicionamento automático. No tablet e no mobile (PROVISÓRIOS) o grid volta ao automático.
 */
export interface PortfolioGridPlacement {
  col: number;
  row: number;
}

export interface PortfolioProject {
  id: string;
  /** nome do case (tooltip e rótulo acessível) — nome do frame no Figma */
  title: string;
  category: string;
  slug: string;
  /** ordem de exibição (crescente) = ordem de leitura/teclado */
  order: number;
  format: PortfolioCardFormat;
  placement: PortfolioGridPlacement;
  thumbnail: PortfolioThumbnail;
  /**
   * URL da página interna do case. `null` enquanto a página não existir: o card não vira
   * link (nada de navegação para páginas inexistentes).
   */
  href: string | null;
}

/*
 * Thumbnails do Figma (392:11). Enquadramento = centro do card na foto + zoom sobre o cover,
 * calculados a partir da posição/tamanho de cada foto dentro da máscara do card.
 */
type Thumb = Omit<PortfolioThumbnail, "crop">;

const calzone: Thumb = {
  src: "/assets/images/portfolio-calzone.jpg",
  width: 1200,
  height: 896,
  alt: "Mulher sorrindo enquanto come um calzone com queijo derretido",
};
const bike: Thumb = {
  src: "/assets/images/portfolio-bike.jpg",
  width: 2400,
  height: 1792,
  alt: "Pai e filho andando de bicicleta em um parque",
};
const lion: Thumb = {
  src: "/assets/images/portfolio-lion.jpg",
  width: 2400,
  height: 1286,
  alt: "Ilustração de um leão sorridente em uma floresta encantada",
};
const kroma: Thumb = {
  src: "/assets/images/portfolio-kroma-cofre.jpg",
  width: 2326,
  height: 2254,
  alt: "Porta de cofre de aço com fechaduras e volante",
};
const woman: Thumb = {
  src: "/assets/images/portfolio-woman.jpg",
  width: 1950,
  height: 2400,
  alt: "Retrato de mulher sorrindo, olhando para o lado",
};
const man: Thumb = {
  src: "/assets/images/portfolio-man.jpg",
  width: 2400,
  height: 1626,
  alt: "Retrato de homem de terno escuro",
};
const aviva: Thumb = {
  src: "/assets/images/portfolio-aviva.jpg",
  width: 2400,
  height: 1612,
  alt: "Mulher de blusa listrada rindo com a mão na cabeça, em fundo lilás",
};
const studioFlex: Thumb = {
  src: "/assets/images/portfolio-studio-flex.jpg",
  width: 2400,
  height: 1601,
  alt: "Homem pedalando uma bicicleta ergométrica em fundo escuro",
};
const marcello: Thumb = {
  src: "/assets/images/portfolio-marcello-campos.jpg",
  width: 490,
  height: 699,
  alt: "Mão com anéis de esmeralda apoiada no ombro",
};
const vbAgro: Thumb = {
  src: "/assets/images/portfolio-vb-agro.jpg",
  width: 2400,
  height: 1673,
  alt: "Mulher sorrindo agachada numa plantação, com um agricultor ao fundo",
};
const montana: Thumb = {
  src: "/assets/images/portfolio-montana-urbanismo.jpg",
  width: 1256,
  height: 837,
  alt: "Mãe sorrindo com a filha nas costas, num jardim",
};
const nexi: Thumb = {
  src: "/assets/images/portfolio-nexi.jpg",
  width: 2400,
  height: 1490,
  alt: "Mulher em uma loja diante de uma tela que mostra uma bolsa vermelha",
};

/** 368:11 — 539.461 × 287.138 em (−71.362, −3.37) num card 366 × 238.724 */
const calzoneCrop: ThumbnailCrop = { x: 0.4715, y: 0.4483, zoom: 1.4739 };
/** 404:106 — 779.117 × 527.951 em (−288.545, −11.486) num card 366 × 507.992 */
const manCrop: ThumbnailCrop = { x: 0.6052, y: 0.5029, zoom: 1.0393 };

interface CaseEntry {
  title: string;
  slug: string;
  format: PortfolioCardFormat;
  placement: PortfolioGridPlacement;
  thumb: Thumb;
  crop: ThumbnailCrop;
  /** página do case, quando já existe (case.data.ts) */
  href?: string;
}

/*
 * Ordem = ordem de leitura (de cima para baixo, da esquerda para a direita). Desktop (Figma):
 *   coluna 1: H · V · H · V
 *   coluna 2: V · H · V · H
 *   coluna 3: H · V · H · V
 * Amitiè Clinic (392:77) e Aviva Odontologia (392:80) têm 521.854 de altura no Figma; aqui
 * seguem o módulo vertical (507.992), como os demais.
 */
const cases: CaseEntry[] = [
  {
    // 368:9 — case-001 (416:26)
    title: "Còccolo & Piu",
    slug: "coccolo-e-piu",
    format: "horizontal",
    placement: { col: 1, row: 1 },
    thumb: calzone,
    crop: calzoneCrop,
    href: "/cases/coccolo-e-piu",
  },
  {
    // 392:62 — case-002 (504:11)
    title: "IPO Brasil",
    slug: "ipo-brasil",
    format: "vertical",
    placement: { col: 2, row: 1 },
    thumb: bike,
    crop: { x: 0.5504, y: 0.5052, zoom: 1.0362 },
    href: "/cases/ipo-brasil",
  },
  {
    // 392:74 — case-004 (533:9)
    title: "Safari",
    slug: "safari",
    format: "horizontal",
    placement: { col: 3, row: 1 },
    thumb: lion,
    crop: { x: 0.5017, y: 0.5012, zoom: 1.3616 },
    href: "/cases/safari",
  },
  {
    // 432:8 — 391.547 × 558.553 em (−17.373, −34.609) num card 366 × 507.992
    title: "Marcello Campos",
    slug: "marcello-campos",
    format: "vertical",
    placement: { col: 1, row: 2 },
    thumb: marcello,
    crop: { x: 0.5117, y: 0.5167, zoom: 1.0698 },
  },
  {
    // 392:77 — case-003 (526:8)
    title: "Amitiè Clinic",
    slug: "amitie-clinic",
    format: "vertical",
    placement: { col: 3, row: 2 },
    thumb: woman,
    crop: { x: 0.5, y: 0.5013, zoom: 1.0232 },
    href: "/cases/amitie-clinic",
  },
  {
    // 423:336
    title: "Kroma",
    slug: "kroma",
    format: "horizontal",
    placement: { col: 2, row: 3 },
    thumb: kroma,
    crop: { x: 0.5022, y: 0.5051, zoom: 1.0344 },
  },
  {
    // 392:86
    title: "Studio Flex",
    slug: "studio-flex",
    format: "horizontal",
    placement: { col: 1, row: 4 },
    thumb: studioFlex,
    crop: { x: 0.4783, y: 0.4911, zoom: 1.1185 },
  },
  {
    // 392:92
    title: "Rossi Advogados",
    slug: "rossi-advogados",
    format: "vertical",
    placement: { col: 2, row: 4 },
    thumb: man,
    crop: manCrop,
  },
  {
    // 392:89
    title: "Nexi",
    slug: "nexi",
    format: "horizontal",
    placement: { col: 3, row: 4 },
    thumb: nexi,
    crop: { x: 0.4173, y: 0.3728, zoom: 1.4446 },
  },
  {
    // 392:80
    title: "Aviva Odontologia",
    slug: "aviva-odontologia",
    format: "vertical",
    placement: { col: 1, row: 5 },
    thumb: aviva,
    crop: { x: 0.5054, y: 0.5026, zoom: 1.0333 },
  },
  {
    // 423:333 — 532:71: 786.56 × 524.165 em (−287.015, −12.172) num card 366 × 507.992
    title: "Montana Urbanismo",
    slug: "montana-urbanismo",
    format: "vertical",
    placement: { col: 3, row: 5 },
    thumb: montana,
    crop: { x: 0.5976, y: 0.5078, zoom: 1.0318 },
  },
  {
    // 423:327 — 532:74: 388.736 × 270.957 em (−19.697, −12.723) num card 366 × 238.724
    title: "VB Agro",
    slug: "vb-agro",
    format: "horizontal",
    placement: { col: 2, row: 6 },
    thumb: vbAgro,
    crop: { x: 0.5214, y: 0.4875, zoom: 1.0621 },
  },
];

export const portfolioProjects: PortfolioProject[] = cases.map(
  ({ title, slug, format, placement, thumb, crop, href }, index) => ({
    id: `case-${String(index + 1).padStart(2, "0")}`,
    title,
    // PROVISÓRIO — categorias ainda não definidas no Figma
    category: "Categoria",
    slug,
    order: index + 1,
    format,
    placement,
    thumbnail: { ...thumb, crop },
    href: href ?? null,
  }),
);

/**
 * Enquadramento da thumbnail num quadro vertical (366 × 507.992) — usado fora do grid, na
 * lista "+ cases" da página de case. Cases verticais usam o próprio enquadramento (igual ao
 * Figma, 445:88); os horizontais mantêm o ponto central sem o zoom do card horizontal
 * (aprovado pelo designer).
 */
export function verticalCrop(project: PortfolioProject): ThumbnailCrop {
  const { crop } = project.thumbnail;
  return project.format === "vertical" ? crop : { x: crop.x, y: crop.y, zoom: 1 };
}
