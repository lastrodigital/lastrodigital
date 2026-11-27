"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { stageTiming as T } from "./stage.timing";
import { stageClips, type StageState, type VideoSource } from "./stage.videos";
import styles from "./HomeStage.module.css";

/**
 * Camada de vídeo do palco (fixa na viewport via sticky, mesclada em Screen sobre o
 * degradê + fluido). Nada aqui se desloca: o polvo muda de lugar só pelo conteúdo dos vídeos.
 *
 * Máquina de estados: IDLE_RIGHT → SYNC_RIGHT → SWIM_LEFT → IDLE_LEFT
 *
 *   IDLE_RIGHT  loop da Hero tocando a 1×.
 *   SYNC_RIGHT  o scroll começou: o loop continua visível e acelera suavemente (playbackRate)
 *               até a fase de conexão com o nado, sem saltar de posição. Se a conexão não
 *               couber em `maxSyncTime`, usa o fallback (fusão curta imediata).
 *               Voltar ao topo durante a sincronização a cancela sem mudança visual.
 *   SWIM_LEFT   o nado começa exatamente na pose de conexão; o tempo do vídeo persegue
 *               o progresso do scroll (suavização `scrubTau`, limitada a `maxCatchUpRate`,
 *               o que reconcilia sem saltos o progresso acumulado durante a sincronização).
 *   IDLE_LEFT   loop da esquerda (quando existir); senão o último quadro do nado fica congelado.
 *
 * O scroll nunca é bloqueado: os textos rolam nativamente; só o vídeo é controlado aqui.
 * Um único requestAnimationFrame roda enquanto há algo a animar e para sozinho.
 * Parâmetros em stage.timing.ts.
 */

const FRAME = 1 / 24;

