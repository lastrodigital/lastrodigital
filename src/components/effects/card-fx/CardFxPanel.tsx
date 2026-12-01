"use client";

import { useEffect, useState } from "react";
import {
  cardFxDefaults,
  getCardFx,
  setCardFx,
  type CardFxConfig,
} from "./card-fx.config";

/**
 * Painel TEMPORÁRIO de refinamento das interações dos cards (direção de arte).
 * Só em desenvolvimento: carregado por PortfolioFx quando a URL tem `?fx`; fora do build
 * de produção. "Copiar JSON" → colar em card-fx.settings.json para tornar o ajuste padrão.
 * Atalho: H oculta/mostra.
 */

type Group = keyof CardFxConfig;

type Control<G extends Group> =
  | { type: "toggle"; key: keyof CardFxConfig[G]; label: string }
  | { type: "range"; key: keyof CardFxConfig[G]; label: string; min: number; max: number; step: number; unit?: string }
  | { type: "select"; key: keyof CardFxConfig[G]; label: string; options: { label: string; value: string }[] };

const easings = [
  { label: "final longo e suave (padrão)", value: "cubic-bezier(0.3, 0, 0.1, 1)" },
  { label: "ease-in-out suave", value: "cubic-bezier(0.45, 0, 0.25, 1)" },
  { label: "ease-in-out sine", value: "cubic-bezier(0.37, 0, 0.63, 1)" },
  { label: "ease-in-out cubic", value: "cubic-bezier(0.65, 0, 0.35, 1)" },
  { label: "ease-out expo", value: "cubic-bezier(0.16, 1, 0.3, 1)" },
  { label: "ease (CSS)", value: "ease" },
  { label: "linear", value: "linear" },
];

const groups: { [G in Group]: { title: string; controls: Control<G>[] } } = {
  ripple: {
    title: "Water Ripple",
    controls: [
      { type: "toggle", key: "enabled", label: "Ativo" },
      { type: "range", key: "amplitude", label: "Amplitude", min: 0, max: 0.04, step: 0.0005 },
      { type: "range", key: "frequency", label: "Frequência (ondas/largura)", min: 2, max: 40, step: 0.5 },
      { type: "range", key: "speed", label: "Velocidade de propagação", min: 0.02, max: 1.5, step: 0.01 },
      { type: "range", key: "duration", label: "Duração", min: 0.3, max: 8, step: 0.05, unit: "s" },
      { type: "range", key: "dissipation", label: "Dissipação", min: 0, max: 3, step: 0.05 },
      { type: "range", key: "train", label: "Trem de ondas (comprimentos)", min: 0.25, max: 8, step: 0.25 },
      { type: "range", key: "wakeIntensity", label: "Rastro — intensidade", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "wakeSpacing", label: "Rastro — espaçamento", min: 2, max: 60, step: 1, unit: "px" },
      { type: "range", key: "wakeLife", label: "Rastro — permanência", min: 0.2, max: 4, step: 0.05, unit: "s" },
      { type: "range", key: "secondaryIntensity", label: "Intensidade das secundárias", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "emitInterval", label: "Intervalo das secundárias", min: 40, max: 1000, step: 10, unit: "ms" },
      { type: "range", key: "emitDistance", label: "Distância mínima do cursor", min: 0, max: 200, step: 2, unit: "px" },
      { type: "range", key: "shading", label: "Luz na inclinação", min: 0, max: 0.5, step: 0.01 },
      { type: "range", key: "maxPixelRatio", label: "Pixel ratio máximo", min: 0.5, max: 3, step: 0.25 },
    ],
  },
  tilt: {
    title: "3D Tilt",
    controls: [
      { type: "toggle", key: "enabled", label: "Ativo" },
      { type: "range", key: "maxRotateX", label: "Rotação máxima X", min: 0, max: 15, step: 0.1, unit: "°" },
      { type: "range", key: "maxRotateY", label: "Rotação máxima Y", min: 0, max: 20, step: 0.1, unit: "°" },
      { type: "range", key: "perspective", label: "Perspective", min: 300, max: 3000, step: 50, unit: "px" },
      { type: "range", key: "scale", label: "Scale no hover", min: 1, max: 1.08, step: 0.001 },
      { type: "range", key: "response", label: "Suavização (resposta)", min: 16, max: 1500, step: 10, unit: "ms" },
      { type: "range", key: "returnTime", label: "Tempo de retorno", min: 16, max: 2500, step: 10, unit: "ms" },
      { type: "range", key: "variation", label: "Variação entre cards", min: 0, max: 0.5, step: 0.01 },
      { type: "toggle", key: "invert", label: "Inverter (lado do cursor se aproxima)" },
    ],
  },
  reveal: {
    title: "Viewport Reveal",
    controls: [
      { type: "toggle", key: "enabled", label: "Ativo" },
      { type: "range", key: "scale", label: "Scale inicial", min: 1, max: 1.4, step: 0.005 },
      { type: "range", key: "opacity", label: "Opacidade inicial", min: 0, max: 1, step: 0.01 },
      { type: "range", key: "blur", label: "Blur inicial", min: 0, max: 40, step: 1, unit: "px" },
      { type: "range", key: "duration", label: "Duração", min: 100, max: 3000, step: 50, unit: "ms" },
      { type: "range", key: "stagger", label: "Stagger", min: 0, max: 400, step: 5, unit: "ms" },
      { type: "range", key: "triggerAt", label: "Disparo (fração da tela, da base)", min: 0, max: 0.9, step: 0.01 },
      { type: "select", key: "easing", label: "Curva", options: easings },
      { type: "toggle", key: "replayOnReturn", label: "Repetir ao voltar à seção" },
    ],
  },
};

