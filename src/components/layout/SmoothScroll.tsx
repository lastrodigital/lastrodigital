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
 */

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
            anchors: true,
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

    start();
    reducedQuery.addEventListener("change", onPreferenceChange);
    touchQuery.addEventListener("change", onPreferenceChange);

    return () => {
      disposed = true;
      reducedQuery.removeEventListener("change", onPreferenceChange);
      touchQuery.removeEventListener("change", onPreferenceChange);
      stop();
    };
  }, []);

  return null;
}
