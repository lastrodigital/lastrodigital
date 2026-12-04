"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getSmoothScroll } from "@/components/layout/SmoothScroll";
import styles from "./CaseNav.module.css";

/**
 * Navegação da página de case — Figma: nav_pagina (434:45), abaixo do box de informações.
 * Uma bolinha por linha da coluna de imagens (`[data-case-row]`, ver caseRows).
 *
 * Clique → rola até a linha, deixando o topo dela onde fica a primeira imagem (rolagem suave
 * ease-in-out, pelo Lenis quando ativo). Ao rolar, a bolinha ativa acompanha a linha mais
 * próxima dessa posição.
 *
 * "Metal líquido": o anel claro (#D9D9D9) é uma gota que escorre até a bolinha nova — duas gotas
 * presas a molas (a da frente mais rápida, a de trás atrasada) e uma ponte (cápsula) entre elas, fundidas
 * por um filtro SVG ("gooey": desfoque + limiar de alfa). Esticam, afinam no meio e se juntam de
 * novo no destino. Só anima em movimento (rAF sob demanda); parada, sem filtro (borda nítida).
 * Com reduced-motion: troca e rolagem instantâneas.
 *
 * Medidas FIXAS em px (como os textos do box): anel r 10.251, bolinhas r 7.135 (#3F5E9A).
 * O Figma afasta um pouco os vizinhos da bolinha ativa (3.1); aqui o espaço é uniforme
 * (29.399, mesma largura total do Figma), para a gota correr sobre uma régua fixa.
 */

const RING = 10.251;
const DOT = 7.135;
const STEP = (274.841 - 10.251) / 9;
const HEIGHT = RING * 2;

/** molas da gota (por segundo) — PROVISÓRIO */
const HEAD = { stiffness: 200, damping: 0.7 };
const TAIL = { stiffness: 65, damping: 0.9 };

/** rolagem: duração cresce com a distância (s) — PROVISÓRIO */
const scrollDuration = (rows: number) => Math.min(1.6, 0.9 + 0.12 * rows);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const center = (index: number) => RING + index * STEP;

interface Spring {
  x: number;
  v: number;
}

