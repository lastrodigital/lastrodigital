"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { InkVeil } from "@/components/effects/ink/ink-veil";
import { inkTiming as INK, stageTiming as T } from "./stage.timing";
import { stageClips, type StageState, type VideoSource } from "./stage.videos";
import styles from "./HomeStage.module.css";

/**
 * Camadas visuais do palco (fixas na viewport via sticky). Nada aqui se desloca:
 * o polvo muda de lugar só pelo conteúdo dos vídeos.
 *
 *   véu de tinta (z 0, acima do degradê, abaixo do fluido)
 *   vídeos em Screen (z 2, acima do fluido)
 *
 * Máquina de estados:
 *   IDLE_RIGHT → SYNC_RIGHT → SWIM_LEFT → IDLE_LEFT → SYNC_LEFT → INK_EXIT → PORTFOLIO
 *
 * Regra: o usuário controla só o scroll.
 *   - Em cada seção o polvo fica no loop (sempre em movimento, mesmo durante o scroll).
 *   - Nado: o scroll DISPARA, a transição toca sozinha. Começa no primeiro movimento de
 *     scroll (`swimStartPx`); volta se o scroll retornar ao topo (`swimReturnPx`).
 *   - Tinta: CONTROLADA pelo scroll, quadro a quadro. Começa quando o último elemento do Sobre
 *     ([data-stage-ink-trigger], o parágrafo) chega quase ao topo (`inkTriggerTop`); cada
 *     posição de scroll nos `inkScrubVh` seguintes corresponde a um quadro da saída. Voltar o
 *     scroll volta os quadros. Termina no quadro `inkTiming.endFrame`, com a tinta diluída
 *     no cinza do portfólio (#2B2D2E).
 *   - Se o pedido é desfeito, a transição reverte de onde estiver e volta ao loop anterior.
 *
 * Sinais para o conteúdo (atributos no palco, lidos pelo CSS das seções):
 *   data-stage = estado atual
 *   data-hero  = "out" quando o nado começa (`heroExitAt`) → saída da headline da Hero
 *   data-about-title = "in" quando o título do Sobre chega a `aboutTitleEnterAt` da tela
 *                → entrada do título
 *   data-about-step-state = "in" em cada tópico/parágrafo do Sobre ([data-about-step]): sequência depois do título OU
 *                o elemento chega a `aboutStepEnterAt` (o que vier primeiro)
 *   data-ink   = "full" quando a tinta cobre a tela
 *   data-about = "out" quando o conteúdo do Sobre saiu totalmente da viewport
 *                (com a tela no cinza final, a headline do portfólio aparece)
 *
 *   IDLE_*     loop tocando a 1× (Hero à direita / Sobre à esquerda).
 *   SYNC_*     a transição foi pedida: o loop continua visível e acelera suavemente
 *              (playbackRate) até a sua fase de conexão, sem saltar de posição. Se a conexão
 *              não couber em `maxSyncTime`, usa o fallback (fusão curta imediata). Se o pedido
 *              for desfeito durante a sincronização, ela é cancelada sem mudança visual.
 *   SWIM_LEFT  nado: para frente, reprodução nativa (`swimPlaybackRate`, ou `hurryRate` quando
 *              a saída também foi pedida); para trás, quadro a quadro (seek).
 *   INK_EXIT   saída: sempre por seek, no quadro que corresponde ao scroll (`inkFollowTime`
 *              só suaviza a perseguição). Nos quadros `finishRamp` a camada de acabamento
 *              (cinza #2B2D2E, acima do vídeo) entra em fusão: a tinta se dilui no cinza.
 *   PORTFOLIO  fundo cinza (#2B2D2E) sólido no véu; vídeos pausados e camada de vídeo oculta.
 *
 * As duas transições usam as MESMAS rotinas de loop/sincronização (Loop abaixo); o nado avança
 * sozinho (tickScrub) e a saída segue o scroll (tickFollow). Durante INK_EXIT o véu de tinta
 * acompanha o quadro do vídeo.
 *
 * O scroll nunca é bloqueado nem movido: os textos rolam nativamente.
 * Um único requestAnimationFrame roda enquanto há algo a animar e para sozinho.
 * Parâmetros em stage.timing.ts.
 */

const FPS = 24;
const FRAME = 1 / FPS;
const VIDEO_ASPECT = 16 / 9;
/** mesmo object-position das camadas (.layer em HomeStage.module.css) */
const OBJECT_POSITION: [number, number] = [0.7, 0.5];

type NavigatorWithConnection = Navigator & {
  connection?: { saveData?: boolean };
};

/** loop com fase de conexão (IDLE_* / SYNC_*) */
interface Loop {
  video: HTMLVideoElement;
  connection: number;
  rate: number;
  syncStartTs: number;
  lastRemaining: number;
}

