"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Animações de entrada ao rolar (premissa do site: todo elemento entra com uma animação leve).
 *
 * Marca com `data-revealed` os elementos `[data-reveal]` (ou grupos `[data-reveal-group]`)
 * quando o topo deles passa da linha de 30% da tela, a partir da base (`data-reveal-at`
 * muda essa fração). É reversível: se o elemento volta para baixo da linha (scroll para
 * cima), a entrada se desfaz; se sai pelo topo, continua revelado.
 * Os estilos ficam em globals.css; sem JavaScript, nada é escondido.
 * Reescaneia a página a cada navegação no cliente (o layout não remonta entre rotas).
 */

const DEFAULT_AT = 0.3;

export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const observers = new Map<string, IntersectionObserver>();

    const observerFor = (at: string) => {
      let observer = observers.get(at);
      if (!observer) {
        const fraction = Math.min(0.95, Math.max(0, Number(at) || DEFAULT_AT));
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              const el = entry.target as HTMLElement;
              if (entry.isIntersecting) el.dataset.revealed = "";
              // abaixo da linha (voltou para baixo): desfaz; acima (saiu pelo topo): mantém
              else if (entry.boundingClientRect.top > 0) delete el.dataset.revealed;
            }
          },
          { rootMargin: `0px 0px -${Math.round(fraction * 100)}% 0px`, threshold: 0 },
        );
        observers.set(at, observer);
      }
      return observer;
    };

    const targets = document.querySelectorAll<HTMLElement>(
      "[data-reveal-group], [data-reveal]:not([data-reveal-group] [data-reveal])",
    );
    targets.forEach((el) => {
      // cópias estáticas das transições de página não são observadas
      if (el.closest("[data-pt-layer]")) return;
      observerFor(el.dataset.revealAt ?? String(DEFAULT_AT)).observe(el);
    });
    root.dataset.revealReady = "";

    return () => {
      observers.forEach((observer) => observer.disconnect());
      delete root.dataset.revealReady;
    };
  }, [pathname]);

  return null;
}
