"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { arrive, beginPageTransition, findShared, readReturn, registerLayers, saveReturn } from "./page-transition";
import styles from "./PageTransitions.module.css";

/**
 * Camadas e ciclo de vida das transições entre páginas (uma instância, no layout do site,
 * depois do <main>). Persistente entre rotas, como o fluido.
 *
 *   - chegada: a cada troca de rota (layout effect, mesmo commit em que a página aparece);
 *   - botão voltar/avançar do navegador: o evento `navigate` (Navigation API; `popstate` onde
 *     ela não existe) chega antes da troca de rota — a página atual ainda está na tela e pode
 *     ser copiada. Se a navegação desfaz (ou refaz) a última
 *     transição registrada, a mesma transição acontece no sentido certo, com o scroll da
 *     página de origem restaurado.
 */
export function PageTransitions() {
  const pathname = usePathname();
  const snapshotRef = useRef<HTMLDivElement>(null);
  const flightRef = useRef<HTMLDivElement>(null);
  const shownPath = useRef(pathname);

  useEffect(() => {
    const snapshot = snapshotRef.current;
    const flight = flightRef.current;
    if (!snapshot || !flight) return;
    return registerLayers(snapshot, flight);
  }, []);

  useLayoutEffect(() => {
    shownPath.current = pathname;
    arrive(pathname);
  }, [pathname]);

  useEffect(() => {
    let handledAt = 0;

    /** navegação pelo histórico rumo a `to` — chamada ANTES de a rota trocar */
    const onHistory = (to: string) => {
      const record = readReturn();
      const from = shownPath.current;
      if (!record || from === to) return;
      if (from === record.to && to === record.from) {
        // voltar: o elemento do destino retorna ao card, com o scroll salvo
        handledAt = performance.now();
        beginPageTransition({ key: record.key, to, source: findShared(record.key), restoreY: record.scrollY });
      } else if (from === record.from && to === record.to) {
        // avançar de novo: mesma ida do clique
        handledAt = performance.now();
        saveReturn({ ...record, scrollY: window.scrollY });
        beginPageTransition({ key: record.key, to, source: findShared(record.key), restoreY: 0 });
      }
    };

    // Navigation API (o Next 16 troca a rota já no `navigate`, antes do `popstate`)
    type NavigateEvent = Event & { navigationType: string; destination: { url: string } };
    const nav = (window as Window & { navigation?: EventTarget }).navigation;
    const onNavigate = (event: Event) => {
      const e = event as NavigateEvent;
      if (e.navigationType === "traverse") onHistory(new URL(e.destination.url).pathname);
    };
    // sem Navigation API: popstate (ainda antes da troca de rota)
    const onPopState = () => {
      if (performance.now() - handledAt > 1000) onHistory(window.location.pathname);
    };

    nav?.addEventListener("navigate", onNavigate);
    window.addEventListener("popstate", onPopState);
    return () => {
      nav?.removeEventListener("navigate", onNavigate);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  return (
    <>
      <div ref={snapshotRef} className={styles.snapshot} data-pt-layer aria-hidden="true" inert />
      <div ref={flightRef} className={styles.flight} data-pt-layer aria-hidden="true" />
    </>
  );
}