/** clipe de transição (SWIM_LEFT / INK_EXIT): `target` é 0 (antes) ou a duração (depois) */
interface Scrub {
  video: HTMLVideoElement;
  sources: VideoSource[];
  url: string | null;
  /** download já solicitado (evita buscas duplicadas) */
  requested: boolean;
  duration: number;
  target: number;
  shown: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function pickSource(video: HTMLVideoElement, sources: VideoSource[]): string | null {
  for (const source of sources) {
    if (source.media && !window.matchMedia(source.media).matches) continue;
    if (video.canPlayType(source.type) !== "") return source.src;
  }
  return null;
}

function VideoSources({ sources }: { sources: VideoSource[] }) {
  return sources.map((s) => <source key={s.src} src={s.src} type={s.type} media={s.media} />);
}

export function StageVisual() {
  const veilRef = useRef<HTMLDivElement>(null);
  const veilFallbackRef = useRef<HTMLDivElement>(null);
  const finishRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const idleRightRef = useRef<HTMLVideoElement>(null);
  const swimRef = useRef<HTMLVideoElement>(null);
  const idleLeftRef = useRef<HTMLVideoElement>(null);
  const inkExitRef = useRef<HTMLVideoElement>(null);

  const [state, setState] = useState<StageState>("IDLE_RIGHT");
  const [motion, setMotion] = useState(false);
  const [idleRightReady, setIdleRightReady] = useState(false);
  const [swimReady, setSwimReady] = useState(false);
  const [idleLeftReady, setIdleLeftReady] = useState(false);
  const [inkExitReady, setInkExitReady] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const veilRoot = veilRef.current;
    const veilFallback = veilFallbackRef.current;
    const finish = finishRef.current;
    const stage = root?.parentElement;
    const aboutContent = stage?.querySelector<HTMLElement>("[data-stage-ink-trigger]");
    const aboutTitle = stage?.querySelector<HTMLElement>("[data-stage-about-title]");
    const aboutSteps = Array.from(
      stage?.querySelectorAll<HTMLElement>("[data-about-step]") ?? [],
    );
    const idleRightVideo = idleRightRef.current;
    const swimVideo = swimRef.current;
    const idleLeftVideo = idleLeftRef.current;
    const inkExitVideo = inkExitRef.current;
    if (
      !root || !veilRoot || !veilFallback || !finish || !stage || !aboutContent || !aboutTitle ||
      !idleRightVideo || !swimVideo || !idleLeftVideo || !inkExitVideo
    ) {
      return;
    }

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as NavigatorWithConnection).connection?.saveData === true;
    const motionAllowed = () => !reducedQuery.matches && !saveData;

    const right: Loop = {
      video: idleRightVideo,
      connection: stageClips.idleRight.connectionTime,
      rate: 1,
      syncStartTs: 0,
      lastRemaining: Infinity,
    };
    const left: Loop = {
      video: idleLeftVideo,
      connection: stageClips.idleLeft.connectionTime,
      rate: 1,
      syncStartTs: 0,
      lastRemaining: Infinity,
    };
    const swim: Scrub = {
      video: swimVideo,
      sources: stageClips.swimLeft.sources,
      url: null,
      requested: false,
      duration: 0,
      target: 0,
      shown: 0,
    };
    const exit: Scrub = {
      video: inkExitVideo,
      sources: stageClips.inkExit.sources,
      url: null,
      requested: false,
      duration: 0,
      target: 0,
      shown: 0,
    };

    let current: StageState = "IDLE_RIGHT";
    let swimP = 0; // 1 = pede o nado (o scroll começou)
    let exitP = 0; // progresso da saída pedido pelo scroll (0 → 1, quadro 0 → endFrame)
    let aboutOut = false; // conteúdo do Sobre totalmente acima da viewport
    let stageY = 0; // scroll relativo ao topo do palco (px)
    let wantSwim = false; // histerese dos pedidos
    let wantExit = false;
    let nativePlay = true; // reprodução nativa disponível (senão, quadro a quadro)
    let raf = 0;
    let lastTs = 0;
    let pauseTimer = 0;
    let disposed = false;
    // carregou já no meio da página: posiciona sem animar o caminho até ali
    let firstUpdate = true;
    let snapSwimWanted = false;
    let snapExitWanted = false;
    let heroFlag = "";
    let inkFlag = "";
    let aboutFlag = "";
    let titleFlag = "";
    let titleNear = false; // título do Sobre já subiu até aboutTitleEnterAt (com histerese)
    let titleInAt = 0; // instante em que o título entrou (início da sequência automática)
    let stepTimer = 0;
    const stepNear = aboutSteps.map(() => false); // tópico/parágrafo já subiu até aboutStepEnterAt
    const stepFlags = aboutSteps.map(() => "");
    const abort = new AbortController();

    // véu de tinta (carregado sob demanda)
    let veil: InkVeil | null = null;
    let veilCanvas: HTMLCanvasElement | null = null;
    let veilLoading = false;
    let veilFailed = false;
    let fluidPresence = "";
    let fallbackOpacity = "";
    let finishOpacity = "";
    let fallbackFull = false;

