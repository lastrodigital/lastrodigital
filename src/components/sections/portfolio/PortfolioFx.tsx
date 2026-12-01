"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { getCardFx, subscribeCardFx } from "@/components/effects/card-fx/card-fx.config";
import { createCardReveal, type RevealController } from "@/components/effects/card-fx/card-reveal";
import { createCardTilt, type TiltController } from "@/components/effects/card-fx/card-tilt";
import type { RippleRenderer } from "@/components/effects/card-fx/ripple-renderer";

/**
 * Interações dos cards do portfólio — folha client que só adiciona comportamento ao grid
 * renderizado no servidor (sem ela, os cards continuam visíveis e navegáveis).
 *
 *   Viewport Reveal — IntersectionObserver (card-reveal.ts)
 *   3D Tilt         — rAF sob demanda (card-tilt.ts)
 *   Water Ripple    — WebGL compartilhado, importado no primeiro hover (ripple-renderer.ts)
 *
 * Um conjunto de listeners delegados no grid serve às duas interações de cursor.
 * Tilt e ripple só com cursor preciso (hover: hover + pointer: fine) e eventos de mouse/caneta;
 * em toque nada é simulado. Com prefers-reduced-motion, as três ficam desligadas.
 *
 * Painel de refinamento: só em desenvolvimento, com `?fx` na URL (fora do build de produção).
 */

type Panel = ComponentType<{ onReplayReveal: () => void }>;

export function PortfolioFx() {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const replayRef = useRef<() => void>(() => {});
  const [PanelComponent, setPanelComponent] = useState<Panel | null>(null);

  useEffect(() => {
    const grid = anchorRef.current
      ?.closest("section")
      ?.querySelector<HTMLElement>("[data-portfolio-grid]");
    if (!grid) return;

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

    let reveal: RevealController | null = null;
    let tilt: TiltController | null = null;
    let ripple: RippleRenderer | null = null;
    let rippleLoading = false;
    let rippleUnavailable = false;
    let disposed = false;
    let hovered: HTMLElement | null = null;
    let lastPointer = { x: 0, y: 0 };

    const canRippleNow = () =>
      getCardFx().ripple.enabled && pointerQuery.matches && !reducedQuery.matches && !rippleUnavailable;

    const loadRipple = () => {
      if (ripple || rippleLoading || !canRippleNow()) return;
      rippleLoading = true;
      import("@/components/effects/card-fx/ripple-renderer")
        .then(({ createRippleRenderer }) => {
          rippleLoading = false;
          if (disposed || ripple || !canRippleNow()) return;
          ripple = createRippleRenderer();
          if (!ripple) rippleUnavailable = true; // sem WebGL: thumbnails estáticas
          // o cursor já está sobre um card: a primeira onda nasce onde ele está
          else if (hovered) ripple.enter(hovered, lastPointer.x, lastPointer.y);
        })
        .catch(() => {
          rippleLoading = false;
          rippleUnavailable = true;
        });
    };

    /* ---------------------------------------------- liga/desliga conforme config */

    const sync = () => {
      const config = getCardFx();
      const motionOk = !reducedQuery.matches;
      const pointerOk = pointerQuery.matches;

      if (config.reveal.enabled && motionOk) {
        if (reveal) reveal.update();
        else reveal = createCardReveal(grid);
      } else if (reveal) {
        reveal.destroy();
        reveal = null;
      }

      if (config.tilt.enabled && motionOk && pointerOk) tilt ??= createCardTilt();
      else if (tilt) {
        tilt.destroy();
        tilt = null;
      }

      if (!canRippleNow() && ripple) {
        ripple.destroy();
        ripple = null;
      }
    };

    replayRef.current = () => reveal?.replay();

    /* ---------------------------------------------- cursor (delegado no grid) */

    const cardAt = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>("[data-card]") : null;

    const isPrecise = (event: PointerEvent) => event.pointerType === "mouse" || event.pointerType === "pen";

    const enterCard = (card: HTMLElement, x: number, y: number) => {
      hovered = card;
      tilt?.enter(card, x, y);
      if (ripple) ripple.enter(card, x, y);
      else loadRipple();
    };

    const leaveCard = (card: HTMLElement) => {
      if (hovered === card) hovered = null;
      tilt?.leave(card);
      // o rastro para; as ondas existentes se dissipam sozinhas
      ripple?.leave(card);
    };

    const onPointerOver = (event: PointerEvent) => {
      if (!isPrecise(event)) return;
      const card = cardAt(event.target);
      if (!card || card === hovered) return;
      if (hovered) leaveCard(hovered);
      lastPointer = { x: event.clientX, y: event.clientY };
      enterCard(card, event.clientX, event.clientY);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!isPrecise(event)) return;
      lastPointer = { x: event.clientX, y: event.clientY };
      if (!hovered) return;
      tilt?.move(hovered, event.clientX, event.clientY);
      ripple?.move(hovered, event.clientX, event.clientY);
    };

    const onPointerOut = (event: PointerEvent) => {
      if (!hovered) return;
      const next = cardAt(event.relatedTarget);
      if (next === hovered) return;
      leaveCard(hovered);
    };

    // scroll com o cursor parado: o card sob ele muda de posição
    const onScroll = () => {
      if (!hovered) return;
      const rect = hovered.getBoundingClientRect();
      const { x, y } = lastPointer;
      if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) leaveCard(hovered);
      else tilt?.move(hovered, x, y);
    };

    sync();
    const unsubscribe = subscribeCardFx(sync);
    reducedQuery.addEventListener("change", sync);
    pointerQuery.addEventListener("change", sync);
    grid.addEventListener("pointerover", onPointerOver);
    grid.addEventListener("pointermove", onPointerMove, { passive: true });
    grid.addEventListener("pointerout", onPointerOut);
    window.addEventListener("scroll", onScroll, { passive: true });

    /* ---------------------------------------------- painel (somente desenvolvimento) */
    if (process.env.NODE_ENV === "development") {
      if (new URLSearchParams(window.location.search).has("fx")) {
        import("@/components/effects/card-fx/CardFxPanel").then(({ CardFxPanel }) => {
          if (!disposed) setPanelComponent(() => CardFxPanel);
        });
      }
    }

    return () => {
      disposed = true;
      unsubscribe();
      reducedQuery.removeEventListener("change", sync);
      pointerQuery.removeEventListener("change", sync);
      grid.removeEventListener("pointerover", onPointerOver);
      grid.removeEventListener("pointermove", onPointerMove);
      grid.removeEventListener("pointerout", onPointerOut);
      window.removeEventListener("scroll", onScroll);
      reveal?.destroy();
      tilt?.destroy();
      ripple?.destroy();
    };
  }, []);

  return (
    <>
      <span ref={anchorRef} hidden />
      {PanelComponent ? <PanelComponent onReplayReveal={() => replayRef.current()} /> : null}
    </>
  );
}
