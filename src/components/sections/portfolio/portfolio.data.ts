/**
 * Dados do portfólio — PROVISÓRIOS (locais).
 *
 * Mesma forma que os projetos terão quando vierem do CMS (`services/`, Supabase): os
 * componentes não mudam, só a origem dos dados. Até lá: thumbnails e enquadramentos do
 * Figma (392:11 — Cases); títulos, categorias e slugs genéricos; sem links.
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

export interface PortfolioProject {
  id: string;
  title: string;
  category: string;
  slug: string;
  /** ordem de exibição (crescente) */
  order: number;
  format: PortfolioCardFormat;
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
  src: "/assets/images/portfolio-kroma.jpg",
  width: 2400,
  height: 1633,
  alt: "Equipamento industrial com a marca Kroma",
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

/** 368:11 — 539.461 × 287.138 em (−71.362, −3.37) num card 366 × 238.724 */
const calzoneCrop: ThumbnailCrop = { x: 0.4715, y: 0.4483, zoom: 1.4739 };

/*
 * Ordem = ordem de leitura. No desktop (3 colunas) o posicionamento automático do grid
 * reproduz o Figma:
 *   coluna 1: H H H H · coluna 2: V V · coluna 3: H V H
 */
const cases: { format: PortfolioCardFormat; thumb: Thumb; crop: ThumbnailCrop }[] = [
  { format: "horizontal", thumb: calzone, crop: calzoneCrop }, // 368:9
  { format: "vertical", thumb: bike, crop: { x: 0.5504, y: 0.5052, zoom: 1.0362 } }, // 392:62
  { format: "horizontal", thumb: lion, crop: { x: 0.5017, y: 0.5012, zoom: 1.3616 } }, // 392:74
  { format: "horizontal", thumb: kroma, crop: { x: 0.4819, y: 0.4636, zoom: 1.1397 } }, // 392:71
  { format: "vertical", thumb: woman, crop: { x: 0.5, y: 0.5013, zoom: 1.0232 } }, // 392:77
  { format: "horizontal", thumb: calzone, crop: calzoneCrop }, // 392:80
  { format: "vertical", thumb: man, crop: { x: 0.6052, y: 0.5029, zoom: 1.0393 } }, // 392:92
  { format: "horizontal", thumb: calzone, crop: calzoneCrop }, // 392:86
  { format: "horizontal", thumb: calzone, crop: calzoneCrop }, // 392:89
];

export const portfolioProjects: PortfolioProject[] = cases.map(({ format, thumb, crop }, index) => {
  const n = String(index + 1).padStart(2, "0");
  return {
    id: `case-${n}`,
    title: `Projeto ${n}`,
    category: "Categoria",
    slug: `projeto-${n}`,
    order: index + 1,
    format,
    thumbnail: { ...thumb, crop },
    href: null,
  };
});