type NavigatorWithConnection = Navigator & {
  connection?: { saveData?: boolean };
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
  const rootRef = useRef<HTMLDivElement>(null);
  const idleRightRef = useRef<HTMLVideoElement>(null);
  const swimRef = useRef<HTMLVideoElement>(null);
  const idleLeftRef = useRef<HTMLVideoElement>(null);

  const [state, setState] = useState<StageState>("IDLE_RIGHT");
  const [motion, setMotion] = useState(false);
  const [idleRightReady, setIdleRightReady] = useState(false);
  const [swimReady, setSwimReady] = useState(false);
  const [idleLeftReady, setIdleLeftReady] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const stage = root?.parentElement;
    const idleRight = idleRightRef.current;
    const swim = swimRef.current;
    const idleLeft = idleLeftRef.current;
    if (!root || !stage || !idleRight || !swim) return;

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as NavigatorWithConnection).connection?.saveData === true;
    const motionAllowed = () => !reducedQuery.matches && !saveData;
    const connection = stageClips.idleRight.connectionTime;

    let current: StageState = "IDLE_RIGHT";
    let duration = 0; // duração do nado (s), conhecida quando o vídeo estiver pronto
    let target = 0; // tempo do nado pedido pelo scroll (s)
    let shown = 0; // tempo do nado exibido (s)
    let raf = 0;
    let lastTs = 0;
    let pauseTimer = 0;
    let swimUrl: string | null = null;
    let disposed = false;
    const abort = new AbortController();

    // sincronização
    let syncStartTs = 0;
    let lastRemaining = Infinity;
    let rate = 1;

    /* ---------- utilidades ---------- */

    const progress = () => {
      const rect = stage.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      if (distance <= 0) return 0;
      return Math.min(1, Math.max(0, -rect.top / distance));
    };

    const loopPeriod = () => idleRight.duration || 99 / 24;

    /** distância temporal (s de vídeo, sempre para frente) até a fase de conexão */
    const remainingToConnection = () => {
      const period = loopPeriod();
      const r = (connection - idleRight.currentTime) % period;
      return r < 0 ? r + period : r;
    };

    const atConnection = (r: number) =>
      r <= T.connectionTolerance || r >= loopPeriod() - T.connectionTolerance;

    /** cabe no tempo máximo? (estimativa conservadora, considerando as rampas) */
    const syncFeasible = (r: number) =>
      r <= T.maxSyncTime * (1 + (T.maxPlaybackRate - 1) * 0.75);

    const setRate = (value: number) => {
      rate = value;
      if (Math.abs(idleRight.playbackRate - value) > 0.005) idleRight.playbackRate = value;
    };

    const play = (video: HTMLVideoElement | null) => {
      if (!video || document.hidden || !motionAllowed()) return;
      video.play().catch(() => {
        /* autoplay bloqueado: o poster continua visível */
      });
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    /* ---------- transições de estado ---------- */

    const enter = (next: StageState, fadeMs: number) => {
      if (next === current) return;
      const previous = current;
      current = next;
      root.style.setProperty("--stage-crossfade", `${fadeMs}ms`);
      setState(next);
      window.clearTimeout(pauseTimer);

      switch (next) {
        case "IDLE_RIGHT":
          // volta do nado: reaparece na pose equivalente ao início do nado
          if (previous === "SWIM_LEFT" || previous === "IDLE_LEFT") {
            setRate(1);
            idleRight.currentTime = connection;
          }
          play(idleRight);
          idleLeft?.pause();
          break;
        case "SYNC_RIGHT":
          syncStartTs = performance.now();
          lastRemaining = remainingToConnection();
          play(idleRight);
          break;
        case "SWIM_LEFT":
          idleLeft?.pause();
          break;
        case "IDLE_LEFT":
          if (idleLeft) {
            idleLeft.currentTime = 0;
            play(idleLeft);
          }
          break;
      }

      // vídeos que saíram de cena param depois da troca de opacidade
      pauseTimer = window.setTimeout(() => {
        if (current !== "IDLE_RIGHT" && current !== "SYNC_RIGHT") {
          idleRight.pause();
          setRate(1);
        }
        if (current !== "IDLE_LEFT") idleLeft?.pause();
      }, fadeMs + 60);
    };

    /** inicia o nado na pose de conexão */
    const connect = (fadeMs: number) => {
      shown = 0;
      if (swim.currentTime !== 0) swim.currentTime = 0;
      enter("SWIM_LEFT", fadeMs);
    };

    /** o scroll saiu do topo: decide entre conexão imediata, sincronização ou fallback */
    const beginTransition = () => {
      const r = remainingToConnection();
      if (atConnection(r)) connect(T.residualCrossfadeMs);
      else if (syncFeasible(r)) enter("SYNC_RIGHT", T.residualCrossfadeMs);
      else connect(T.fallbackCrossfadeMs);
    };

    /* ---------- laço de animação ---------- */

    const tickSync = (ts: number) => {
      if (target <= 0) {
        // voltou ao topo durante a sincronização: cancela, sem mudança visual
        enter("IDLE_RIGHT", 0);
        return;
      }
      const r = remainingToConnection();
      const passed = r > lastRemaining + loopPeriod() / 2; // cruzou a conexão entre dois quadros
      if (atConnection(r) || passed) {
        setRate(1);
        connect(T.residualCrossfadeMs);
        return;
      }
      lastRemaining = r;

      const elapsed = (ts - syncStartTs) / 1000;
      const budget = Math.max(0.15, T.maxSyncTime - elapsed);
      const needed = Math.min(T.maxPlaybackRate, Math.max(1, (r / budget) * 1.15));
      const accel = T.easing(Math.min(1, elapsed / T.accelTime));
      const decel = r < T.decelWindow ? T.easing(r / T.decelWindow) : 1;
      setRate(1 + (needed - 1) * Math.min(accel, decel));
    };

    const tickSwim = (dt: number, p: number) => {
      const k = 1 - Math.exp(-dt / T.scrubTau);
      const maxStep = T.maxCatchUpRate * dt;
      shown += Math.max(-maxStep, Math.min(maxStep, (target - shown) * k));
      if (Math.abs(target - shown) < 0.002) shown = target;

      if (!swim.seeking && Math.abs(swim.currentTime - shown) > FRAME / 2) {
        swim.currentTime = Math.min(shown, duration - 0.001);
      }

      if (target <= 0 && shown < FRAME / 2) {
        enter("IDLE_RIGHT", T.residualCrossfadeMs);
      } else if (idleLeft && current === "SWIM_LEFT" && p >= 0.999 && shown >= duration - FRAME) {
        enter("IDLE_LEFT", T.fallbackCrossfadeMs);
      } else if (current === "IDLE_LEFT" && shown < duration - FRAME) {
        enter("SWIM_LEFT", T.fallbackCrossfadeMs);
      }
    };

    const tick = (ts: number) => {
      raf = 0;
      const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;
      const p = progress();

      if (current === "IDLE_RIGHT") {
        if (target > 0 && duration > 0) beginTransition();
        else if (rate !== 1) {
          // devolve o loop a 1× suavemente (ex.: sincronização cancelada)
          const next = rate + (1 - rate) * (1 - Math.exp(-dt / 0.15));
          setRate(Math.abs(next - 1) < 0.01 ? 1 : next);
        }
      }
      if (current === "SYNC_RIGHT") tickSync(ts);
      if (current === "SWIM_LEFT" || current === "IDLE_LEFT") tickSwim(dt, p);

      const busy =
        current === "SYNC_RIGHT" ||
        ((current === "SWIM_LEFT" || current === "IDLE_LEFT") && (shown !== target || swim.seeking)) ||
        (current === "IDLE_RIGHT" && (rate !== 1 || (target > 0 && duration > 0)));

      if (busy) raf = requestAnimationFrame(tick);
      else lastTs = 0;
    };

    const update = () => {
      const p = progress();
      if (!motionAllowed()) {
        target = 0;
        const next: StageState = p < 0.5 ? "IDLE_RIGHT" : "IDLE_LEFT";
        enter(next, T.fallbackCrossfadeMs);
        return;
      }
      target = p * duration;
      kick();
    };

    /* ---------- preparação do nado (download completo → seek instantâneo) ---------- */

    const prepareSwim = async () => {
      const url = pickSource(swim, stageClips.swimLeft.sources);
      if (!url || swimUrl || disposed) return;
      try {
        const response = await fetch(url, { signal: abort.signal });
        const blob = await response.blob();
        if (disposed) return;
        swimUrl = URL.createObjectURL(blob);
        swim.src = swimUrl;
      } catch {
        if (disposed) return;
        swim.src = url; // fallback: streaming normal
      }
      swim.load();
    };

    const onSwimLoaded = () => {
      duration = swim.duration || 0;
      swim.currentTime = 0;
      setSwimReady(true);
      if (idleLeft && stageClips.idleLeft) idleLeft.load();
      update();
    };

    const onIdleRightPlaying = () => {
      setIdleRightReady(true);
      void prepareSwim();
    };

    const onIdleLeftPlaying = () => setIdleLeftReady(true);

    const onVisibility = () => {
      if (document.hidden) {
        // aba oculta no meio da sincronização: conecta direto (ninguém está vendo)
        if (current === "SYNC_RIGHT") {
          setRate(1);
          connect(0);
        }
        idleRight.pause();
        idleLeft?.pause();
      } else if (current === "IDLE_RIGHT") play(idleRight);
      else if (current === "IDLE_LEFT") play(idleLeft);
    };

    const onMotionChange = () => {
      const allowed = motionAllowed();
      setMotion(allowed);
      if (allowed) {
        if (current === "IDLE_RIGHT") play(idleRight);
      } else {
        idleRight.pause();
        idleLeft?.pause();
        setRate(1);
      }
      update();
    };

    setMotion(motionAllowed());
    idleRight.addEventListener("playing", onIdleRightPlaying);
    swim.addEventListener("loadeddata", onSwimLoaded);
    idleLeft?.addEventListener("playing", onIdleLeftPlaying);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    document.addEventListener("visibilitychange", onVisibility);
    reducedQuery.addEventListener("change", onMotionChange);

    play(idleRight);
    update();

    return () => {
      disposed = true;
      abort.abort();
      cancelAnimationFrame(raf);
      window.clearTimeout(pauseTimer);
      idleRight.removeEventListener("playing", onIdleRightPlaying);
      swim.removeEventListener("loadeddata", onSwimLoaded);
      idleLeft?.removeEventListener("playing", onIdleLeftPlaying);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedQuery.removeEventListener("change", onMotionChange);
      idleRight.pause();
      idleRight.playbackRate = 1;
      idleLeft?.pause();
      swim.removeAttribute("src");
      swim.load();
      if (swimUrl) URL.revokeObjectURL(swimUrl);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={styles.visual}
      data-state={state}
      data-motion={motion ? "on" : "off"}
      data-idle-right-ready={idleRightReady || undefined}
      data-swim-ready={swimReady || undefined}
      data-idle-left-ready={idleLeftReady || undefined}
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
        {stageClips.idleLeft ? (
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
        ) : null}
      </div>
    </div>
  );
}
