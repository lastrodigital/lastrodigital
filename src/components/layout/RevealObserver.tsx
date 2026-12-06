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
 * Reescaneia a página a cada navegação no cliente (o layout não remonta entre rotas) e observa
 * também os elementos que entram no DOM depois disso (MutationObserver): numa primeira
 * navegação, o conteúdo da rota nova pode chegar (streaming/Suspense) depois que o pathname
 * já mudou — sem isso, esses blocos ficariam escondidos até recarregar a página.
 */

const SELECTOR = "[data-reveal-group], [data-reveal]:not([data-reveal-group] [data-reveal])";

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

    const observed = new WeakSet<HTMLElement>();
    const scan = () => {
      document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
        // cópias estáticas das transições de página não são observadas
        if (observed.has(el) || el.closest("[data-pt-layer]")) return;
        observed.add(el);
        observerFor(el.dataset.revealAt ?? String(DEFAULT_AT)).observe(el);
      });
    };
    scan();
    root.dataset.revealReady = "";

    // elementos que chegam depois (conteúdo em streaming): novo scan no próximo quadro
    let raf = 0;
    const mutations = new MutationObserver((records) => {
      if (raf) return;
      const added = records.some((record) =>
        Array.from(record.addedNodes).some((node) => node.nodeType === Node.ELEMENT_NODE),
      );
      if (added) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          scan();
        });
      }
    });
    const main = document.getElementById("conteudo") ?? document.body;
    mutations.observe(main, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      cancelAnimationFrame(raf);
      observers.forEach((observer) => observer.disconnect());
      delete root.dataset.revealReady;
    };
  }, [pathname]);

  return null;
}
