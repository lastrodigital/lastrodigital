import { getCardFx, type RevealConfig } from "./card-fx.config";

/**
 * Viewport Reveal — cada card entra ao cruzar o ponto de disparo (~20% da tela, a partir da
 * base): nasce maior, transparente e desfocado e se acomoda (scale → 1, opacity → 1, blur → 0).
 *
 * - Um IntersectionObserver para os cards (sem listeners de scroll).
 * - Cards que cruzam a linha no mesmo callback recebem um stagger discreto, na ordem do DOM.
 * - Cada card entra uma vez enquanto o visitante está no portfólio — nada se repete a cada
 *   pequeno scroll. Quando o grid sai INTEIRO da tela (ex.: volta ao Sobre) e `replayOnReturn`
 *   está ligado, os cards voltam ao estado inicial e entram de novo na próxima visita.
 * - No carregamento, cards que já estão acima da tela (recarregar no meio da página) aparecem
 *   sem atraso; depois de uma volta, eles esperam entrar de novo pela parte de cima.
 * - Mexe só em `[data-card-reveal]` (opacity/scale/filter, via CSS — PortfolioCard.module.css),
 *   por meio de `data-revealed` no item e das variáveis --reveal-* no grid.
 */

const MAX_STAGGER_STEPS = 6;

export interface RevealController {
  /** reaplica as variáveis (painel) */
  update(): void;
  /** esconde e revela de novo (painel) */
  replay(): void;
  destroy(): void;
}

function applyVars(grid: HTMLElement, config: RevealConfig) {
  grid.style.setProperty("--reveal-scale", String(config.scale));
  grid.style.setProperty("--reveal-opacity", String(config.opacity));
  grid.style.setProperty("--reveal-blur", `${config.blur}px`);
  grid.style.setProperty("--reveal-duration", `${config.duration}ms`);
  grid.style.setProperty("--reveal-ease", config.easing);
}

export function createCardReveal(grid: HTMLElement): RevealController {
  const items = () => Array.from(grid.querySelectorAll<HTMLElement>("[data-card]"));
  let observer: IntersectionObserver | null = null;
  let triggerAt = -1;
  /** cards rearmados por uma volta: não aparecem sozinhos por estarem acima da tela */
  const rearmed = new WeakSet<HTMLElement>();

  const reveal = (item: HTMLElement, delay: number) => {
    item.style.setProperty("--card-reveal-delay", `${delay}ms`);
    item.dataset.revealed = "";
  };

  const start = () => {
    const config = getCardFx().reveal;
    observer?.disconnect();
    triggerAt = config.triggerAt;
    const fraction = Math.min(0.9, Math.max(0, config.triggerAt));

    observer = new IntersectionObserver(
      (entries) => {
        const { stagger } = getCardFx().reveal;
        const entering: HTMLElement[] = [];
        for (const entry of entries) {
          const item = entry.target as HTMLElement;
          if (entry.isIntersecting) entering.push(item);
          // já acima da tela no carregamento: aparece sem esperar
          else if (entry.boundingClientRect.bottom <= 0 && !rearmed.has(item)) {
            reveal(item, 0);
            observer?.unobserve(item);
          }
        }
        entering
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
          .forEach((item, index) => {
            reveal(item, Math.min(index, MAX_STAGGER_STEPS) * stagger);
            rearmed.delete(item);
            observer?.unobserve(item);
          });
      },
      { rootMargin: `0px 0px -${Math.round(fraction * 100)}% 0px`, threshold: 0 },
    );

    grid.dataset.fxReveal = "";
    // garante que o estado inicial seja pintado antes de qualquer revelação
    void grid.offsetHeight;
    items()
      .filter((item) => !("revealed" in item.dataset))
      .forEach((item) => observer?.observe(item));
  };

  const reset = () => {
    items().forEach((item) => {
      if (!("revealed" in item.dataset)) return;
      delete item.dataset.revealed;
      item.style.removeProperty("--card-reveal-delay");
      rearmed.add(item);
      observer?.observe(item);
    });
  };

  // o grid saiu inteiro da tela: prepara a próxima entrada
  const gridObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry && !entry.isIntersecting && getCardFx().reveal.replayOnReturn) reset();
    },
    { threshold: 0 },
  );

  applyVars(grid, getCardFx().reveal);
  start();
  gridObserver.observe(grid);

  return {
    update() {
      const config = getCardFx().reveal;
      applyVars(grid, config);
      if (config.triggerAt !== triggerAt) start();
    },
    replay() {
      items().forEach((item) => {
        delete item.dataset.revealed;
        item.style.removeProperty("--card-reveal-delay");
      });
      start();
    },
    destroy() {
      observer?.disconnect();
      observer = null;
      gridObserver.disconnect();
      delete grid.dataset.fxReveal;
      items().forEach((item) => {
        delete item.dataset.revealed;
        item.style.removeProperty("--card-reveal-delay");
      });
    },
  };
}
