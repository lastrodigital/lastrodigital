"use client";

import { useEffect, useRef } from "react";
import styles from "./About.module.css";

/**
 * Bolhas de ar do Sobre — PROVISÓRIO (o Figma 387:95–100 é só referência de posição e traço).
 *
 * Canvas 2D fixo na viewport, sem dependências. Preenche o trecho extra de scroll acima do
 * texto (--about-lead) enquanto o polvo nada: algo "passa" pela tela sem exigir leitura.
 *
 * Comportamento físico (aproximado):
 *   - nascem SEMPRE abaixo da borda de baixo da tela — no trecho que o scroll acabou de
 *     revelar (como se já estivessem na água) e, com o scroll parado, em rajadas espaçadas;
 *   - empuxo: aceleram até a velocidade terminal, maior nas bolhas grandes;
 *   - zigue-zague lateral (pequenas: rápido e curto; grandes: lento e largo) + deriva;
 *   - as grandes são achatadas e oscilam de forma; todas crescem um pouco ao subir;
 *   - profundidade: as do fundo são menores, mais transparentes, desfocadas e com menos
 *     paralaxe em relação ao scroll;
 *   - o cursor desloca a água: as bolhas próximas são empurradas para o lado.
 *
 * Nunca cobrem o texto: só são emitidas enquanto o título está abaixo da tela e somem antes
 * de alcançá-lo. Também somem perto do topo e quando a Hero volta (data-hero != "out").
 *
 * Sem JS, com prefers-reduced-motion, economia de dados, hardware fraco ou no mobile, o
 * canvas não roda e ficam as bolhas estáticas do Figma (.bubbles em About.module.css).
 */

/* ---------- ajustes (medidas em px do Figma, multiplicadas por --u) ---------- */
const S = {
  /** limite de bolhas vivas */
  maxBubbles: 120,
  /** raio mínimo e máximo */
  radius: [2.5, 34] as const,
  /** > 1 favorece bolhas pequenas */
  sizeBias: 2.6,
  /** bolhas por px rolado para baixo (scroll revela "água" já com bolhas) */
  scrollDensity: 1 / 22,
  /** bolhas avulsas por segundo, com o scroll parado */
  idleRate: 1.4,
  /** intervalo entre rajadas (s) e bolhas por rajada */
  burstEvery: [1.2, 3.2] as const,
  burstCount: [5, 12] as const,
  /** intervalo entre bolhas da mesma rajada (s) */
  burstGap: [0.04, 0.14] as const,
  /** faixa horizontal de origem, relativa ao centro da tela */
  sourceX: [0, 380] as const,
  /** velocidade terminal (px/s) da menor e da maior bolha */
  riseSpeed: [55, 240] as const,
  /** paralaxe com o scroll: fundo → frente */
  parallax: [0.72, 1] as const,
  /** raio de influência do cursor e força do empurrão */
  pointerRadius: 150,
  pointerForce: 520,
  /** crescimento ao atravessar uma tela inteira (fração do raio) */
  growth: 0.14,
  /** distância do título abaixo da qual as bolhas somem */
  titleClearance: 40,
  titleFade: 110,
} as const;

const TAU = Math.PI * 2;
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

type Bubble = {
  x0: number; // centro da trajetória (px de tela)
  y: number; // px de tela
  vx: number; // empurrão lateral (cursor)
  drift: number; // deriva lateral constante (px/s)
  speed: number; // velocidade atual de subida (px/s)
  terminal: number; // velocidade terminal (px/s)
  r: number; // raio inicial (px)
  size: number; // 0 → menor, 1 → maior
  depth: number; // 0 fundo → 1 frente
  age: number;
  travel: number; // px subidos
  a1: number; w1: number; p1: number; // zigue-zague
  a2: number; w2: number; p2: number; // ondulação lenta
  ws: number; ps: number; // oscilação da forma
};

/** sprite da bolha: borda refrativa ciano, brilho especular e reflexo interno */
function drawBubbleSprite(size: number, detailed: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const c = size / 2;
  const R = c * 0.94;

  // corpo: quase transparente no centro, adensando até a borda
  const body = ctx.createRadialGradient(c, c + R * 0.08, 0, c, c, R);
  body.addColorStop(0, "rgba(150, 225, 255, 0.02)");
  body.addColorStop(0.6, "rgba(150, 225, 255, 0.05)");
  body.addColorStop(0.84, "rgba(165, 238, 255, 0.16)");
  body.addColorStop(0.95, detailed ? "rgba(215, 250, 255, 0.62)" : "rgba(225, 252, 255, 0.85)");
  body.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(c, c, R, 0, TAU);
  ctx.fill();

  if (!detailed) return canvas;

  // contorno fino
  ctx.lineWidth = Math.max(1, size * 0.01);
  ctx.strokeStyle = "rgba(235, 253, 255, 0.5)";
  ctx.beginPath();
  ctx.arc(c, c, R * 0.965, 0, TAU);
  ctx.stroke();

  // luz refratada na borda de baixo (do lado oposto à luz)
  ctx.lineCap = "round";
  ctx.lineWidth = size * 0.022;
  ctx.strokeStyle = "rgba(200, 248, 255, 0.32)";
  ctx.beginPath();
  ctx.arc(c, c, R * 0.8, Math.PI * 0.12, Math.PI * 0.62);
  ctx.stroke();

  // brilho especular (luz vinda de cima, da superfície)
  ctx.save();
  ctx.translate(c - R * 0.36, c - R * 0.42);
  ctx.rotate(-0.7);
  ctx.scale(1, 0.55);
  const spec = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.3);
  spec.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  spec.addColorStop(0.45, "rgba(255, 255, 255, 0.45)");
  spec.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = spec;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.3, 0, TAU);
  ctx.fill();
  ctx.restore();

  // ponto de brilho secundário
  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  ctx.beginPath();
  ctx.arc(c - R * 0.02, c - R * 0.66, R * 0.045, 0, TAU);
  ctx.fill();

  return canvas;
}

