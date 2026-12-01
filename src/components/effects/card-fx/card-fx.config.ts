import settings from "./card-fx.settings.json";

/**
 * Interações dos cards do portfólio (Sprint 04): Viewport Reveal, 3D Tilt e Water Ripple.
 *
 * Ajustes de direção de arte: card-fx.settings.json — é o JSON copiado do painel de
 * refinamento (Home em desenvolvimento com `?fx`, botão "Copiar JSON"), aplicado sobre os
 * valores-base abaixo (chaves desconhecidas ou com tipo errado são ignoradas).
 */

export interface RevealConfig {
  enabled: boolean;
  /** escala inicial (o card nasce maior e se acomoda) */
  scale: number;
  /** opacidade inicial */
  opacity: number;
  /** desfoque inicial (px) */
  blur: number;
  /** duração (ms) */
  duration: number;
  /** atraso entre cards que entram juntos (ms) */
  stagger: number;
  /** ponto de disparo: o topo do card passa desta fração da tela, a partir da base (0–0.9) */
  triggerAt: number;
  /** curva (CSS easing) — sem overshoot, com final longo e suave */
  easing: string;
  /** repete a entrada quando o visitante sai do portfólio (grid fora da tela) e volta */
  replayOnReturn: boolean;
}

export interface TiltConfig {
  enabled: boolean;
  /** perspective (px) */
  perspective: number;
  /** rotação máxima no eixo Y (graus) — segue a posição horizontal do cursor */
  maxRotateY: number;
  /** rotação máxima no eixo X (graus) — segue a posição vertical do cursor */
  maxRotateX: number;
  /** escala durante a interação */
  scale: number;
  /** tempo de resposta (ms) — suavização ao seguir o cursor */
  response: number;
  /** tempo de retorno à posição neutra (ms) */
  returnTime: number;
  /** variação determinística por card (0 = todos iguais; 0.15 = ±15%) */
  variation: number;
  /** false: o lado sob o cursor afunda; true: o lado sob o cursor se aproxima */
  invert: boolean;
}

export interface RippleConfig {
  enabled: boolean;
  /** deslocamento máximo da textura, em fração da largura do card */
  amplitude: number;
  /** ondas por largura de card */
  frequency: number;
  /** velocidade de propagação (larguras de card por segundo) */
  speed: number;
  /** duração de cada ondulação (s) */
  duration: number;
  /** dissipação: perda de amplitude por segundo */
  dissipation: number;
  /** extensão do trem de ondas atrás da frente (em comprimentos de onda) */
  train: number;
  /** intensidade das ondulações secundárias (movimento do cursor), relativa à inicial */
  secondaryIntensity: number;
  /** intervalo mínimo entre ondulações secundárias (ms) */
  emitInterval: number;
  /** deslocamento mínimo do cursor para emitir uma secundária (px) */
  emitDistance: number;
  /** rastro: intensidade de cada fonte deixada no caminho do cursor (0 = sem rastro) */
  wakeIntensity: number;
  /** rastro: distância entre as fontes ao longo do caminho (px) */
  wakeSpacing: number;
  /** rastro: duração de cada fonte (s) — quanto tempo a esteira permanece na água */
  wakeLife: number;
  /** leve variação de luz pela inclinação da água (0 = só refração) */
  shading: number;
  /** densidade máxima de pixels do canvas */
  maxPixelRatio: number;
}

export interface CardFxConfig {
  reveal: RevealConfig;
  tilt: TiltConfig;
  ripple: RippleConfig;
}

/** Valores-base do código. Os ajustes de direção de arte ficam em card-fx.settings.json. */
const baseDefaults: CardFxConfig = {
  reveal: {
    enabled: true,
    scale: 1.15,
    opacity: 0,
    blur: 14,
    duration: 1400,
    stagger: 110,
    triggerAt: 0.2,
    easing: "cubic-bezier(0.3, 0, 0.1, 1)",
    replayOnReturn: true,
  },
  tilt: {
    enabled: true,
    perspective: 1000,
    maxRotateY: 6,
    maxRotateX: 2,
    scale: 1.015,
    response: 350,
    returnTime: 600,
    variation: 0.12,
    invert: false,
  },
  ripple: {
    enabled: true,
    amplitude: 0.022,
    frequency: 12,
    speed: 0.3,
    duration: 4,
    dissipation: 0.55,
    train: 3,
    secondaryIntensity: 0.25,
    emitInterval: 400,
    emitDistance: 40,
    wakeIntensity: 0.6,
    wakeSpacing: 10,
    wakeLife: 1.8,
    shading: 0.08,
    maxPixelRatio: 2,
  },
};

function applyGroup<T extends object>(base: T, overrides: unknown): T {
  const result = { ...base };
  if (!overrides || typeof overrides !== "object") return result;
  const source = overrides as Record<string, unknown>;
  for (const key of Object.keys(base) as (keyof T)[]) {
    const value = source[key as string];
    if (value !== undefined && typeof value === typeof base[key]) {
      (result as Record<keyof T, unknown>)[key] = value;
    }
  }
  return result;
}

function applySettings(base: CardFxConfig, overrides: Record<string, unknown>): CardFxConfig {
  return {
    reveal: applyGroup(base.reveal, overrides.reveal),
    tilt: applyGroup(base.tilt, overrides.tilt),
    ripple: applyGroup(base.ripple, overrides.ripple),
  };
}

/** Configuração em uso no site: valores-base + card-fx.settings.json. */
export const cardFxDefaults: CardFxConfig = applySettings(baseDefaults, settings);

/* ------------------------------------------------------------------ store */

/**
 * Configuração viva: os controladores leem `getCardFx()` a cada quadro/evento; o painel de
 * refinamento altera via `setCardFx()`. No site público ninguém altera — fica nos padrões.
 */
let current: CardFxConfig = cardFxDefaults;
const listeners = new Set<(config: CardFxConfig) => void>();

export function getCardFx(): CardFxConfig {
  return current;
}

export function setCardFx(next: CardFxConfig) {
  current = next;
  listeners.forEach((listener) => listener(current));
}

export function subscribeCardFx(listener: (config: CardFxConfig) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
