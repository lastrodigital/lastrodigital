/**
 * Dados das páginas de case — PROVISÓRIOS (locais).
 *
 * Mesma forma que os cases terão quando vierem do CMS (`services/`, Supabase): os componentes
 * não mudam, só a origem dos dados. Até lá: conteúdo e assets do Figma (case-001, 416:26;
 * case-002, 504:11).
 *
 * Geometria em unidades do Figma (frame de 1440): o componente converte em proporções, então
 * os números aqui são exatamente os do Figma.
 */

/** Retângulo em unidades do Figma, relativo ao quadro que o contém */
export interface FigmaRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CaseBlockBase {
  id: string;
  /** largura do bloco na coluna de imagens: inteira (925) ou metade (456.379) */
  span: "full" | "half";
  /** tamanho do quadro no Figma (define a proporção) */
  frame: { width: number; height: number };
}

/** Foto recortada pelo quadro (máscara do Figma): a imagem pode ser maior que o quadro */
export interface CasePhotoBlock extends CaseBlockBase {
  kind: "photo";
  src: string;
  width: number;
  height: number;
  alt: string;
  /** posição/tamanho da foto dentro do quadro */
  image: FigmaRect;
  /** arte vetorial sobre a foto (ex.: selo da marca) */
  overlay?: { src: string; rect: FigmaRect };
  /** cor do quadro atrás da foto, quando a foto não cobre o quadro inteiro */
  color?: string;
}

/** Bloco de cor sólida com a assinatura da marca */
export interface CaseBrandBlock extends CaseBlockBase {
  kind: "brand";
  color: string;
  label: string;
  /** caixa da assinatura dentro do quadro */
  logo: FigmaRect;
  /** partes da assinatura, relativas à caixa da assinatura */
  parts: { src: string; rect: FigmaRect }[];
}

export type CaseBlock = CasePhotoBlock | CaseBrandBlock;

export interface CaseStudy {
  slug: string;
  /** título da página (metadata) */
  title: string;
  /** cliente — cada item é uma linha */
  client: string[];
  project: string;
  year: string;
  description: string;
  background: { src: string; width: number; height: number };
  blocks: CaseBlock[];
}

const dir = "/assets/images/cases/coccolo-e-piu";
const ipoDir = "/assets/images/cases/ipo-brasil";

/** selo da marca (logo Cliente 417:108 / 500:7) — 58.105 × 57.592 */
const seal = `${dir}/selo.svg`;

/** Assinatura Còccolo & Piu (logo_case 417:69 / 417:71) — 514.417 × 160.44 */
const coccoloLogo: Pick<CaseBrandBlock, "logo" | "parts" | "label"> = {
  label: "Còccolo & Piu by Ripalda & Giovanni",
  logo: { x: 205.275, y: 183.668, width: 514.417, height: 160.44 },
  parts: [
    { src: `${dir}/logo-symbol.svg`, rect: { x: 0, y: 0, width: 161.87, height: 160.44 } }, // 417:64
    { src: `${dir}/logo-wordmark.svg`, rect: { x: 197.676, y: 31.26, width: 316.741, height: 59.812 } }, // 417:32
    { src: `${dir}/logo-signature.svg`, rect: { x: 222.95, y: 104.4, width: 259.58, height: 23.96 } }, // 417:45
  ],
};

const FULL = { width: 925, height: 527.815 };
const HALF = { width: 456.379, height: 527.815 };
const HALF_SHORT = { width: 456.379, height: 376.814 };

/** Porta-copos — 422:127 / 422:145 (a mesma foto e o mesmo recorte nos dois quadros) */
const coasters: Omit<CasePhotoBlock, "id"> = {
  kind: "photo",
  span: "half",
  frame: HALF_SHORT,
  src: `${dir}/coasters.jpg`,
  width: 2400,
  height: 1693,
  alt: "Dois porta-copos verdes com o símbolo da marca apoiados sobre fundo bege",
  image: { x: -60.465, y: -4.622, width: 547.59, height: 386.372 },
};

