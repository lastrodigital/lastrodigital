"use client";

import { useEffect } from "react";

/**
 * Tema do header fixo conforme a seção que está por baixo dele.
 *
 * Cada seção (ou palco) declara `data-header-theme="dark" | "light"`:
 *   dark  → fundo escuro, logo clara (versão da Hero);
 *   light → fundo claro, logo escura.
 * O header recebe `data-theme`, e o CSS troca a logo. Sem seção marcada, fica "dark".
 */
export function HeaderThemeSync({ headerId }: { headerId: string }) {
  useEffect(() => {
    const header = document.getElementById(headerId);
    if (!header) return;
    let raf = 0;

    const probe = () => {
      raf = 0;
      const y = header.offsetHeight / 2;
      let theme = "dark";
      for (const el of document.querySelectorAll<HTMLElement>("[data-header-theme]")) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= y && rect.bottom > y) theme = el.dataset.headerTheme ?? theme;
      }
      if (header.dataset.theme !== theme) header.dataset.theme = theme;
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(probe);
    };

    probe();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [headerId]);

  return null;
}
