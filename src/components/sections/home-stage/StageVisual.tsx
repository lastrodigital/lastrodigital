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
 * Regra única: o usuário controla só o scroll do conteúdo; o CONTEÚDO controla os vídeos.
 *   - Em cada seção o polvo fica no loop (sempre em movimento, mesmo durante o scroll).
 *   - Quando o conteúdo da seção ([data-stage-content]: texto da Hero, box do Sobre) sai da
 *     viewport (ou quase — `contentExitRatio`), a transição toca sozinha, a 1×, e emenda no
 *     próximo loop. Se o conteúdo volta à tela (`contentReturnRatio`), a transição reverte de
 *     onde estiver e volta ao loop anterior.
 *
 *   IDLE_*     loop tocando a 1× (Hero à direita / Sobre à esquerda).
 *   SYNC_*     a transição foi pedida: o loop continua visível e acelera suavemente
 *              (playbackRate) até a sua fase de conexão, sem saltar de posição. Se a conexão
 *              não couber em `maxSyncTime`, usa o fallback (fusão curta imediata). Se o pedido
 *              for desfeito durante a sincronização, ela é cancelada sem mudança visual.
 *   SWIM_LEFT  transições: para frente, reprodução nativa (playbackRate 1×, ou `hurryRate`
 *   INK_EXIT   quando há duas etapas pendentes); para trás, quadro a quadro (seek) a 1×.
 *   PORTFOLIO  tela preta; vídeos pausados e camada de vídeo oculta.
 *
 * As duas transições usam as MESMAS rotinas (Loop/Scrub abaixo); só mudam os vídeos e o
 * conteúdo que as dispara. Durante INK_EXIT o véu de tinta acompanha o quadro EXIBIDO do vídeo.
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
/** último quadro do clipe ink-exit (preto absoluto) */
const INK_LAST_FRAME = 106;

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
    const stage = root?.parentElement;
    const contents = stage ? [...stage.querySelectorAll<HTMLElement>("[data-stage-content]")] : [];
    const idleRightVideo = idleRightRef.current;
    const swimVideo = swimRef.current;
    const idleLeftVideo = idleLeftRef.current;
    const inkExitVideo = inkExitRef.current;
    if (
      !root || !veilRoot || !veilFallback || !stage || contents.length < 2 ||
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
    let swimP = 0; // 1 = conteúdo da Hero fora da viewport (pede o nado)
    let exitP = 0; // 1 = conteúdo do Sobre fora da viewport (pede a saída)
    const passed = contents.map(() => false); // histerese por conteúdo
    let nativePlay = true; // reprodução nativa disponível (senão, quadro a quadro)
    let raf = 0;
    let lastTs = 0;
    let pauseTimer = 0;
    let disposed = false;
    let swimSnapped = false;
    let exitSnapped = false;
    const abort = new AbortController();

    // véu de tinta (carregado sob demanda)
    let veil: InkVeil | null = null;
    let veilCanvas: HTMLCanvasElement | null = null;
    let veilLoading = false;
    let veilFailed = false;
    let fluidPresence = "";
    let fallbackOpacity = "";

    /* ---------- medidas ---------- */

    const measure = () => {
      const vh = window.innerHeight;
      const out = vh * T.contentExitRatio;
      const back = vh * (T.contentExitRatio + T.contentReturnRatio);
      contents.forEach((el, i) => {
        const bottom = el.getBoundingClientRect().bottom;
        if (!passed[i] && bottom <= out) passed[i] = true;
        else if (passed[i] && bottom > back) passed[i] = false;
      });
      swimP = passed[0] ? 1 : 0;
      exitP = passed[0] && passed[1] ? 1 : 0;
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
      if (current === "PORTFOLIO") return INK_LAST_FRAME;
      if (current === "INK_EXIT") return exit.shown * FPS;
      // vídeo de saída ainda não carregado: o escurecimento segue o scroll (fallback)
      if (exit.duration === 0 && exitP > 0) return exitP * INK_LAST_FRAME;
      return 0;
    };

    /** véu + escurecimento + intensidade do rastro do mouse, a partir do quadro atual */
    const applyInk = () => {
      let halo = 0;
      let dark = 0;
      let full = false;
      let frame = 0;
      if (motionAllowed()) {
        frame = inkFrame();
        halo = smoothstep(INK.haloRamp[0], INK.haloRamp[1], frame);
        dark = smoothstep(INK.darkRamp[0], INK.darkRamp[1], frame);
        full = frame >= INK.fullCover;
      } else if (current === "PORTFOLIO") {
        full = true;
      }

      const coverage = full ? 1 : Math.max(halo * 0.6, dark);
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

    const scrubBusy = (scrub: Scrub) => scrub.shown !== scrub.target || scrub.video.seeking;

    const tick = (ts: number) => {
      raf = 0;
      const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;

      // duas etapas pendentes (ex.: chegou direto ao portfólio): a etapa intermediária acelera
      const swimRate = T.swimPlaybackRate * (swim.target > 0 && exit.target > 0 ? T.hurryRate : 1);
      const exitRate = T.exitPlaybackRate * (exit.target === 0 && swim.target === 0 ? T.hurryRate : 1);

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
          tickScrub(exit, dt, exitRate);
          if (exit.target <= 0 && exit.shown < FRAME / 2) {
            enter("IDLE_LEFT", T.residualCrossfadeMs);
          } else if (exitP >= 0.999 && exit.shown >= exit.duration - FRAME) {
            enter("PORTFOLIO", T.fallbackCrossfadeMs);
          }
          applyInk();
          break;
        case "PORTFOLIO":
          tickScrub(exit, dt, exitRate);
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

      if (busy) raf = requestAnimationFrame(tick);
      else lastTs = 0;
    };

    /** carregou já no meio da página: posiciona sem animar o caminho até ali */
    const snapIfNeeded = () => {
      if (!swimSnapped) {
        // já está além do nado: assume a pose da esquerda (poster) sem esperar o vídeo
        if (swimP >= 0.999 && current === "IDLE_RIGHT") {
          enter("IDLE_LEFT", 0);
          void prepareScrub(swim); // a fila de carregamento não depende mais do loop da Hero
        }
        if (swim.duration > 0) {
          swimSnapped = true;
          if (swimP >= 0.999 && current === "IDLE_LEFT") {
            swim.shown = swim.target;
            seekScrub(swim, swim.duration - 0.001);
          }
        }
      }
      if (!exitSnapped && exit.duration > 0) {
        exitSnapped = true;
        if (exitP > 0.02 && current === "IDLE_LEFT") {
          exit.shown = exit.target;
          seekScrub(exit, Math.min(exit.target, exit.duration - 0.001));
          enter(exitP >= 0.999 ? "PORTFOLIO" : "INK_EXIT", 0);
        }
      }
    };

    const update = () => {
      measure();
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
      exit.duration = exit.video.duration || 0;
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
      delete stage.dataset.stage;
    };
  }, []);

  return (
    <>
      {/* véu de tinta: acima do degradê e abaixo do fluido (z 0, depois do .backdrop no DOM) */}
      <div ref={veilRef} className={styles.veil} aria-hidden="true">
        <div ref={veilFallbackRef} className={styles.veilFallback} data-motion={motion ? "on" : "off"} />
      </div>

      <div
        ref={rootRef}
        className={styles.visual}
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
    </>
  );
}
