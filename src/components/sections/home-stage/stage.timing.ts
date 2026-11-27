/**
 * Parâmetros de tempo do palco da Home — ajuste aqui para testar a transição.
 *
 * Conexão loop → nado: o 1º quadro do nado (após o corte dos quadros parados) equivale à
 * fase 84 do loop da Hero (3,5 s). É o ÚNICO ponto de conexão do loop: as demais fases
 * divergem 7× mais (análise de diferença por quadro). O último quadro do loop NÃO
 * corresponde ao início do nado.
 */

/** curvas de aceleração disponíveis (t de 0 a 1) */
export const easings = {
  linear: (t: number) => t,
  easeInOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  easeInOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
} as const;

export const stageTiming = {
  /* ---------- SYNC_RIGHT: alcançar a fase de conexão do loop ---------- */

  /** tempo máximo aceitável de sincronização (s). Acima disso, usa o fallback. */
  maxSyncTime: 2,
  /** velocidade máxima do loop durante a sincronização (playbackRate) */
  maxPlaybackRate: 1.75,
  /** tempo para acelerar de 1× até a velocidade necessária (s) */
  accelTime: 0.45,
  /** trecho final (s de vídeo) em que o loop desacelera de volta a 1× antes da conexão */
  decelWindow: 0.35,
  /** curva usada na aceleração e na desaceleração */
  easing: easings.easeInOutSine,
  /** tolerância em torno da fase de conexão (s); 1 quadro = 1/24 */
  connectionTolerance: 1.5 / 24,

  /* ---------- trocas de opacidade ---------- */

  /** fusão residual na conexão sincronizada (ms) — poses equivalentes, quase um corte */
  residualCrossfadeMs: 70,
  /** fusão do fallback, quando a conexão não cabe no tempo máximo (ms) */
  fallbackCrossfadeMs: 220,

  /* ---------- SWIM_LEFT: vídeo controlado pelo scroll ---------- */

  /** suavização do tempo do vídeo em direção ao scroll (s) */
  scrubTau: 0.12,
  /**
   * velocidade máxima com que o nado alcança o scroll (s de vídeo por s), usada ao
   * reconciliar o progresso acumulado durante a sincronização — evita saltos
   */
  maxCatchUpRate: 2.5,
} as const;

export type StageTiming = typeof stageTiming;
