/**
 * Vídeos do palco da Home (Hero → Sobre → portfólio).
 *
 * Estados do polvo:
 *   IDLE_RIGHT — flutuando à direita, em loop (Hero);
 *   SYNC_RIGHT — o loop acelera suavemente até a pose de conexão com o nado;
 *   SWIM_LEFT  — nadando da direita para a esquerda, sincronizado com o scroll;
 *   IDLE_LEFT  — flutuando à esquerda, em loop (seção Sobre);
 *   SYNC_LEFT  — o loop da esquerda acelera até a pose de conexão com a saída;
 *   INK_EXIT   — nada ao centro, solta a tinta e sai por baixo, sincronizado com o scroll;
 *   PORTFOLIO  — tela preta; vídeos pausados, o portfólio rola normalmente.
 *
 * Todos os vídeos têm fundo preto e o mesmo enquadramento (3840 × 2160, polvo em Screen).
 * Originais fora do Git; versões web geradas sem áudio, com ponto de preto linear
 * (lutrgb: (v − 6/255) × 255/249 — o `colorlevels` do ffmpeg 9 zera a imagem).
 */

export type StageState =
  | "IDLE_RIGHT"
  | "SYNC_RIGHT"
  | "SWIM_LEFT"
  | "IDLE_LEFT"
  | "SYNC_LEFT"
  | "INK_EXIT"
  | "PORTFOLIO";

export interface VideoSource {
  src: string;
  type: string;
  /** media query; a primeira fonte que casar e puder ser tocada é usada */
  media?: string;
}

export interface StageClip {
  sources: VideoSource[];
  /** quadro estático equivalente (LCP / prefers-reduced-motion) */
  poster: string;
}

export interface StageLoopClip extends StageClip {
  /**
   * Fase de conexão (s): instante do loop cuja pose equivale ao 1º quadro do clipe
   * controlado por scroll que vem depois. Na ida, o loop é levado até aqui (SYNC_*);
   * na volta, é reposicionado aqui para a troca ficar imperceptível.
   */
  connectionTime: number;
}

/** Telas que pedem mais de ~2400px físicos recebem 2160p */
export const HIGH_RES_MEDIA = "(min-width: 2400px), (min-width: 1200px) and (min-resolution: 2dppx)";

const variants = (base: string): VideoSource[] => [
  { media: HIGH_RES_MEDIA, src: `${base}-2160.hevc.mp4`, type: 'video/mp4; codecs="hvc1"' },
  { media: HIGH_RES_MEDIA, src: `${base}-2160.vp9.webm`, type: 'video/webm; codecs="vp9"' },
  { src: `${base}-1080.hevc.mp4`, type: 'video/mp4; codecs="hvc1"' },
  { src: `${base}-1080.vp9.webm`, type: 'video/webm; codecs="vp9"' },
  { src: `${base}-1080.h264.mp4`, type: "video/mp4" },
];

export const stageClips: {
  idleRight: StageLoopClip;
  swimLeft: StageClip;
  idleLeft: StageLoopClip;
  inkExit: StageClip;
} = {
  // origem: back_polvo_04.mp4 (loop de 99 quadros). Conexão: quadro 84 do loop.
  idleRight: {
    sources: variants("/assets/videos/hero/hero-polvo"),
    poster: "/assets/images/hero-poster.jpg",
    connectionTime: 84 / 24,
  },
  // origem: polvo_movimento_01.mp4 a partir do quadro 14 (os 14 primeiros são parados);
  // GOP de 6 quadros para seek rápido no scrub
  swimLeft: {
    sources: variants("/assets/videos/stage/swim-left"),
    poster: "/assets/images/stage-swim-last.jpg",
  },
  // origem: back_polvo_05.mp4, quadros 3–110 (108 quadros, 4,5 s).
  // Análise por diferença de quadros: o quadro 111 repete o 3 (loop sem emenda) e o
  // último quadro do nado equivale ao quadro 2 → o loop começa logo depois dele.
  // O 1º quadro da saída (back_polvo_06) fica entre os quadros 3 e 4 → fase 0,5.
  idleLeft: {
    sources: variants("/assets/videos/stage/idle-left"),
    poster: "/assets/images/stage-swim-last.jpg",
    connectionTime: 0.5 / 24,
  },
  // origem: back_polvo_06.mp4, quadros 0–106 (a partir do 105 é preto absoluto).
  // Tinta: surge no quadro ~52, logo abaixo da cabeça (≈ 58% × 37% do quadro);
  // cobre o quadro inteiro no ~92. GOP de 6 quadros (scrub).
  inkExit: {
    sources: variants("/assets/videos/stage/ink-exit"),
    poster: "/assets/images/stage-swim-last.jpg",
  },
};
