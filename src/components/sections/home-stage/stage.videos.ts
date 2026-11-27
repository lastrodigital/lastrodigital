/**
 * Vídeos do palco da Home (Hero → Sobre).
 *
 * Estados do polvo:
 *   IDLE_RIGHT — flutuando à direita, em loop (Hero);
 *   SYNC_RIGHT — o loop acelera suavemente até a pose de conexão com o nado;
 *   SWIM_LEFT  — nadando da direita para a esquerda, sincronizado com o scroll;
 *   IDLE_LEFT  — flutuando à esquerda, em loop (seção Sobre).
 *
 * Para adicionar o loop da esquerda quando o vídeo existir, basta preencher `idleLeft`
 * (mesmo formato de `idleRight`). Enquanto for `null`, o último quadro do nado fica congelado.
 *
 * Todos os vídeos têm fundo preto e o mesmo enquadramento (3840 × 2160, polvo em Screen).
 * Originais fora do Git; versões web geradas sem áudio, com ponto de preto linear.
 */

export type StageState = "IDLE_RIGHT" | "SYNC_RIGHT" | "SWIM_LEFT" | "IDLE_LEFT";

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
  idleRight: StageClip & {
    /**
     * Fase de conexão: instante do loop cuja pose equivale ao 1º quadro do nado
     * (índice 84 do loop ÷ 24 fps). Na ida, o loop é levado até aqui (SYNC_RIGHT);
     * na volta, é reposicionado aqui para a troca ficar imperceptível.
     */
    connectionTime: number;
  };
  swimLeft: StageClip;
  idleLeft: StageClip | null;
} = {
  // origem: back_polvo_04.mp4 (loop de 99 quadros)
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
  // futuro: loop do polvo flutuando à esquerda
  idleLeft: null,
};