function stepSpring(s: Spring, target: number, { stiffness, damping }: typeof HEAD, dt: number) {
  const c = 2 * Math.sqrt(stiffness) * damping;
  s.v += (stiffness * (target - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
}

export function CaseNav({ rows }: { rows: number }) {
  const [active, setActive] = useState(0);
  const navRef = useRef<HTMLElement>(null);
  const goRef = useRef<(index: number) => void>(() => {});

  useEffect(() => {
    const nav = navRef.current;
    const page = nav?.closest("article");
    if (!nav || !page) return;

    const svg = nav.querySelector("svg")!;
    const goo = svg.querySelector<SVGGElement>("[data-goo]")!;
    const [head, tail] = Array.from(goo.querySelectorAll("ellipse"));
    const bridge = goo.querySelector("rect")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    /* ---------- gota ---------- */

    let target = center(0);
    const h: Spring = { x: target, v: 0 };
    const t: Spring = { x: target, v: 0 };
    let frame = 0;
    let last = 0;

    const draw = (moving: boolean) => {
      const d = h.x - t.x;
      const s = Math.min(1, Math.abs(d) / (STEP * 1.6)); // quanto a gota está esticada
      const speed = Math.min(1, Math.abs(h.v) / 1400);
      // gota da frente: achata na direção do movimento; a de trás perde massa
      head.setAttribute("cx", `${h.x}`);
      head.setAttribute("rx", `${RING * (1 + 0.14 * speed)}`);
      head.setAttribute("ry", `${RING * (1 - 0.1 * speed)}`);
      const tr = RING * (1 - 0.42 * s);
      tail.setAttribute("cx", `${t.x}`);
      tail.setAttribute("rx", `${tr}`);
      tail.setAttribute("ry", `${tr}`);
      // ponte (cápsula entre as duas): afina conforme estica; o filtro arredonda as junções
      const thick = RING * 2 * (0.62 - 0.36 * s);
      bridge.setAttribute("x", `${Math.min(h.x, t.x)}`);
      bridge.setAttribute("width", `${Math.abs(d)}`);
      bridge.setAttribute("y", `${RING - thick / 2}`);
      bridge.setAttribute("height", `${thick}`);
      bridge.setAttribute("rx", `${thick / 2}`);
      if (moving) goo.setAttribute("filter", `url(#${svg.dataset.filter})`);
      else goo.removeAttribute("filter");
    };

    const tick = (now: number) => {
      const dt = Math.min(1 / 30, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      stepSpring(h, target, HEAD, dt);
      stepSpring(t, target, TAIL, dt);
      const settled =
        Math.abs(h.x - target) < 0.05 && Math.abs(t.x - target) < 0.05 && Math.abs(h.v) < 0.5 && Math.abs(t.v) < 0.5;
      if (settled) {
        h.x = t.x = target;
        h.v = t.v = 0;
        frame = 0;
        last = 0;
        draw(false);
        return;
      }
      draw(true);
      frame = requestAnimationFrame(tick);
    };

    const flowTo = (index: number) => {
      target = center(index);
      if (reduced.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        h.x = t.x = target;
        h.v = t.v = 0;
        draw(false);
        return;
      }
      if (!frame) frame = requestAnimationFrame(tick);
    };

    /* ---------- linhas da coluna de imagens ---------- */

    const rowEls = () => Array.from(page.querySelectorAll<HTMLElement>("[data-case-row]"));
    /** posição de rolagem que deixa cada linha onde fica a primeira */
    const stops = () => {
      const els = rowEls();
      if (!els.length) return [];
      const first = els[0].getBoundingClientRect().top;
      return els.map((el) => el.getBoundingClientRect().top - first);
    };

    let current = 0;
    let locked: number | null = null; // durante a rolagem por clique, a bolinha já está no destino

    const setCurrent = (index: number) => {
      if (index === current) return;
      current = index;
      setActive(index);
      flowTo(index);
    };

    /** linha mais próxima da posição da primeira imagem (null: sem linhas) */
    const nearest = () => {
      const list = stops();
      if (!list.length) return null;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      let best = 0;
      let bestDist = Infinity;
      list.forEach((stop, i) => {
        const dist = Math.abs(y - Math.min(stop, max));
        if (dist <= bestDist) {
          best = i;
          bestDist = dist;
        }
      });
      return best;
    };

    const sync = () => {
      if (locked !== null) return;
      const best = nearest();
      if (best !== null) setCurrent(best);
    };

    let scrollFrame = 0;
    const onScroll = () => {
      if (!scrollFrame)
        scrollFrame = requestAnimationFrame(() => {
          scrollFrame = 0;
          sync();
        });
    };

    const unlock = () => {
      if (locked === null) return;
      locked = null;
      sync();
    };

    goRef.current = (index: number) => {
      const stop = stops()[index];
      if (stop === undefined) return;
      const distance = Math.abs(index - current);
      locked = index;
      setCurrent(index);
      const top = stop;
      const lenis = getSmoothScroll();
      if (reduced.matches) {
        window.scrollTo({ top, behavior: "instant" });
        unlock();
      } else if (lenis) {
        lenis.scrollTo(top, {
          duration: scrollDuration(distance),
          easing: easeInOutCubic,
          onComplete: unlock,
        });
      } else {
        // toque (sem Lenis): rolagem suave nativa
        window.scrollTo({ top, behavior: "smooth" });
        window.addEventListener("scrollend", unlock, { once: true });
      }
    };

    // o usuário assume a rolagem → a bolinha volta a seguir o scroll
    const userInput = () => unlock();

    /*
     * Ao aparecer, a bolinha vai direto (sem animação) para a linha da rolagem atual.
     * Ao sair do case, o Next mantém a página oculta (Activity) e a reaproveita na volta: o SVG
     * ainda guarda a última posição da gota — por isso tudo é redesenhado aqui.
     */
    const initial = nearest() ?? 0;
    current = initial;
    setActive(initial);
    target = center(initial);
    h.x = t.x = target;
    h.v = t.v = 0;
    draw(false);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("wheel", userInput, { passive: true });
    window.addEventListener("touchstart", userInput, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("wheel", userInput);
      window.removeEventListener("touchstart", userInput);
      window.removeEventListener("scrollend", unlock);
    };
  }, []);

  // largura do Figma: termina na última bolinha (o anel, quando chega lá, passa 3.1 da borda)
  const width = RING + (rows - 1) * STEP + DOT;
  const filterId = "case-nav-goo";
  const start = center(0);

  return (
    <nav
      ref={navRef}
      className={styles.nav}
      aria-label="Imagens do projeto"
      style={{ "--nav-width": `${width}px`, "--nav-height": `${HEIGHT}px` } as CSSProperties}
    >
      <svg
        className={styles.track}
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        aria-hidden="true"
        data-filter={filterId}
      >
        <defs>
          <filter
            id={filterId}
            filterUnits="userSpaceOnUse"
            x={-RING}
            y={-RING}
            width={width + RING * 2}
            height={HEIGHT + RING * 2}
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.6" />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -7" />
          </filter>
        </defs>
        {/* Ellipse 30 — anel da bolinha ativa (gota) */}
        <g data-goo="" fill="#D9D9D9">
          <ellipse cx={start} cy={RING} rx={RING} ry={RING} />
          <ellipse cx={start} cy={RING} rx={RING} ry={RING} />
          <rect x={start} y={RING} width={0} height={0} />
        </g>
        {/* Ellipse 31, 33…49 */}
        <g fill="#3F5E9A">
          {Array.from({ length: rows }, (_, i) => (
            <circle key={i} cx={center(i)} cy={RING} r={DOT} />
          ))}
        </g>
      </svg>

      <ol className={styles.list}>
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} style={{ "--dot-x": `${center(i)}px` } as CSSProperties}>
            <button
              type="button"
              className={styles.button}
              aria-label={`Ir para a linha ${i + 1} de ${rows}`}
              aria-current={i === active ? "true" : undefined}
              onClick={() => goRef.current(i)}
            />
          </li>
        ))}
      </ol>
    </nav>
  );
}