    /* ---------- medidas ---------- */

    const measure = () => {
      const vh = window.innerHeight;
      stageY = -stage.getBoundingClientRect().top;
      if (!wantSwim && stageY > T.swimStartPx) wantSwim = true;
      else if (wantSwim && stageY <= T.swimReturnPx) wantSwim = false;

      const about = aboutContent.getBoundingClientRect();
      // saída: posição do scroll → progresso (0 no gatilho, 1 depois de inkScrubVh)
      const exitProgress = clamp01((vh * T.inkTriggerTop - about.top) / Math.max(1, vh * T.inkScrubVh));
      wantExit = exitProgress > 0;
      aboutOut = about.bottom <= 0;
      const titleTop = aboutTitle.getBoundingClientRect().top;
      if (!titleNear && titleTop <= vh * T.aboutTitleEnterAt) titleNear = true;
      else if (titleNear && titleTop > vh * (T.aboutTitleEnterAt + T.aboutTitleReturnGap)) {
        titleNear = false;
      }
      aboutSteps.forEach((step, i) => {
        const top = step.getBoundingClientRect().top;
        if (!stepNear[i] && top <= vh * T.aboutStepEnterAt) stepNear[i] = true;
        else if (stepNear[i] && top > vh * (T.aboutStepEnterAt + T.aboutTitleReturnGap)) {
          stepNear[i] = false;
        }
      });

      swimP = wantSwim ? 1 : 0;
      exitP = wantSwim && wantExit ? exitProgress : 0;
    };

    /**
     * tópicos e parágrafo do Sobre: depois do título, entram em sequência automática
     * (aboutSequence*) ou quando cada um chega a aboutStepEnterAt — o que vier primeiro.
     * Saem todos juntos quando o título sai.
     */
    const syncAboutSteps = () => {
      window.clearTimeout(stepTimer);
      const elapsed = performance.now() - titleInAt;
      let nextDue = Infinity;
      aboutSteps.forEach((step, i) => {
        const due = T.aboutSequenceStart + i * T.aboutSequenceStep;
        const on = titleFlag === "in" && (elapsed >= due || stepNear[i]);
        if (titleFlag === "in" && !on) nextDue = Math.min(nextDue, due - elapsed);
        const flag = on ? "in" : "out";
        if (flag !== stepFlags[i]) {
          stepFlags[i] = flag;
          step.dataset.aboutStepState = flag;
        }
      });
      if (nextDue < Infinity) stepTimer = window.setTimeout(syncAboutSteps, nextDue + 1);
    };

    /** sinais para o CSS do conteúdo: saída da headline da Hero e do texto do Sobre */
    const syncContentFlags = () => {
      const heroOut =
        current === "IDLE_LEFT" ||
        current === "SYNC_LEFT" ||
        current === "INK_EXIT" ||
        current === "PORTFOLIO" ||
        (current === "SWIM_LEFT" && swim.duration > 0 && swim.shown >= swim.duration * T.heroExitAt);
      const hero = heroOut ? "out" : "in";
      if (hero !== heroFlag) {
        heroFlag = hero;
        stage.dataset.hero = hero;
      }
      // título do Sobre: entra quando sobe até aboutTitleEnterAt (perto da borda de baixo).
      // Não depende mais do loop da esquerda: com o trecho das bolhas (--about-lead), num
      // scroll lento o loop começa com o título ainda abaixo da tela.
      const title = titleNear ? "in" : "out";
      if (title !== titleFlag) {
        titleFlag = title;
        stage.dataset.aboutTitle = title;
        titleInAt = performance.now();
      }
      syncAboutSteps();
      const aboutValue = aboutOut ? "out" : "in";
      if (aboutValue !== aboutFlag) {
        aboutFlag = aboutValue;
        stage.dataset.about = aboutValue;
      }
    };

    /* ---------- loops ---------- */

    const loopPeriod = (loop: Loop) => loop.video.duration || 4;

    /** distância temporal (s de vídeo, sempre para frente) até a fase de conexão */
    const remainingToConnection = (loop: Loop) => {
      const period = loopPeriod(loop);
      const r = (loop.connection - loop.video.currentTime) % period;
      return r < 0 ? r + period : r;
    };

    const atConnection = (loop: Loop, r: number) =>
      r <= T.connectionTolerance || r >= loopPeriod(loop) - T.connectionTolerance;

    /** cabe no tempo máximo? (estimativa conservadora, considerando as rampas) */
    const syncFeasible = (r: number) =>
      r <= T.maxSyncTime * (1 + (T.maxPlaybackRate - 1) * 0.75);

    const setRate = (loop: Loop, value: number) => {
      loop.rate = value;
      if (Math.abs(loop.video.playbackRate - value) > 0.005) loop.video.playbackRate = value;
    };

    /** devolve o loop a 1× suavemente (ex.: sincronização cancelada) */
    const easeRate = (loop: Loop, dt: number) => {
      if (loop.rate === 1) return;
      const next = loop.rate + (1 - loop.rate) * (1 - Math.exp(-dt / 0.15));
      setRate(loop, Math.abs(next - 1) < 0.01 ? 1 : next);
    };

