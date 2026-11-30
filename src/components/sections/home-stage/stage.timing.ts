/**
 * Parâmetros de tempo do palco da Home — ajuste aqui para testar a transição.
 *
 * Conexão loop → nado: o 1º quadro do nado (após o corte dos quadros parados) equivale à
 * fase 84 do loop da Hero (3,5 s). É o ÚNICO ponto de conexão do loop: as demais fases
 * divergem 7× mais (análise de diferença por quadro). O último quadro do loop NÃO
 * corresponde ao início do nado.
 *
 * Conexão loop da esquerda → saída: o 1º quadro da saída fica entre as fases 0 e 1 do
 * loop da esquerda (ver stage.videos.ts). Os mesmos parâmetros de sincronização e scrub
 * valem para as duas transições.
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

  /* ---------- gatilho das transições: o conteúdo da seção sai da viewport ---------- */

  /**
   * a transição começa quando a base do conteúdo ([data-stage-content]) sobe acima desta
   * fração da viewport — 0 = saiu totalmente pelo topo; 0.12 = "quase"
   */
  contentExitRatio: 0.12,
  /** histerese: o conteúdo precisa voltar esta fração a mais para a transição reverter */
  contentReturnRatio: 0.08,

  /* ---------- SWIM_LEFT / INK_EXIT: reprodução autônoma ---------- */

  /** velocidade do nado direita → esquerda (playbackRate; o clipe original tem ~6,5 s) */
  swimPlaybackRate: 2,
  /** velocidade da saída com tinta */
  exitPlaybackRate: 1,
  /**
   * trecho (s de vídeo) em que a velocidade sobe de 1× e volta a 1× nas pontas do clipe,
   * para a emenda com os loops (a 1×) não dar "tranco"
   */
  rateRampTime: 0.6,
  /** multiplicador da etapa intermediária quando há duas pendentes (ex.: salto direto ao portfólio) */
  hurryRate: 2,
} as const;

/**
 * Tinta da saída (INK_EXIT) — em QUADROS do clipe ink-exit (24 fps), não em segundos,
 * porque o véu é amarrado ao quadro exibido do vídeo (mesmo quadro → mesmo visual).
 * Origem e expansão vêm da própria tinta do vídeo (atlas stage-ink-matte.png).
 */
export const inkTiming = {
  /** 1º quadro com tinta visível no vídeo: antes dele o fundo azul não muda */
  inkStart: 52,
  /** quadros em que o halo escuro em volta da nuvem ganha força (início → fim) */
  haloRamp: [52, 64] as const,
  /** escurecimento global do fundo até #000 (início → fim) — sempre atrás da tinta */
  darkRamp: [62, 102] as const,
  /** a partir deste quadro o véu é preto absoluto em toda a viewport */
  fullCover: 103,
  /** opacidade mínima do rastro do mouse no auge da tinta (1 = sem redução) */
  fluidFloor: 0.15,
  /** resolução do véu em relação à viewport (a tinta é macia; ~metade basta) */
  veilScale: 0.5,
  /** largura máxima do canvas do véu (px) */
  veilMaxWidth: 960,
} as const;

export type InkTiming = typeof inkTiming;

export type StageTiming = typeof stageTiming;
