"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import {
  fluidDefaults,
  type FluidConfig,
  type FluidStats,
  type FluidStatus,
} from "@/components/effects/fluid/fluid.config";

const FluidCanvas = dynamic(
  () => import("@/components/effects/fluid/FluidCanvas").then((m) => m.FluidCanvas),
  { ssr: false },
);

/* ------------------------------------------------------------ controles */

type KeysOf<T> = { [K in keyof FluidConfig]: FluidConfig[K] extends T ? K : never }[keyof FluidConfig];

type Control =
  | { type: "color"; key: KeysOf<string>; label: string }
  | { type: "toggle"; key: KeysOf<boolean>; label: string }
  | { type: "range"; key: KeysOf<number>; label: string; min: number; max: number; step: number };

const groups: { title: string; controls: Control[] }[] = [
  {
    title: "Cor",
    controls: [
      { type: "color", key: "colorDeep", label: "Azul profundo (bordas)" },
      { type: "color", key: "colorMid", label: "Azul intermediário" },
      { type: "color", key: "colorLight", label: "Azul luminoso (núcleo)" },
      { type: "range", key: "opacity", label: "Opacidade", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "intensity", label: "Intensidade luminosa", min: 0, max: 2, step: 0.01 },
    ],
  },
  {
    title: "Glow",
    controls: [
      { type: "toggle", key: "bloom", label: "Bloom" },
      { type: "range", key: "bloomIntensity", label: "Intensidade do bloom", min: 0, max: 2, step: 0.01 },
      { type: "range", key: "bloomThreshold", label: "Limiar do bloom", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "bloomRadius", label: "Raio do bloom", min: 1, max: 8, step: 1 },
    ],
  },
  {
    title: "Injeção",
    controls: [
      { type: "range", key: "splatRadius", label: "Raio de injeção", min: 0.05, max: 2, step: 0.01 },
      { type: "range", key: "splatForce", label: "Força de injeção", min: 0, max: 20000, step: 100 },
      { type: "range", key: "pigment", label: "Pigmento por quadro", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "velocitySensitivity", label: "Sensibilidade à velocidade", min: 0.25, max: 3, step: 0.05 },
    ],
  },
  {
    title: "Dinâmica",
    controls: [
      { type: "range", key: "densityDissipation", label: "Dissipação de densidade", min: 0, max: 10, step: 0.05 },
      { type: "range", key: "velocityDissipation", label: "Dissipação de velocidade", min: 0, max: 10, step: 0.05 },
      { type: "range", key: "curl", label: "Turbulência / vorticidade", min: 0, max: 60, step: 1 },
      { type: "range", key: "pressure", label: "Pressão", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "pressureIterations", label: "Iterações de pressão", min: 1, max: 60, step: 1 },
      { type: "range", key: "viscosity", label: "Viscosidade", min: 0, max: 5, step: 0.05 },
    ],
  },
  {
    title: "Aparência",
    controls: [
      { type: "toggle", key: "shading", label: "Shading" },
      { type: "range", key: "shadingStrength", label: "Intensidade do shading", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "persistence", label: "Persistência da cauda", min: 0.25, max: 4, step: 0.05 },
    ],
  },
  {
    title: "Qualidade",
    controls: [
      { type: "range", key: "simResolution", label: "Resolução da simulação", min: 32, max: 256, step: 16 },
      { type: "range", key: "dyeResolution", label: "Resolução do pigmento", min: 256, max: 2048, step: 128 },
      { type: "range", key: "maxPixelRatio", label: "Pixel ratio máximo", min: 0.5, max: 2, step: 0.25 },
      { type: "toggle", key: "adaptiveQuality", label: "Qualidade adaptativa" },
    ],
  },
];

const statusLabel: Record<FluidStatus, string> = {
  idle: "iniciando",
  running: "ativo",
  sleeping: "em repouso (sem pigmento visível)",
  unsupported: "WebGL incompatível — fallback",
  "disabled-reduced-motion": "desativado: prefers-reduced-motion",
  "disabled-touch": "desativado: dispositivo de toque",
  "disabled-low-end": "desativado: hardware limitado",
  "context-lost": "contexto WebGL perdido",
  "duplicate-instance": "instância duplicada ignorada",
};

const qualityLabel = ["máxima", "alta", "média", "baixa"];

const heroGradient = "linear-gradient(to bottom, #396598 0%, #434186 53.846%, #143f6f 100%)";

const backgrounds = {
  escuro: { label: "Escuro de teste (#060B12)", css: "#060B12", video: false },
  hero: { label: "Hero (degradê do Figma)", css: heroGradient, video: false },
  heroVideo: { label: "Hero (degradê + vídeo em Screen)", css: heroGradient, video: true },
} as const;
type BackgroundKey = keyof typeof backgrounds;

/* ------------------------------------------------------------------ lab */

