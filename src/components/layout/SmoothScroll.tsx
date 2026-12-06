"use client";

import { useEffect } from "react";
import type Lenis from "lenis";

/**
 * Smooth scroll global (Lenis, MIT) com leve aceleração/inércia na roda do mouse e no trackpad.
 *
 * - O scroll continua nativo (Lenis só interpola a posição da janela): sticky, eventos de
 *   scroll, barra de rolagem, gatilhos do palco da Home e âncoras seguem funcionando.
 * - Carregado sob demanda, depois da hidratação (fora do bundle inicial).
 * - Desligado em toque (o celular já tem inércia nativa) e com prefers-reduced-motion.
 * - Áreas com rolagem própria podem usar `data-lenis-prevent`.
 * - Âncoras da própria página (ex.: indicador de scroll → #sobre) rolam até o alvo SEM criar
 *   entrada no histórico (com ou sem Lenis). O clique nativo criaria uma entrada "/#sobre" que o
 *   router do Next não conhece: ao voltar de um case por ela, a rota não trocava e a cópia da
 *   página de case (transição) ficava sobre a Home.
 */

/** link para uma âncora desta mesma página → o id do alvo (ou null) */
function samePageHash(event: MouseEvent): string | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = (event.target as Element | null)?.closest?.("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return null;
  if (link.target && link.target !== "_self") return null;
  if (link.hasAttribute("download")) return null;
  const url = new URL(link.href, window.location.href);
  const here = window.location;
  if (url.origin !== here.origin || url.pathname !== here.pathname || url.search !== here.search) return null;
  if (!url.hash || url.hash === "#") return null;
  return decodeURIComponent(url.hash.slice(1));
}

/** suavização: fração da distância restante percorrida a cada quadro (menor = mais inércia) */
const LERP = 0.085;
/** intensidade da roda do mouse (1 = mesma distância do scroll nativo) */
const WHEEL_MULTIPLIER = 1;

/** instância ativa (ou null: desligado/toque/reduced-motion) — usada pelas transições de página */
let active: Lenis | null = null;

export function getSmoothScroll(): Lenis | null {
  return active;
}

export function SmoothScroll() {
  useEffect(() => {
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const touchQuery = window.matchMedia("(hover: none) and (pointer: coarse)");
    let lenis: Lenis | null = null;
    let disposed = false;
    let loading = false;

    const start = () => {
      if (lenis || loading || reducedQuery.matches || touchQuery.matches) return;
      loading = true;
      import("lenis")
        .then(({ default: LenisClass }) => {
          loading = false;
          if (disposed || lenis || reducedQuery.matches || touchQuery.matches) return;
          lenis = new LenisClass({
            lerp: LERP,
            wheelMultiplier: WHEEL_MULTIPLIER,
            smoothWheel: true,
            syncTouch: false,
            // âncoras: tratadas abaixo (onAnchorClick), sem entrada no histórico
            anchors: false,
            autoRaf: true,
          });
          active = lenis;
        })
        .catch(() => {
          loading = false; // sem smooth scroll: o scroll nativo continua
        });
    };

    const stop = () => {
      lenis?.destroy();
      lenis = null;
      active = null;
    };

    const onPreferenceChange = () => {
      if (reducedQuery.matches || touchQuery.matches) stop();
      else start();
    };

    const onAnchorClick = (event: MouseEvent) => {
      const id = samePageHash(event);
      if (id === null) return;
      event.preventDefault();
      const target = document.getElementById(id);
      if (!target) return; // alvo inexistente: nada acontece (nem entrada no histórico)
      if (lenis) lenis.scrollTo(target);
      else target.scrollIntoView({ behavior: reducedQuery.matches ? "auto" : "smooth", block: "start" });
    };

    start();
    document.addEventListener("click", onAnchorClick);
    reducedQuery.addEventListener("change", onPreferenceChange);
    touchQuery.addEventListener("change", onPreferenceChange);

    return () => {
      disposed = true;
      document.removeEventListener("click", onAnchorClick);
      reducedQuery.removeEventListener("change", onPreferenceChange);
      touchQuery.removeEventListener("change", onPreferenceChange);
      stop();
    };
  }, []);

  return null;
}
