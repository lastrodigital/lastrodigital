import { getCardFx } from "./card-fx.config";

/**
 * 3D Tilt — o card inclina levemente seguindo o cursor:
 *   posição horizontal → rotateY (até maxRotateY); vertical → rotateX complementar (até maxRotateX).
 * Ao sair, volta progressivamente ao neutro.
 *
 * - Escreve só `transform` em `[data-card-tilt]` (perspective() no próprio transform: nenhum
 *   ancestral precisa de `perspective`, e o grid não muda).
 * - A posição do cursor é medida no item do grid (não transformado) — sem realimentação.
 * - Um único rAF para todos os cards, ativo só enquanto algum card ainda está se movendo.
 * - Suavização exponencial (independente do frame rate): resposta ao entrar/mover, retorno ao sair.
 * - Pequena variação determinística por card (hash do id): intensidade e sensibilidade estáveis.
 */

interface TiltState {
  item: HTMLElement;
  el: HTMLElement;
  /** fatores determinísticos do card */
  intensity: number;
  sensitivity: number;
  hovered: boolean;
  /** cursor normalizado no card (−1…1) */
  nx: number;
  ny: number;
  /** valores atuais: rotateX, rotateY (graus), escala extra (0…1) */
  rx: number;
  ry: number;
  lift: number;
}

const EPSILON = 0.002;

/** hash FNV-1a → dois valores estáveis em −1…1 */
function seeds(id: string): [number, number] {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = ((h >>> 0) % 1000) / 999;
  const b = ((Math.imul(h, 2654435761) >>> 0) % 1000) / 999;
  return [a * 2 - 1, b * 2 - 1];
}

export interface TiltController {
  enter(item: HTMLElement, clientX: number, clientY: number): void;
  move(item: HTMLElement, clientX: number, clientY: number): void;
  leave(item: HTMLElement): void;
  destroy(): void;
}

export function createCardTilt(): TiltController {
  const states = new Map<HTMLElement, TiltState>();
  let frame = 0;
  let last = 0;

  const stateFor = (item: HTMLElement): TiltState | null => {
    let state = states.get(item);
    if (!state) {
      const el = item.querySelector<HTMLElement>("[data-card-tilt]");
      if (!el) return null;
      const [s1, s2] = seeds(item.dataset.card ?? "");
      state = { item, el, intensity: s1, sensitivity: s2, hovered: false, nx: 0, ny: 0, rx: 0, ry: 0, lift: 0 };
      states.set(item, state);
    }
    return state;
  };

  const point = (state: TiltState, clientX: number, clientY: number) => {
    const { variation } = getCardFx().tilt;
    const rect = state.item.getBoundingClientRect();
    const sensitivity = 1 + state.sensitivity * variation * 0.5;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    state.nx = clamp(((clientX - rect.left) / rect.width - 0.5) * 2 * sensitivity);
    state.ny = clamp(((clientY - rect.top) / rect.height - 0.5) * 2 * sensitivity);
  };

  const write = (state: TiltState) => {
    const config = getCardFx().tilt;
    if (Math.abs(state.rx) < EPSILON && Math.abs(state.ry) < EPSILON && state.lift < EPSILON && !state.hovered) {
      state.el.style.transform = "";
      state.el.style.willChange = "";
      return;
    }
    const scale = 1 + (config.scale - 1) * state.lift;
    state.el.style.willChange = "transform";
    state.el.style.transform =
      `perspective(${config.perspective}px) rotateX(${state.rx.toFixed(3)}deg) ` +
      `rotateY(${state.ry.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
  };

  const tick = (now: number) => {
    const dt = Math.min(100, last ? now - last : 16);
    last = now;
    const config = getCardFx().tilt;
    let moving = false;

    for (const state of states.values()) {
      const intensity = 1 + state.intensity * config.variation;
      const direction = config.invert ? -1 : 1;
      // lado sob o cursor afunda: cursor à direita → rotateY positivo; acima → rotateX positivo
      const targetRy = state.hovered ? direction * state.nx * config.maxRotateY * intensity : 0;
      const targetRx = state.hovered ? -direction * state.ny * config.maxRotateX * intensity : 0;
      const targetLift = state.hovered ? 1 : 0;
      // ~98% do caminho no tempo configurado
      const time = Math.max(16, state.hovered ? config.response : config.returnTime);
      const k = 1 - Math.exp((-4 * dt) / time);

      state.rx += (targetRx - state.rx) * k;
      state.ry += (targetRy - state.ry) * k;
      state.lift += (targetLift - state.lift) * k;

      const settled =
        Math.abs(targetRx - state.rx) < EPSILON &&
        Math.abs(targetRy - state.ry) < EPSILON &&
        Math.abs(targetLift - state.lift) < EPSILON;

      if (settled) {
        state.rx = targetRx;
        state.ry = targetRy;
        state.lift = targetLift;
      } else {
        moving = true;
      }
      write(state);
      if (settled && !state.hovered) states.delete(state.item);
    }

    frame = moving ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
  };

  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  return {
    enter(item, clientX, clientY) {
      const state = stateFor(item);
      if (!state) return;
      state.hovered = true;
      point(state, clientX, clientY);
      wake();
    },
    move(item, clientX, clientY) {
      const state = states.get(item);
      if (!state?.hovered) return;
      point(state, clientX, clientY);
      wake();
    },
    leave(item) {
      const state = states.get(item);
      if (!state) return;
      state.hovered = false;
      wake();
    },
    destroy() {
      cancelAnimationFrame(frame);
      frame = 0;
      states.forEach((state) => {
        state.el.style.transform = "";
        state.el.style.willChange = "";
      });
      states.clear();
    },
  };
}
