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
  maxSyncTime: 1.2,
  /** velocidade máxima do loop durante a sincronização (playbackRate) */
  maxPlaybackRate: 2,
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

  /* ---------- gatilhos das transições ---------- */

  /** o nado começa no primeiro movimento de scroll: px rolados a partir do topo */
  swimStartPx: 12,
  /** ...e reverte quando o scroll volta (quase) ao topo */
  swimReturnPx: 2,
  /** fração do vídeo do nado em que a headline da Hero sai (0 = junto com o início do nado) */
  heroExitAt: 0,
  /** a tinta começa quando o topo do parágrafo do Sobre (último elemento) sobe até esta fração da viewport */
  inkTriggerTop: 0.15,
  /** histerese: o conteúdo precisa descer esta fração a mais para a tinta reverter */
  inkReturnGap: 0.08,
  /**
   * o título do Sobre entra quando o seu topo sobe até esta fração da viewport. Perto da
   * borda de baixo, para a entrada (~1 s) terminar antes de o título chegar ao meio da tela
   * mesmo com scroll rápido.
   */
  aboutTitleEnterAt: 0.85,
  /** histerese da volta: o título precisa descer esta fração a mais para sair de novo */
  aboutTitleReturnGap: 0.05,
  /** tópicos 01–03 e parágrafo: a sequência automática começa este tempo depois do título (ms) */
  aboutSequenceStart: 2000,
  /** intervalo entre um tópico e o seguinte na sequência automática (ms) */
  aboutSequenceStep: 300,
  /**
   * ...ou cada um entra quando o seu topo sobe até esta fração da viewport (o que vier
   * primeiro) — no scroll rápido, nenhum chega ao meio da tela (nem à tinta) ainda escondido
   */
  aboutStepEnterAt: 0.8,

  /* ---------- SWIM_LEFT / INK_EXIT: reprodução autônoma ---------- */

  /** velocidade do nado direita → esquerda (playbackRate; o clipe original tem ~6,5 s) */
  swimPlaybackRate: 2.5,
  /** velocidade da saída com tinta (playbackRate; o clipe tem ~4,4 s) */
  exitPlaybackRate: 2,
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