export const caseStudies: CaseStudy[] = [
  {
    // Figma: case-001 (416:26)
    slug: "coccolo-e-piu",
    title: "Còccolo & Piu",
    client: ["Còccolo & Piu"],
    project: "Branding & Naming",
    year: "2026",
    description:
      // 416:33
      "Uma marca não é apenas aquilo que se vê, mas aquilo que se sente. Coccolo Più é um projeto de branding que traduz personalidade em expressão visual, construindo uma identidade própria e reconhecível.",
    background: { src: `${dir}/background.jpg`, width: 1459, height: 1078 },
    blocks: [
      {
        // 416:29 — foto destaque (sem o selo: retirado no Figma)
        id: "destaque",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: "/assets/images/portfolio-calzone.jpg",
        width: 1200,
        height: 896,
        alt: "Mulher sorrindo enquanto come um calzone com queijo derretido",
        image: { x: -10.545, y: -72.205, width: 943.471, height: 672.02 },
      },
      {
        // 416:110 + selo (500:7)
        id: "sacola",
        kind: "photo",
        span: "half",
        frame: HALF,
        src: `${dir}/mockup-bag.jpg`,
        width: 2400,
        height: 1792,
        alt: "Mulher sorrindo segurando um calzone embrulhado no papel da marca",
        image: { x: -374.679, y: -139.185, width: 1007.143, height: 752 },
        overlay: { src: seal, rect: { x: 24.25, y: 25.538, width: 58.105, height: 57.592 } },
      },
      {
        // 417:11 + selo (417:108)
        id: "mesa",
        kind: "photo",
        span: "half",
        frame: HALF,
        src: `${dir}/mockup-table.jpg`,
        width: 2400,
        height: 1792,
        alt: "Mulher comendo um calzone ao lado da sacola e da embalagem da marca",
        image: { x: -129.293, y: -9.07, width: 724.4, height: 540.885 },
        overlay: { src: seal, rect: { x: 30.379, y: 25.538, width: 58.105, height: 57.592 } },
      },
      {
        // 417:30
        id: "guardanapos",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: `${dir}/napkins.jpg`,
        width: 2752,
        height: 1536,
        alt: "Três guardanapos brancos com o símbolo da marca sobre uma mesa de madeira",
        image: { x: -45.416, y: -12.185, width: 1003.499, height: 560.093 },
      },
      // 417:113 — Rectangle 45 (#CE3D2A) + logo_case
      { id: "marca-vermelho", kind: "brand", span: "full", frame: FULL, color: "#ce3d2a", ...coccoloLogo },
      // 417:70 (#2F8551) + logo_case 417:71
      { id: "marca-verde", kind: "brand", span: "full", frame: FULL, color: "#2f8551", ...coccoloLogo },
      {
        // 417:115
        id: "caixa",
        kind: "photo",
        span: "half",
        frame: HALF_SHORT,
        src: `${dir}/box.jpg`,
        width: 2400,
        height: 1792,
        alt: "Embalagem de papelão da marca em estúdio",
        image: { x: -71, y: -43.186, width: 575.893, height: 430 },
      },
      // 421:123
      { id: "porta-copos", ...coasters },
      {
        // 422:136
        id: "avental",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: `${dir}/apron.jpg`,
        width: 2400,
        height: 1697,
        alt: "Avental verde com a assinatura Còccolo & Piu by Ripalda & Giovanni",
        image: { x: -14.563, y: -35.908, width: 948.206, height: 670.765 },
      },
      {
        // 422:140
        id: "paleta",
        kind: "photo",
        span: "half",
        frame: HALF_SHORT,
        src: `${dir}/palette.jpg`,
        width: 2400,
        height: 1703,
        alt: "Paleta de cores da marca em tons de bege, vermelho e verde",
        image: { x: -1.5, y: -2.562, width: 539.396, height: 382.76 },
      },
      // 422:143
      { id: "porta-copos-2", ...coasters },
      {
        // 422:149
        id: "padrao",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: `${dir}/pattern.jpg`,
        width: 1967,
        height: 799,
        alt: "Padrão de ondas em verde, vermelho e vinho sobre fundo creme",
        image: { x: -363, y: -16.185, width: 1357, height: 551.217 },
      },
      {
        // 422:155
        id: "tipografia",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: `${dir}/typography.jpg`,
        width: 2400,
        height: 1431,
        alt: "Tipografia da marca: alfabeto e números em Pesto Fresco Regular e Pesto Fresco Light",
        image: { x: -18, y: -16.678, width: 1015, height: 605.375 },
      },
    ],
  },
  {
    // Figma: case-002 (504:11). Posições relativas aos quadros (no Figma os blocos estão em
    // x 12.478; aqui seguem a margem de 8, como no case-001).
    slug: "ipo-brasil",
    title: "IPO Brasil",
    // 504:206 — o Figma tem "Instituo" (corrigido)
    client: ["IPO Brasil", "Instituto de Prótese e Órtese Brasil"],
    project: "Rebranding",
    year: "2026",
    description:
      // 504:205
      "O desafio era aproximar a marca para um contexto mais atualizado sem perder os elementos tradicionais que a antiga marca carregava.",
    // 504:12 — o mesmo fundo do case-001
    background: { src: `${dir}/background.jpg`, width: 1459, height: 1078 },
    blocks: [
      {
        // 504:16 — foto destaque (a mesma foto do card da Home)
        id: "destaque",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: "/assets/images/portfolio-bike.jpg",
        width: 2400,
        height: 1792,
        alt: "Pai e filho andando de bicicleta em um parque; o pai usa uma prótese na perna",
        image: { x: -5.481, y: -126.938, width: 962.159, height: 718.412 },
      },
      {
        // 511:8 — foto (514:74) + assinatura (514:47)
        id: "rocha",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: `${ipoDir}/rocha.jpg`,
        width: 2400,
        height: 1339,
        alt: "Homem com prótese na perna sentado numa rocha à beira-mar",
        image: { x: -246.812, y: -42.185, width: 1265.334, height: 577.092 },
        overlay: { src: `${ipoDir}/logo-rocha.svg`, rect: { x: 102.668, y: 108.652, width: 387, height: 95 } },
      },
      // 515:78 (branco) + símbolo (515:116)
      {
        id: "simbolo",
        kind: "brand",
        span: "full",
        frame: FULL,
        color: "#ffffff",
        label: "Símbolo da marca IPO",
        logo: { x: 224.646, y: 150.973, width: 476, height: 226 },
        parts: [{ src: `${ipoDir}/symbol.svg`, rect: { x: 0, y: 0, width: 476, height: 226 } }],
      },
      // 515:147 — paleta (arte vetorial do quadro inteiro)
      {
        id: "paleta",
        kind: "brand",
        span: "full",
        frame: FULL,
        color: "#28396b",
        label: "Paleta de cores da marca: azul #28396B e laranja #FF780A, com tons mais claros de cada um",
        logo: { x: 0, y: 0, width: 925, height: 528 },
        parts: [{ src: `${ipoDir}/palette.svg`, rect: { x: 0, y: 0, width: 925, height: 528 } }],
      },
      {
        // 517:150
        id: "revista",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: `${ipoDir}/revista.jpg`,
        width: 2304,
        height: 1856,
        alt: "Revista aberta com fotos de atletas com próteses ao lado da capa com o símbolo da marca",
        image: { x: -139.367, y: -155.637, width: 1079.833, height: 869.865 },
      },
      {
        // 517:151 — fundo #28396B (517:194) + foto à esquerda (517:191) + assinatura (517:196)
        id: "protese",
        kind: "photo",
        span: "full",
        frame: FULL,
        color: "#28396b",
        src: `${ipoDir}/protese.jpg`,
        width: 1070,
        height: 1741,
        alt: "Prótese de perna em fibra de carbono",
        image: { x: -19.478, y: -87.23, width: 401, height: 652.468 },
        overlay: { src: `${ipoDir}/logo-perna.svg`, rect: { x: 462.5, y: 361.686, width: 377, height: 93 } },
      },
      {
        // 516:368
        id: "fachada",
        kind: "photo",
        span: "full",
        frame: FULL,
        src: `${ipoDir}/fachada.jpg`,
        width: 2304,
        height: 1856,
        alt: "Fachada da clínica com a nova marca IPO Instituto de Prótese & Órtese",
        image: { x: -5.996, y: -176.019, width: 939.517, height: 756.833 },
      },
    ],
  },
];

