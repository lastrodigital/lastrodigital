import styles from "./PortfolioTooltip.module.css";

/**
 * Hover Tooltip dos cases (Figma 426:361) — controlador imperativo usado por PortfolioFx.
 *
 * Um único elemento no <body>, criado sob demanda. Com cursor preciso, segue o cursor (atraso
 * leve via rAF, só enquanto se move) com o nome do card (`data-card-title`); abre e fecha com
 * zoom (CSS). Com teclado, aparece no ponto do Figma ao focar o card.
 *
 * Comportamento (o Figma mostra só o estado aberto):
 *   - acompanha o rastro do cursor — decisão do designer. Canto superior esquerdo a OFFSET px
 *     do cursor, embaixo à direita; perto da borda da tela, vira para o outro lado (o zoom
 *     nasce sempre do canto voltado ao cursor). Distância e atraso: PROVISÓRIOS;
 *   - foco por teclado (PROVISÓRIO): no lugar do frame do Figma (27 da direita e 32.27 da base do card de
 *     366 de largura, proporcional ao card).
 * O nome é repetição do rótulo do card → `aria-hidden` (leitores de tela já o anunciam).
 */

const OFFSET = 16;
const EDGE = 8;
/** fração da distância percorrida por quadro (1 = sem atraso) */
const FOLLOW = 0.28;

/** Figma: frame 426:361 em (323.455, 438) sobre o card 368:9 (140.455, 269.545, 366 × 238.724) */
const ANCHOR_RIGHT = 366 - (323.455 - 140.455 + 156);
const ANCHOR_BOTTOM = 238.724 - (438 - 269.545 + 38);

export interface CardTooltip {
  /** cursor entrou no card */
  show(card: HTMLElement, x: number, y: number): void;
  move(x: number, y: number): void;
  /** foco por teclado no card */
  anchor(card: HTMLElement): void;
  hide(): void;
  destroy(): void;
}

export function createCardTooltip({ reducedMotion }: { reducedMotion: () => boolean }): CardTooltip {
  let root: HTMLDivElement | null = null;
  let label: HTMLSpanElement | null = null;
  let open = false;
  let target = { x: 0, y: 0 };
  let current = { x: 0, y: 0 };
  let frame = 0;

  const ensure = () => {
    if (root) return root;
    root = document.createElement("div");
    root.className = styles.tooltip;
    root.setAttribute("aria-hidden", "true");

    const bubble = document.createElement("div");
    bubble.className = styles.bubble;

    label = document.createElement("span");

    const icon = document.createElement("span");
    icon.className = styles.icon;
    const img = document.createElement("img");
    img.src = "/assets/icons/expand.svg"; // 426:358
    img.alt = "";
    img.width = 11;
    img.height = 11;
    icon.append(img);

    bubble.append(label, icon);
    root.append(bubble);
    document.body.append(root);
    return root;
  };

  const render = () => {
    if (root) root.style.transform = `translate3d(${current.x}px, ${current.y}px, 0)`;
  };

  const tick = () => {
    frame = 0;
    current.x += (target.x - current.x) * FOLLOW;
    current.y += (target.y - current.y) * FOLLOW;
    if (Math.abs(target.x - current.x) < 0.1 && Math.abs(target.y - current.y) < 0.1) current = { ...target };
    else frame = requestAnimationFrame(tick);
    render();
  };

  /** posiciona a partir do cursor, virando perto das bordas */
  const aim = (x: number, y: number, snap: boolean) => {
    const el = ensure();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = x + OFFSET + w > window.innerWidth - EDGE;
    const up = y + OFFSET + h > window.innerHeight - EDGE;
    target = { x: left ? x - OFFSET - w : x + OFFSET, y: up ? y - OFFSET - h : y + OFFSET };
    el.style.setProperty("--tooltip-origin", `${left ? "100%" : "0"} ${up ? "100%" : "0"}`);

    if (snap || reducedMotion()) {
      cancelAnimationFrame(frame);
      frame = 0;
      current = { ...target };
      render();
    } else if (!frame) frame = requestAnimationFrame(tick);
  };

  const setOpen = (card: HTMLElement) => {
    const el = ensure();
    if (label) label.textContent = card.dataset.cardTitle ?? "";
    if (open) return;
    open = true;
    // força o estado fechado a ser aplicado antes de abrir (o zoom precisa de um ponto de partida)
    void el.offsetWidth;
    el.setAttribute("data-open", "");
  };

  return {
    show(card, x, y) {
      if (!card.dataset.cardTitle) return;
      const wasOpen = open;
      ensure();
      if (label) label.textContent = card.dataset.cardTitle;
      // mede já com o nome novo; ao abrir, nasce no cursor (sem "voar" da posição anterior)
      aim(x, y, !wasOpen);
      setOpen(card);
    },
    move(x, y) {
      if (open) aim(x, y, false);
    },
    anchor(card) {
      if (!card.dataset.cardTitle) return;
      const el = ensure();
      if (label) label.textContent = card.dataset.cardTitle;
      const rect = card.getBoundingClientRect();
      const unit = rect.width / 366;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      target = { x: rect.right - ANCHOR_RIGHT * unit - w, y: rect.bottom - ANCHOR_BOTTOM * unit - h };
      el.style.setProperty("--tooltip-origin", "50% 100%");
      cancelAnimationFrame(frame);
      frame = 0;
      current = { ...target };
      render();
      setOpen(card);
    },
    hide() {
      if (!open || !root) return;
      open = false;
      root.removeAttribute("data-open");
    },
    destroy() {
      cancelAnimationFrame(frame);
      root?.remove();
      root = null;
      label = null;
      open = false;
    },
  };
}