    const play = (video: HTMLVideoElement) => {
      if (document.hidden || !motionAllowed()) return;
      video.play().catch(() => {
        /* autoplay bloqueado: o poster continua visível */
      });
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    /* ---------- véu de tinta ---------- */

    const ensureVeil = () => {
      if (veil || veilLoading || veilFailed || !motionAllowed()) return;
      veilLoading = true;
      import("@/components/effects/ink/ink-veil")
        .then(({ InkVeil }) => {
          veilLoading = false;
          if (disposed) return;
          const canvas = document.createElement("canvas");
          canvas.className = styles.veilCanvas;
          veilRoot.appendChild(canvas);
          try {
            veil = new InkVeil(canvas, {
              atlasUrl: "/assets/images/stage-ink-matte.png",
              videoAspect: VIDEO_ASPECT,
              objectPosition: OBJECT_POSITION,
              scale: INK.veilScale,
              maxWidth: INK.veilMaxWidth,
              color: INK.finishColor,
              onContextLost: () => {
                veilFailed = true;
                veil?.dispose();
                veil = null;
                veilCanvas?.remove();
                veilCanvas = null;
                applyInk();
              },
            });
            veilCanvas = canvas;
            veil.setSize(veilRoot.clientWidth, veilRoot.clientHeight);
          } catch (error) {
            canvas.remove();
            veilFailed = true;
            if (process.env.NODE_ENV !== "production") console.warn("[ink]", error);
          }
          applyInk();
        })
        .catch(() => {
          veilLoading = false;
          veilFailed = true;
          applyInk();
        });
    };

    /** quadro da tinta: o quadro EXIBIDO do vídeo de saída */
    const inkFrame = () => {
      if (current === "PORTFOLIO") return INK.endFrame;
      if (current === "INK_EXIT") return Math.min(INK.endFrame, exit.shown * FPS);
      // vídeo de saída ainda não carregado: o véu segue o scroll (fallback)
      if (exit.duration === 0 && exitP > 0) return exitP * INK.endFrame;
      return 0;
    };

    /** véu + escurecimento + intensidade do rastro do mouse, a partir do quadro atual */
    const applyInk = () => {
      let halo = 0;
      let dark = 0;
      let full = false;
      let fade = 0;
      let frame = 0;
      if (motionAllowed()) {
        frame = inkFrame();
        halo = smoothstep(INK.haloRamp[0], INK.haloRamp[1], frame);
        dark = smoothstep(INK.darkRamp[0], INK.darkRamp[1], frame);
        fade = smoothstep(INK.finishRamp[0], INK.finishRamp[1], frame);
        full = frame >= INK.fullCover;
      } else if (current === "PORTFOLIO") {
        full = true;
      }

      const ink = full ? "full" : "";
      if (ink !== inkFlag) {
        inkFlag = ink;
        if (ink) stage.dataset.ink = ink;
        else delete stage.dataset.ink;
      }

      const coverage = full ? 1 : Math.max(halo * 0.6, dark);
      // acabamento acima do vídeo: a tinta se dilui no cinza. No portfólio o véu (abaixo do
      // fluido) já é o mesmo cinza, sólido — a camada sai sem mudança visível.
      const finishValue = (current === "PORTFOLIO" ? 0 : fade).toFixed(3);
      if (finishValue !== finishOpacity) {
        finishOpacity = finishValue;
        finish.style.opacity = finishValue;
      }
      if (full !== fallbackFull) {
        fallbackFull = full;
        veilFallback.dataset.full = full ? "true" : "false";
      }

      if (veil) {
        veil.render({ frame, halo, dark, full });
      } else if (coverage > 0 && motionAllowed()) {
        ensureVeil();
      }

      // sem WebGL (ou enquanto carrega / movimento reduzido): escurecimento por opacidade
      const opacity = veil ? "0" : coverage.toFixed(3);
      if (opacity !== fallbackOpacity) {
        fallbackOpacity = opacity;
        veilFallback.style.opacity = opacity;
      }

      // rastro do mouse: reduzido sob a tinta, restabelecido no portfólio (transição no CSS)
      const presence = current === "PORTFOLIO" ? 1 : 1 - (1 - INK.fluidFloor) * coverage;
      const value = presence.toFixed(2);
      if (value !== fluidPresence) {
        fluidPresence = value;
        document.documentElement.style.setProperty("--fluid-presence", value);
      }
    };

    /* ---------- transições de estado ---------- */

    const enter = (next: StageState, fadeMs: number) => {
      if (next === current) return;
      const previous = current;
      current = next;
      root.style.setProperty("--stage-crossfade", `${fadeMs}ms`);
      // estado exposto ao conteúdo do palco (ex.: headline do portfólio aparece no preto)
      stage.dataset.stage = next;
      syncContentFlags();
      setState(next);
      window.clearTimeout(pauseTimer);

      switch (next) {
        case "IDLE_RIGHT":
          // volta do nado: reaparece na pose equivalente ao início do nado
          if (previous === "SWIM_LEFT" || previous === "IDLE_LEFT") {
            setRate(right, 1);
            right.video.currentTime = right.connection;
          }
          play(right.video);
          break;
        case "SYNC_RIGHT":
          right.syncStartTs = performance.now();
          right.lastRemaining = remainingToConnection(right);
          play(right.video);
          break;
        case "SWIM_LEFT":
          break;
        case "IDLE_LEFT":
          if (previous === "SWIM_LEFT") {
            // fim do nado ≈ quadro anterior ao início do loop: segue sem emenda
            setRate(left, 1);
            left.video.currentTime = 0;
          } else if (previous === "INK_EXIT" || previous === "PORTFOLIO") {
            // volta da saída: reaparece na pose equivalente ao início da saída
            setRate(left, 1);
            left.video.currentTime = left.connection;
          }
          play(left.video);
          break;
        case "SYNC_LEFT":
          left.syncStartTs = performance.now();
          left.lastRemaining = remainingToConnection(left);
          play(left.video);
          ensureVeil();
          break;
        case "INK_EXIT":
        case "PORTFOLIO":
          ensureVeil();
          break;
      }
      applyInk();

      // loops que saíram de cena param depois da troca de opacidade
      pauseTimer = window.setTimeout(() => {
        if (current !== "IDLE_RIGHT" && current !== "SYNC_RIGHT") {
          right.video.pause();
          setRate(right, 1);
        }
        if (current !== "IDLE_LEFT" && current !== "SYNC_LEFT") {
          left.video.pause();
          setRate(left, 1);
        }
      }, fadeMs + 60);
    };

    const seekScrub = (scrub: Scrub, time: number) => {
      if (scrub.video.currentTime !== time) scrub.video.currentTime = time;
    };

    /** inicia o nado na pose de conexão */
    const connectSwim = (fadeMs: number) => {
      swim.shown = 0;
      seekScrub(swim, 0);
      enter("SWIM_LEFT", fadeMs);
    };

    /** inicia a saída na pose de conexão */
    const connectExit = (fadeMs: number) => {
      exit.shown = 0;
      seekScrub(exit, 0);
      enter("INK_EXIT", fadeMs);
    };

    /** o scroll avançou: decide entre conexão imediata, sincronização ou fallback */
    const beginTransition = (loop: Loop, connect: (fadeMs: number) => void, sync: StageState) => {
      const r = remainingToConnection(loop);
      if (atConnection(loop, r)) connect(T.residualCrossfadeMs);
      else if (syncFeasible(r)) enter(sync, T.residualCrossfadeMs);
      else connect(T.fallbackCrossfadeMs);
    };

    /* ---------- laço de animação ---------- */

    const tickSync = (
      loop: Loop,
      ts: number,
      cancelled: boolean,
      connect: (fadeMs: number) => void,
      idle: StageState,
    ) => {
      if (cancelled) {
        // voltou durante a sincronização: cancela, sem mudança visual
        enter(idle, 0);
        return;
      }
      const r = remainingToConnection(loop);
      const passed = r > loop.lastRemaining + loopPeriod(loop) / 2; // cruzou a conexão entre dois quadros
      if (atConnection(loop, r) || passed) {
        setRate(loop, 1);
        connect(T.residualCrossfadeMs);
        return;
      }
      loop.lastRemaining = r;

      const elapsed = (ts - loop.syncStartTs) / 1000;
      const budget = Math.max(0.15, T.maxSyncTime - elapsed);
      const needed = Math.min(T.maxPlaybackRate, Math.max(1, (r / budget) * 1.15));
      const accel = T.easing(Math.min(1, elapsed / T.accelTime));
      const decel = r < T.decelWindow ? T.easing(r / T.decelWindow) : 1;
      setRate(loop, 1 + (needed - 1) * Math.min(accel, decel));
    };

    /**
     * Avança a transição em direção ao alvo, sem depender do scroll.
     * Para frente: reprodução nativa (mais suave). Para trás: quadro a quadro (seek).
     */
    const tickScrub = (scrub: Scrub, dt: number, baseRate: number) => {
      const video = scrub.video;
      // acima de 1×, a velocidade sobe e desce suavemente nas pontas do clipe, para encaixar
      // nos loops (que tocam a 1×) sem "tranco" na emenda
      let rate = baseRate;
      if (baseRate > 1) {
        const ramp = Math.min(
          T.easing(clamp01(scrub.shown / T.rateRampTime)),
          T.easing(clamp01((scrub.duration - scrub.shown) / T.rateRampTime)),
        );
        rate = 1 + (baseRate - 1) * Math.max(0.05, ramp);
      }
      const end = scrub.duration;
      if (scrub.target > scrub.shown + 0.001 && nativePlay) {
        if (Math.abs(video.playbackRate - rate) > 0.01) video.playbackRate = rate;
        if (video.paused && !video.seeking && video.currentTime < end - 0.005) {
          video.play().catch(() => {
            nativePlay = false;
          });
        }
        scrub.shown = Math.min(scrub.target, Math.max(scrub.shown, video.currentTime));
        if (video.ended || video.currentTime >= end - 0.005) {
          scrub.shown = scrub.target;
          video.pause();
        }
        return;
      }
      if (!video.paused) video.pause();
      const step = rate * dt;
      scrub.shown += Math.max(-step, Math.min(step, scrub.target - scrub.shown));
      if (Math.abs(scrub.target - scrub.shown) < 0.002) scrub.shown = scrub.target;
      if (!video.seeking && Math.abs(video.currentTime - scrub.shown) > FRAME / 2) {
        video.currentTime = Math.min(scrub.shown, end - 0.001);
      }
    };

    /**
     * Saída controlada pelo scroll: o quadro exibido persegue o quadro pedido (`target`), sempre
     * por seek, um quadro inteiro por vez (meio do quadro, sem ambiguidade de arredondamento).
     */
    const tickFollow = (scrub: Scrub, dt: number) => {
      const video = scrub.video;
      if (!video.paused) video.pause();
      const k = 1 - Math.exp(-dt / Math.max(0.001, T.inkFollowTime));
      scrub.shown += (scrub.target - scrub.shown) * k;
      if (Math.abs(scrub.target - scrub.shown) < FRAME * 0.05) scrub.shown = scrub.target;
      const frame = Math.min(INK.endFrame, Math.max(0, Math.floor(scrub.shown * FPS)));
      const time = (frame + 0.5) / FPS;
      if (!video.seeking && Math.abs(video.currentTime - time) > FRAME / 4) video.currentTime = time;
    };

    const scrubBusy = (scrub: Scrub) => scrub.shown !== scrub.target || scrub.video.seeking;

    const tick = (ts: number) => {
      raf = 0;
      const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;

      // duas etapas pendentes (ex.: chegou direto ao portfólio): a etapa intermediária acelera
      const swimRate = T.swimPlaybackRate * (swim.target > 0 && exit.target > 0 ? T.hurryRate : 1);

      switch (current) {
        case "IDLE_RIGHT":
          if (swim.target > 0 && swim.duration > 0) beginTransition(right, connectSwim, "SYNC_RIGHT");
          else easeRate(right, dt);
          break;
        case "SYNC_RIGHT":
          tickSync(right, ts, swim.target <= 0, connectSwim, "IDLE_RIGHT");
          break;
        case "SWIM_LEFT":
          tickScrub(swim, dt, swimRate);
          if (swim.target <= 0 && swim.shown < FRAME / 2) {
            enter("IDLE_RIGHT", T.residualCrossfadeMs);
          } else if (swimP >= 0.999 && swim.shown >= swim.duration - FRAME) {
            enter("IDLE_LEFT", T.residualCrossfadeMs);
          }
          break;
        case "IDLE_LEFT":
          if (swim.duration === 0) {
            // nado ainda não carregado (pose assumida pelo poster): só volta, se o scroll voltar
            if (swimP < 0.999) enter("IDLE_RIGHT", T.fallbackCrossfadeMs);
            break;
          }
          tickScrub(swim, dt, swimRate); // se o conteúdo da Hero voltar, o nado reverte
          if (swim.shown < swim.duration - FRAME) enter("SWIM_LEFT", T.residualCrossfadeMs);
          else if (exit.target > 0 && exit.duration > 0) beginTransition(left, connectExit, "SYNC_LEFT");
          else easeRate(left, dt);
          break;
        case "SYNC_LEFT":
          tickSync(left, ts, exit.target <= 0, connectExit, "IDLE_LEFT");
          break;
        case "INK_EXIT":
          tickFollow(exit, dt);
          if (exit.target <= 0 && exit.shown < FRAME / 2) {
            enter("IDLE_LEFT", T.residualCrossfadeMs);
          } else if (exitP >= 0.999 && exit.shown >= exit.duration - FRAME) {
            // o vídeo já sumiu no cinza: troca sem fusão
            enter("PORTFOLIO", 0);
          }
          applyInk();
          break;
        case "PORTFOLIO":
          tickFollow(exit, dt);
          if (exit.shown < exit.duration - FRAME) enter("INK_EXIT", 0);
          break;
      }

      const busy =
        current === "SYNC_RIGHT" ||
        current === "SYNC_LEFT" ||
        (current === "IDLE_RIGHT" && (right.rate !== 1 || (swim.target > 0 && swim.duration > 0))) ||
        (current === "SWIM_LEFT" && scrubBusy(swim)) ||
        (current === "IDLE_LEFT" &&
          (scrubBusy(swim) || left.rate !== 1 || (exit.target > 0 && exit.duration > 0))) ||
        ((current === "INK_EXIT" || current === "PORTFOLIO") && scrubBusy(exit));

      syncContentFlags();
      if (busy) raf = requestAnimationFrame(tick);
      else lastTs = 0;
    };

    /** carregou já no meio da página: posiciona sem animar o caminho até ali */
    const snapIfNeeded = () => {
      if (snapSwimWanted) {
        // assume a pose da esquerda (poster) sem esperar o vídeo
        if (swimP >= 1 && current === "IDLE_RIGHT") {
          enter("IDLE_LEFT", 0);
          void prepareScrub(swim); // a fila de carregamento não depende do loop da Hero
        }
        if (swim.duration > 0) {
          snapSwimWanted = false;
          // já à esquerda (IDLE_LEFT ou adiante, ex.: PORTFOLIO): o nado fica no fim
          if (swimP >= 1 && current !== "IDLE_RIGHT" && current !== "SYNC_RIGHT" && current !== "SWIM_LEFT") {
            swim.shown = swim.target;
            seekScrub(swim, swim.duration - 0.001);
          }
        }
      }
      if (snapExitWanted) {
        // chegou já no portfólio (ex.: volta de um case com o scroll restaurado): cinza final
        // na hora, sem mostrar o polvo parado à esquerda enquanto o vídeo da saída carrega
        if (exitP >= 1 && current === "IDLE_LEFT") enter("PORTFOLIO", 0);
        if (exit.duration > 0) {
          snapExitWanted = false;
          if (exitP >= 1 && current === "PORTFOLIO") {
            exit.shown = exit.target;
            seekScrub(exit, exit.duration - 0.001);
          }
        }
      }
    };

    const update = () => {
      measure();
      syncContentFlags();
      if (firstUpdate) {
        firstUpdate = false;
        snapSwimWanted = swimP >= 1 && stageY > window.innerHeight * 0.5;
        snapExitWanted = exitP >= 1;
      }
      if (!motionAllowed()) {
        swim.target = 0;
        exit.target = 0;
        const next: StageState = swimP < 0.5 ? "IDLE_RIGHT" : exitP < 0.5 ? "IDLE_LEFT" : "PORTFOLIO";
        enter(next, T.fallbackCrossfadeMs);
        applyInk();
        return;
      }
      swim.target = swimP * swim.duration;
      exit.target = exitP * exit.duration;
      snapIfNeeded();
      if (exit.duration === 0) applyInk(); // fallback enquanto a saída carrega
      kick();
    };

    /* ---------- clipes controlados pelo scroll (download completo → seek instantâneo) ---------- */

    const prepareScrub = async (scrub: Scrub) => {
      const url = pickSource(scrub.video, scrub.sources);
      if (!url || scrub.requested || disposed) return;
      scrub.requested = true;
      try {
        const response = await fetch(url, { signal: abort.signal });
        const blob = await response.blob();
        if (disposed) return;
        scrub.url = URL.createObjectURL(blob);
        scrub.video.src = scrub.url;
      } catch {
        if (disposed) return;
        scrub.video.src = url; // fallback: streaming normal
      }
      scrub.video.load();
    };

    const onSwimLoaded = () => {
      swim.duration = swim.video.duration || 0;
      if (current !== "IDLE_LEFT") seekScrub(swim, 0);
      setSwimReady(true);
      // próximos da fila: loop da esquerda e saída
      // (load() reinicia o elemento: só se ele ainda não começou a carregar por um play())
      if (left.video.networkState === HTMLMediaElement.NETWORK_EMPTY || left.video.readyState === 0) {
        left.video.preload = "auto";
        left.video.load();
        if (current === "IDLE_LEFT" || current === "SYNC_LEFT") play(left.video);
      }
      void prepareScrub(exit);
      update();
    };

    const onExitLoaded = () => {
      // só até endFrame (depois dele o clipe original apaga para preto)
      exit.duration = Math.min(exit.video.duration || 0, (INK.endFrame + 0.5) / FPS);
      seekScrub(exit, 0);
      setInkExitReady(true);
      update();
    };

    const onIdleRightPlaying = () => {
      setIdleRightReady(true);
      void prepareScrub(swim);
    };

    const onIdleLeftPlaying = () => setIdleLeftReady(true);

    const onVisibility = () => {
      if (document.hidden) {
        // aba oculta no meio de uma sincronização: conecta direto (ninguém está vendo)
        if (current === "SYNC_RIGHT") {
          setRate(right, 1);
          connectSwim(0);
        } else if (current === "SYNC_LEFT") {
          setRate(left, 1);
          connectExit(0);
        }
        right.video.pause();
        left.video.pause();
      } else if (current === "IDLE_RIGHT") play(right.video);
      else if (current === "IDLE_LEFT") play(left.video);
    };

    const onMotionChange = () => {
      const allowed = motionAllowed();
      setMotion(allowed);
      if (allowed) {
        if (current === "IDLE_RIGHT") play(right.video);
        if (current === "IDLE_LEFT") play(left.video);
      } else {
        right.video.pause();
        left.video.pause();
        setRate(right, 1);
        setRate(left, 1);
      }
      update();
    };

    const onResize = () => {
      veil?.setSize(veilRoot.clientWidth, veilRoot.clientHeight);
      update();
    };

    stage.dataset.stage = current;
    // espaço de scroll da saída (HomeStage.module.css: --stage-exit-gap)
    stage.style.setProperty("--stage-ink-scrub", `${T.inkScrubVh * 100}svh`);
    setMotion(motionAllowed());
    right.video.addEventListener("playing", onIdleRightPlaying);
    left.video.addEventListener("playing", onIdleLeftPlaying);
    swim.video.addEventListener("loadeddata", onSwimLoaded);
    exit.video.addEventListener("loadeddata", onExitLoaded);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    reducedQuery.addEventListener("change", onMotionChange);

    play(right.video);
    update();

    return () => {
      disposed = true;
      abort.abort();
      cancelAnimationFrame(raf);
      window.clearTimeout(pauseTimer);
      right.video.removeEventListener("playing", onIdleRightPlaying);
      left.video.removeEventListener("playing", onIdleLeftPlaying);
      swim.video.removeEventListener("loadeddata", onSwimLoaded);
      exit.video.removeEventListener("loadeddata", onExitLoaded);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedQuery.removeEventListener("change", onMotionChange);
      for (const loop of [right, left]) {
        loop.video.pause();
        loop.video.playbackRate = 1;
      }
      for (const scrub of [swim, exit]) {
        scrub.video.removeAttribute("src");
        scrub.video.load();
        if (scrub.url) URL.revokeObjectURL(scrub.url);
      }
      veil?.dispose();
      veilCanvas?.remove();
      document.documentElement.style.removeProperty("--fluid-presence");
      stage.style.removeProperty("--stage-ink-scrub");
      delete stage.dataset.stage;
      delete stage.dataset.hero;
      delete stage.dataset.ink;
      delete stage.dataset.about;
      delete stage.dataset.aboutTitle;
      window.clearTimeout(stepTimer);
      for (const step of aboutSteps) delete step.dataset.aboutStepState;
      // A Home pode ficar oculta (não desmontada) enquanto outra rota está aberta — o Next a
      // reaproveita na volta e este efeito roda de novo, recomeçando em IDLE_RIGHT. O estado do
      // React sobreviveria (ex.: IDLE_LEFT, com o loop da esquerda pausado → polvo parado à
      // esquerda sob a headline): volta ao inicial junto com a máquina de estados. Os clipes
      // de transição perdem o src acima e são carregados de novo.
      setState("IDLE_RIGHT");
      setSwimReady(false);
      setInkExitReady(false);
    };
  }, []);

  return (
    <>
      {/* véu de tinta: acima do degradê e abaixo do fluido (z 0, depois do .backdrop no DOM) */}
      <div ref={veilRef} className={styles.veil} aria-hidden="true" data-pt-backdrop>
        <div ref={veilFallbackRef} className={styles.veilFallback} data-motion={motion ? "on" : "off"} />
      </div>

      <div
        ref={rootRef}
        className={`${styles.visual} intro-fade`}
        data-state={state}
        data-motion={motion ? "on" : "off"}
        data-idle-right-ready={idleRightReady || undefined}
        data-swim-ready={swimReady || undefined}
        data-idle-left-ready={idleLeftReady || undefined}
        data-ink-exit-ready={inkExitReady || undefined}
        aria-hidden="true"
      >
        {/* next/image (fill) exige pai posicionado como absolute/relative/fixed */}
        <div className={styles.layers}>
          <Image
            src={stageClips.idleRight.poster}
            alt=""
            fill
            preload
            sizes="100vw"
            className={`${styles.layer} ${styles.posterRight}`}
          />
          <Image
            src={stageClips.swimLeft.poster}
            alt=""
            fill
            sizes="100vw"
            className={`${styles.layer} ${styles.posterLeft}`}
          />
          <video
            ref={idleRightRef}
            className={`${styles.layer} ${styles.idleRight}`}
            muted
            loop
            playsInline
            preload="none"
            disablePictureInPicture
          >
            <VideoSources sources={stageClips.idleRight.sources} />
          </video>
          <video
            ref={swimRef}
            className={`${styles.layer} ${styles.swimLeft}`}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
          />
          <video
            ref={idleLeftRef}
            className={`${styles.layer} ${styles.idleLeft}`}
            muted
            loop
            playsInline
            preload="none"
            disablePictureInPicture
          >
            <VideoSources sources={stageClips.idleLeft.sources} />
          </video>
          <video
            ref={inkExitRef}
            className={`${styles.layer} ${styles.inkExit}`}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
          />
        </div>
      </div>

      {/* acabamento da saída: cinza do portfólio ACIMA do vídeo (z 2, depois dele no DOM) */}
      <div ref={finishRef} className={styles.finish} aria-hidden="true" />
    </>
  );
}