export function getCaseStudy(slug: string): CaseStudy | undefined {
  return caseStudies.find((study) => study.slug === slug);
}

export const caseHref = (slug: string) => `/cases/${slug}`;

/**
 * Linha da coluna de imagens em que cada bloco está (no desktop): um bloco inteiro ocupa a linha;
 * duas metades dividem uma linha. Usado pela navegação da página (uma bolinha por linha).
 */
export function caseRows(blocks: CaseBlock[]): number[] {
  let row = -1;
  let halves = 0;
  return blocks.map((block) => {
    if (block.span === "full" || halves % 2 === 0) row += 1;
    halves = block.span === "half" ? halves + 1 : 0;
    return row;
  });
}

/**
 * `sizes` da foto: ela é maior que o quadro (recorte do Figma) → largura real dela na tela de
 * 1440 (desktop) ou proporcional à coluna inteira (tablet/mobile).
 */
export function photoSizes(block: CasePhotoBlock) {
  const desktop = Math.ceil(block.image.width / 14.4);
  const stacked = Math.ceil((block.image.width / block.frame.width) * 100);
  return `(min-width: 1024px) ${desktop}vw, ${stacked}vw`;
}

/**
 * Foto de destaque do case (primeiro bloco) — elemento compartilhado com o card do portfólio
 * na transição; pré-carregada a partir da Home.
 */
export function getCaseSharedImage(href: string) {
  const study = caseStudies.find((s) => caseHref(s.slug) === href);
  const block = study?.blocks[0];
  if (!block || block.kind !== "photo") return undefined;
  return { src: block.src, width: block.width, height: block.height, sizes: photoSizes(block) };
}