export function FluidLab() {
  const [config, setConfig] = useState<FluidConfig>(fluidDefaults);
  const [stats, setStats] = useState<FluidStats>({ fps: 0, qualityLevel: 0, status: "idle" });
  const [panelVisible, setPanelVisible] = useState(true);
  const [background, setBackground] = useState<BackgroundKey>("heroVideo");
  const [copied, setCopied] = useState(false);

  const update = useCallback(<K extends keyof FluidConfig>(key: K, value: FluidConfig[K]) => {
    setConfig((current) => ({ ...current, [key]: value }));
  }, []);

  const copyConfig = useCallback(async () => {
    await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [config]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "h" && !event.metaKey && !event.ctrlKey) {
        setPanelVisible((visible) => !visible);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const fadeSeconds =
    config.densityDissipation < 0.01
      ? "∞"
      : `${((2 + 6 * config.persistence) / config.densityDissipation).toFixed(1)} s`;

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: backgrounds[background].css }}>
      <FluidCanvas config={config} onStats={setStats} />

      {backgrounds[background].video ? (
        /* Mesma composição da Hero: vídeo acima do fluido, mesclado em Screen */
        <video
          className="pointer-events-none absolute inset-0 z-2 h-full w-full object-cover object-[70%_50%] mix-blend-screen"
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        >
          <source src="/assets/videos/hero/hero-polvo-1080.hevc.mp4" type='video/mp4; codecs="hvc1"' />
          <source src="/assets/videos/hero/hero-polvo-1080.vp9.webm" type='video/webm; codecs="vp9"' />
          <source src="/assets/videos/hero/hero-polvo-1080.h264.mp4" type="video/mp4" />
        </video>
      ) : null}

      {panelVisible ? (
        <aside
          aria-label="Controles do experimento"
          className="fixed right-4 top-4 z-10 max-h-[calc(100vh-2rem)] w-[300px] overflow-y-auto rounded-lg border border-white/10 bg-black/70 p-4 text-[11px] text-white/80 backdrop-blur-md"
        >
          <header className="mb-3 flex items-center justify-between">
            <h1 className="text-[12px] font-bold uppercase tracking-wider text-white">Fluid Lab</h1>
            <button
              type="button"
              onClick={() => setPanelVisible(false)}
              className="rounded border border-white/20 px-2 py-0.5 hover:bg-white/10"
            >
              Ocultar (H)
            </button>
          </header>

          <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded bg-white/5 p-2 font-mono">
            <dt className="text-white/50">FPS</dt>
            <dd className="text-white">{stats.fps || "—"}</dd>
            <dt className="text-white/50">Estado</dt>
            <dd>{statusLabel[stats.status]}</dd>
            <dt className="text-white/50">Qualidade</dt>
            <dd>{qualityLabel[stats.qualityLevel]}</dd>
            <dt className="text-white/50">Desaparece em</dt>
            <dd>≈ {fadeSeconds}</dd>
          </dl>

          <label className="mb-4 flex items-center justify-between gap-2">
            <span>Fundo (só no lab)</span>
            <select
              value={background}
              onChange={(e) => setBackground(e.target.value as BackgroundKey)}
              className="rounded border border-white/20 bg-black px-1 py-0.5"
            >
              {(Object.keys(backgrounds) as BackgroundKey[]).map((key) => (
                <option key={key} value={key}>
                  {backgrounds[key].label}
                </option>
              ))}
            </select>
          </label>

          {groups.map((group) => (
            <fieldset key={group.title} className="mb-4 border-t border-white/10 pt-3">
              <legend className="mb-2 pr-2 text-[10px] font-bold uppercase tracking-wider text-white/50">
                {group.title}
              </legend>
              <div className="flex flex-col gap-2.5">
                {group.controls.map((control) => (
                  <ControlRow key={control.key} control={control} config={config} update={update} />
                ))}
              </div>
            </fieldset>
          ))}

          <div className="flex gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setConfig(fluidDefaults)}
              className="flex-1 rounded border border-white/20 py-1.5 hover:bg-white/10"
            >
              Restaurar (JSON atual)
            </button>
            <button
              type="button"
              onClick={copyConfig}
              className="flex-1 rounded bg-white/90 py-1.5 font-bold text-black hover:bg-white"
            >
              {copied ? "Copiado!" : "Copiar JSON"}
            </button>
          </div>
        </aside>
      ) : (
        <button
          type="button"
          onClick={() => setPanelVisible(true)}
          className="fixed bottom-3 right-3 z-10 rounded px-2 py-1 text-[10px] text-white/0 transition-colors hover:text-white/60 focus-visible:text-white/60"
        >
          Mostrar painel (H)
        </button>
      )}
    </div>
  );
}

function ControlRow({
  control,
  config,
  update,
}: {
  control: Control;
  config: FluidConfig;
  update: <K extends keyof FluidConfig>(key: K, value: FluidConfig[K]) => void;
}) {
  const id = `fluid-${control.key}`;

  if (control.type === "toggle") {
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center justify-between">
        <span>{control.label}</span>
        <input
          id={id}
          type="checkbox"
          checked={config[control.key]}
          onChange={(e) => update(control.key, e.target.checked)}
          className="accent-[#4199EB]"
        />
      </label>
    );
  }

  if (control.type === "color") {
    return (
      <label htmlFor={id} className="flex items-center justify-between gap-2">
        <span>{control.label}</span>
        <span className="flex items-center gap-2 font-mono text-white/60">
          {config[control.key].toUpperCase()}
          <input
            id={id}
            type="color"
            value={config[control.key]}
            onChange={(e) => update(control.key, e.target.value)}
            className="h-6 w-10 cursor-pointer bg-transparent"
          />
        </span>
      </label>
    );
  }

  const value = config[control.key];
  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="flex justify-between">
        <span>{control.label}</span>
        <span className="font-mono text-white">{value}</span>
      </span>
      <input
        id={id}
        type="range"
        min={control.min}
        max={control.max}
        step={control.step}
        value={value}
        onChange={(e) => update(control.key, Number(e.target.value))}
        className="w-full accent-[#4199EB]"
      />
    </label>
  );
}