export function CardFxPanel({ onReplayReveal }: { onReplayReveal: () => void }) {
  const [config, setConfig] = useState<CardFxConfig>(getCardFx);
  const [visible, setVisible] = useState(true);
  const [copied, setCopied] = useState(false);

  const update = <G extends Group>(group: G, key: keyof CardFxConfig[G], value: unknown) => {
    const current = getCardFx();
    const next = { ...current, [group]: { ...current[group], [key]: value } };
    setCardFx(next);
    setConfig(next);
  };

  const restore = () => {
    setCardFx(cardFxDefaults);
    setConfig(cardFxDefaults);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, select, textarea")) return;
      if (event.key.toLowerCase() === "h" && !event.metaKey && !event.ctrlKey) setVisible((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!visible) {
    return (
      <button
        type="button"
        onClick={() => setVisible(true)}
        className="fixed bottom-3 left-3 z-30 rounded bg-black/70 px-2 py-1 text-[10px] text-white/70"
      >
        Painel dos cards (H)
      </button>
    );
  }

  return (
    <aside
      aria-label="Refinamento das interações dos cards (desenvolvimento)"
      data-lenis-prevent
      className="fixed left-4 top-4 z-30 max-h-[calc(100vh-2rem)] w-[300px] overflow-y-auto rounded-lg border border-white/10 bg-black/75 p-4 font-sans text-[11px] text-white/80 backdrop-blur-md"
    >
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-[12px] font-bold uppercase tracking-wider text-white">Cards — FX</h2>
        <button
          type="button"
          onClick={() => setVisible(false)}
          className="rounded border border-white/20 px-2 py-0.5 hover:bg-white/10"
        >
          Ocultar (H)
        </button>
      </header>

      {(Object.keys(groups) as Group[]).map((group) => (
        <fieldset key={group} className="mb-4 border-t border-white/10 pt-3">
          <legend className="mb-2 pr-2 text-[10px] font-bold uppercase tracking-wider text-white/50">
            {groups[group].title}
          </legend>
          <div className="flex flex-col gap-2.5">
            {(groups[group].controls as Control<typeof group>[]).map((control) => (
              <ControlRow
                key={String(control.key)}
                id={`cardfx-${group}-${String(control.key)}`}
                control={control}
                value={(config[group] as unknown as Record<string, unknown>)[control.key as string]}
                onChange={(value) => update(group, control.key, value)}
              />
            ))}
            {group === "reveal" ? (
              <button
                type="button"
                onClick={onReplayReveal}
                className="rounded border border-white/20 py-1 hover:bg-white/10"
              >
                Repetir entrada
              </button>
            ) : null}
          </div>
        </fieldset>
      ))}

      <div className="flex gap-2 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={restore}
          className="flex-1 rounded border border-white/20 py-1.5 hover:bg-white/10"
        >
          Restaurar padrão
        </button>
        <button
          type="button"
          onClick={copy}
          className="flex-1 rounded bg-white/90 py-1.5 font-bold text-black hover:bg-white"
        >
          {copied ? "Copiado!" : "Copiar JSON"}
        </button>
      </div>
    </aside>
  );
}

function ControlRow<G extends Group>({
  id,
  control,
  value,
  onChange,
}: {
  id: string;
  control: Control<G>;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  if (control.type === "toggle") {
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center justify-between">
        <span>{control.label}</span>
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="accent-[#4199EB]"
        />
      </label>
    );
  }

  if (control.type === "select") {
    return (
      <label htmlFor={id} className="flex flex-col gap-1">
        <span>{control.label}</span>
        <select
          id={id}
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          className="rounded border border-white/20 bg-black px-1 py-0.5"
        >
          {control.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="flex justify-between">
        <span>{control.label}</span>
        <span className="font-mono text-white">
          {String(value)}
          {control.unit ?? ""}
        </span>
      </span>
      <input
        id={id}
        type="range"
        min={control.min}
        max={control.max}
        step={control.step}
        value={Number(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#4199EB]"
      />
    </label>
  );
}
