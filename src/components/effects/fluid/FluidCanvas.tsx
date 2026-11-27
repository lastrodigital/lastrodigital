"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { FluidEngine } from "./fluid-engine";
import { fluidDefaults, type FluidConfig, type FluidStats, type FluidStatus } from "./fluid.config";
import styles from "./FluidCanvas.module.css";

/**
 * Camada global de simulação de fluidos (WebGL).
 *
 * - Client-only: carregar com `next/dynamic(..., { ssr: false })`.
 * - Uma única instância por página (um único contexto WebGL).
 * - `pointer-events: none`: o cursor é lido por eventos em `window`.
 * - Desativada em toque, `prefers-reduced-motion`, hardware fraco e navegadores sem suporte;
 *   nesses casos nada é renderizado e o background da página permanece intacto.
 */

export interface FluidCanvasProps {
  config?: Partial<FluidConfig>;
  onStats?: (stats: FluidStats) => void;
  className?: string;
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const FINE_POINTER = "(hover: hover) and (pointer: fine)";

type Eligibility = "ok" | Extract<FluidStatus, `disabled-${string}`> | "idle";

function subscribeEligibility(onChange: () => void) {
  const queries = [window.matchMedia(REDUCED_MOTION), window.matchMedia(FINE_POINTER)];
  queries.forEach((q) => q.addEventListener("change", onChange));
  return () => queries.forEach((q) => q.removeEventListener("change", onChange));
}

function getEligibility(): Eligibility {
  if (window.matchMedia(REDUCED_MOTION).matches) return "disabled-reduced-motion";
  if (!window.matchMedia(FINE_POINTER).matches) return "disabled-touch";
  if ((navigator.hardwareConcurrency ?? 8) <= 2) return "disabled-low-end";
  return "ok";
}

let activeInstance: symbol | null = null;

export function FluidCanvas({ config, onStats, className }: FluidCanvasProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<FluidEngine | null>(null);
  const onStatsRef = useRef(onStats);
  const merged = useMemo<FluidConfig>(() => ({ ...fluidDefaults, ...config }), [config]);
  const configRef = useRef(merged);

  const eligibility = useSyncExternalStore<Eligibility>(
    subscribeEligibility,
    getEligibility,
    () => "idle",
  );

  useEffect(() => {
    onStatsRef.current = onStats;
  }, [onStats]);

  useEffect(() => {
    configRef.current = merged;
    engineRef.current?.setConfig(merged);
  }, [merged]);

  useEffect(() => {
    const root = rootRef.current;
    const report = (status: FluidStatus) => onStatsRef.current?.({ fps: 0, qualityLevel: 0, status });

    if (!root || eligibility === "idle") return;
    if (eligibility !== "ok") {
      report(eligibility);
      return;
    }
    if (activeInstance) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[fluid] Já existe uma instância de FluidCanvas montada; esta será ignorada.");
      }
      report("duplicate-instance");
      return;
    }

    // Canvas criado aqui (e não no JSX) para que cada montagem tenha um contexto WebGL novo.
    const canvas = document.createElement("canvas");
    canvas.className = styles.canvas;
    root.appendChild(canvas);

    let engine: FluidEngine;
    try {
      engine = new FluidEngine(canvas, configRef.current, {
        onStats: (stats) => onStatsRef.current?.(stats),
      });
    } catch (error) {
      canvas.remove();
      if (process.env.NODE_ENV !== "production") console.warn("[fluid]", error);
      report("unsupported");
      return;
    }

    const token = Symbol("fluid");
    activeInstance = token;
    engineRef.current = engine;

    let bounds = root.getBoundingClientRect();
    engine.setSize(bounds.width, bounds.height);
    const resizeObserver = new ResizeObserver(() => {
      bounds = root.getBoundingClientRect();
      engine.setSize(bounds.width, bounds.height);
    });
    resizeObserver.observe(root);

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      engine.pointerMove(event.clientX - bounds.left, event.clientY - bounds.top);
    };
    const onPointerLeave = () => engine.pointerLeave();
    const onVisibility = () => engine.setPaused(document.hidden);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    engine.setPaused(document.hidden);
    engine.start();

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      resizeObserver.disconnect();
      engine.dispose();
      canvas.remove();
      engineRef.current = null;
      if (activeInstance === token) activeInstance = null;
    };
  }, [eligibility]);

  return (
    <div
      ref={rootRef}
      className={className ? `${styles.root} ${className}` : styles.root}
      aria-hidden="true"
    />
  );
}