function blurred(source: HTMLCanvasElement, px: number) {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return source;
  ctx.filter = `blur(${px}px)`; // sem suporte: fica nítido (aceitável)
  ctx.drawImage(source, 0, 0);
  return canvas;
}

type NavigatorExtra = Navigator & { connection?: { saveData?: boolean } };

export function AboutBubbles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = canvas?.parentElement;
    const stage = section?.parentElement;
    const title = section?.querySelector<HTMLElement>("[data-stage-about-title]");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !section || !stage || !title || !ctx) return;

    const nav = navigator as NavigatorExtra;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = window.matchMedia("(max-width: 767px)");
    const allowed = () =>
      !reduced.matches &&
      !narrow.matches &&
      nav.connection?.saveData !== true &&
      (nav.hardwareConcurrency ?? 4) > 2;

    const spriteSharp = drawBubbleSprite(192, true);
    const spriteSoft = blurred(drawBubbleSprite(192, true), 6);
    const spriteDot = drawBubbleSprite(24, false);

    const bubbles: Bubble[] = [];
    let raf = 0;
    let last = 0;
    let lastScroll = window.scrollY;
    let dpr = 1;
    let vw = 0;
    let vh = 0;
    let u = 1;
    let presence = 0; // fade global (Hero de volta → somem)
    let scrollAcc = 0;
    let idleAcc = 0;
    let nextBurst = rand(...S.burstEvery);
    let clock = 0;
    const queue: { at: number; x: number }[] = []; // bolhas agendadas de rajadas
    let pointerX = -1e4;
    let pointerY = -1e4;
    let running = false;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      vw = window.innerWidth;
      vh = window.innerHeight;
      u = Math.min(vw / 1440, vh / 878);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
    };

    const sourceX = () => {
      // distribuição concentrada no meio da faixa (média de dois sorteios)
      const t = (Math.random() + Math.random()) / 2;
      return vw / 2 + (S.sourceX[0] + t * (S.sourceX[1] - S.sourceX[0])) * u;
    };

    const spawn = (x: number, y: number, sizeHint?: number) => {
      if (bubbles.length >= S.maxBubbles) return;
      const size = sizeHint ?? Math.random() ** S.sizeBias;
      const depth = Math.random();
      const r = (S.radius[0] + size * (S.radius[1] - S.radius[0])) * (0.55 + 0.45 * depth) * u;
      const terminal =
        (S.riseSpeed[0] + Math.sqrt(size) * (S.riseSpeed[1] - S.riseSpeed[0])) *
        rand(0.85, 1.15) *
        (0.75 + 0.25 * depth) *
        u;
      bubbles.push({
        x0: x,
        y: y + r,
        vx: 0,
        drift: rand(-8, 8) * u,
        speed: terminal * rand(0.3, 0.6),
        terminal,
        r,
        size,
        depth,
        age: 0,
        travel: 0,
        // pequenas: zigue-zague rápido e curto; grandes: lento e largo
        a1: (2 + size * 12) * rand(0.6, 1.3) * u,
        w1: TAU * rand(1.3, 2.1) * (1 - 0.45 * size),
        p1: rand(0, TAU),
        a2: rand(4, 14) * u,
        w2: TAU * rand(0.15, 0.35),
        p2: rand(0, TAU),
        ws: TAU * rand(2.2, 3.4),
        ps: rand(0, TAU),
      });
    };

    const frame = (ts: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 1 / 60;
      last = ts;
      clock += dt;

      const scrollY = window.scrollY;
      const dScroll = scrollY - lastScroll;
      lastScroll = scrollY;

      const heroOut = stage.dataset.hero === "out";
      const titleTop = title.getBoundingClientRect().top;
      // só emite enquanto o título ainda está abaixo da tela
      const emitting = heroOut && titleTop > vh + 60 * u;
      presence += ((heroOut ? 1 : 0) - presence) * Math.min(1, dt * (heroOut ? 2 : 4));

      if (emitting) {
        // scroll para baixo revela água que já tinha bolhas: nascem na faixa recém-revelada
        if (dScroll > 0) {
          scrollAcc += dScroll * S.scrollDensity;
          while (scrollAcc >= 1) {
            scrollAcc -= 1;
            spawn(sourceX(), vh + Math.random() * dScroll);
          }
        }
        // scroll parado: bolhas avulsas e rajadas
        idleAcc += dt * S.idleRate;
        while (idleAcc >= 1) {
          idleAcc -= 1;
          spawn(sourceX(), vh + rand(0, 30) * u);
        }
        nextBurst -= dt;
        if (nextBurst <= 0) {
          nextBurst = rand(...S.burstEvery);
          const x = sourceX();
          const count = Math.round(rand(...S.burstCount));
          let at = clock;
          for (let i = 0; i < count; i++) {
            at += rand(...S.burstGap);
            queue.push({ at, x: x + rand(-14, 14) * u });
          }
        }
      } else {
        scrollAcc = 0;
        idleAcc = 0;
        queue.length = 0;
      }
      for (let i = queue.length - 1; i >= 0; i--) {
        if (queue[i].at <= clock) {
          spawn(queue[i].x, vh + rand(0, 20) * u, Math.random() ** 3.2);
          queue.splice(i, 1);
        }
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const pr = S.pointerRadius * u;
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.age += dt;
        // empuxo: aproxima da velocidade terminal
        b.speed += (b.terminal - b.speed) * Math.min(1, dt * 1.6);
        const rise = b.speed * dt;
        b.travel += rise;
        // o scroll move a água (com paralaxe pela profundidade)
        const parallax = S.parallax[0] + b.depth * (S.parallax[1] - S.parallax[0]);
        b.y -= rise + dScroll * parallax;

        const wobble1 = b.a1 * Math.sin(b.w1 * b.age + b.p1);
        const wobble2 = b.a2 * Math.sin(b.w2 * b.age + b.p2);
        let x = b.x0 + wobble1 + wobble2;

        // cursor empurra a água
        const dx = x - pointerX;
        const dy = b.y - pointerY;
        const d = Math.hypot(dx, dy);
        if (d < pr && d > 0.001) {
          b.vx += (dx / d) * (1 - d / pr) * S.pointerForce * u * dt * (0.5 + 0.5 * b.depth);
        }
        b.vx *= Math.exp(-dt * 2.2);
        b.x0 += (b.vx + b.drift) * dt;
        x = b.x0 + wobble1 + wobble2;

        const r = b.r * (1 + S.growth * Math.min(1, b.travel / vh));
        if (b.y < -r * 2 - 20 || b.y > vh + 320 * u) {
          bubbles.splice(i, 1);
          continue;
        }

        const alpha =
          presence *
          (0.3 + 0.7 * b.depth) *
          clamp01(b.age / 0.3) *
          clamp01(b.y / (vh * 0.16)) *
          clamp01((titleTop - S.titleClearance * u - (b.y + r)) / (S.titleFade * u));
        if (alpha <= 0.003) continue;

        // forma: grandes achatadas e oscilando; inclinação segue o zigue-zague
        const wob = (0.015 + 0.07 * b.size) * Math.sin(b.ws * b.age + b.ps);
        const flat = 0.09 * b.size;
        const sx = (1 + wob) * (1 + flat);
        const sy = (1 - wob) * (1 - flat);
        const slope =
          (b.a1 * b.w1 * Math.cos(b.w1 * b.age + b.p1) + b.vx) / Math.max(b.speed, 1);
        const angle = Math.atan(slope) * 0.35;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const onScreen = r * dpr;
        const sprite = onScreen < 7 ? spriteDot : b.depth < 0.3 ? spriteSoft : spriteSharp;
        ctx.globalAlpha = alpha;
        ctx.setTransform(
          dpr * sx * cos,
          dpr * sx * sin,
          -dpr * sy * sin,
          dpr * sy * cos,
          dpr * x,
          dpr * b.y,
        );
        ctx.drawImage(sprite, -r, -r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;

      if (emitting || bubbles.length > 0) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (running && !raf) raf = requestAnimationFrame(frame);
    };

    const onScroll = () => wake();
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
    };
    const onResize = () => {
      resize();
      wake();
    };

    const start = () => {
      if (running) return;
      running = true;
      section.dataset.bubbles = "live";
      resize();
      lastScroll = window.scrollY;
      last = 0;
      wake();
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
      bubbles.length = 0;
      queue.length = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      delete section.dataset.bubbles;
    };
    const onPreference = () => (allowed() ? start() : stop());

    // o nado começa por um atributo do palco, sem evento de scroll garantido: observa-o
    const heroObserver = new MutationObserver(wake);
    heroObserver.observe(stage, { attributes: true, attributeFilter: ["data-hero"] });

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    reduced.addEventListener("change", onPreference);
    narrow.addEventListener("change", onPreference);
    onPreference();

    return () => {
      stop();
      heroObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      reduced.removeEventListener("change", onPreference);
      narrow.removeEventListener("change", onPreference);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.bubbleField} aria-hidden="true" />;
}
