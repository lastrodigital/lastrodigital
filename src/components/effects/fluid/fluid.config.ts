import settings from "./fluid.settings.json";

/**
 * Configuração da simulação de fluidos.
 *
 * Os valores de dinâmica partem dos usados em pcmp.jp (referência estética),
 * que por sua vez derivam de WebGL-Fluid-Simulation (Pavel Dobryakov, MIT).
 */

export interface FluidConfig {
  /* Cor — rampa por densidade: bordas → núcleo */
  colorDeep: string;
  colorMid: string;
  colorLight: string;
  /** Opacidade global do efeito (0–1). */
  opacity: number;
  /** Multiplicador de luminosidade da cor (0–2). */
  intensity: number;

  /* Glow */
  bloom: boolean;
  bloomIntensity: number;
  bloomThreshold: number;
  /** Raio do halo (níveis de blur, 1–8). */
  bloomRadius: number;

  /* Injeção (cursor) */
  /** Raio do splat (unidade do Pavel: % da tela). */
  splatRadius: number;
  /** Força aplicada à velocidade por unidade de deslocamento do cursor. */
  splatForce: number;
  /** Quantidade de pigmento injetada por quadro em movimento. */
  pigment: number;
  /** Expoente de resposta à velocidade do cursor. 1 = linear; >1 acentua movimentos rápidos. */
  velocitySensitivity: number;

  /* Dinâmica */
  densityDissipation: number;
  velocityDissipation: number;
  /** Confinamento de vorticidade — turbulência e redemoinhos. */
  curl: number;
  /** Fração da pressão mantida entre quadros (0–1). */
  pressure: number;
  pressureIterations: number;
  /** Difusão viscosa aproximada (0 = desligada). */
  viscosity: number;

  /* Aparência */
  shading: boolean;
  shadingStrength: number;
  /** Curva de alfa da cauda: >1 mantém o pigmento tênue visível por mais tempo. */
  persistence: number;

  /* Qualidade */
  simResolution: number;
  dyeResolution: number;
  maxPixelRatio: number;
  adaptiveQuality: boolean;
}

/** Valores-base do código. Os ajustes de direção de arte ficam em fluid.settings.json. */
const baseDefaults: FluidConfig = {
  colorDeep: "#103D73",
  colorMid: "#1765BD",
  colorLight: "#4199EB",
  opacity: 1,
  intensity: 1,

  bloom: true,
  bloomIntensity: 0.8,
  bloomThreshold: 0,
  bloomRadius: 3,

  splatRadius: 0.5,
  splatForce: 6000,
  pigment: 0.15,
  velocitySensitivity: 1,

  densityDissipation: 3.5,
  velocityDissipation: 2,
  curl: 10,
  pressure: 0.1,
  pressureIterations: 20,
  viscosity: 0,

  shading: true,
  shadingStrength: 1,
  persistence: 1,

  simResolution: 128,
  dyeResolution: 1440,
  maxPixelRatio: 1.5,
  adaptiveQuality: true,
};

/**
 * Aplica o JSON de ajustes (copiado do /lab/fluid) sobre os valores-base.
 * Chaves desconhecidas ou com tipo errado são ignoradas.
 */
function applySettings(base: FluidConfig, overrides: Record<string, unknown>): FluidConfig {
  const result: FluidConfig = { ...base };
  for (const key of Object.keys(base) as (keyof FluidConfig)[]) {
    const value = overrides[key];
    if (value !== undefined && typeof value === typeof base[key]) {
      (result as unknown as Record<string, unknown>)[key] = value;
    }
  }
  return result;
}

/** Configuração em uso no site: valores-base + fluid.settings.json. */
export const fluidDefaults: FluidConfig = applySettings(baseDefaults, settings);

/**
 * Níveis aplicados pela qualidade adaptativa (só reduzem, nunca aumentam
 * acima do que a configuração pede).
 */
export const qualityLevels = [
  { dye: Infinity, sim: Infinity, pixelRatio: Infinity, bloom: true },
  { dye: 1024, sim: 128, pixelRatio: 1.25, bloom: true },
  { dye: 768, sim: 96, pixelRatio: 1, bloom: true },
  { dye: 512, sim: 64, pixelRatio: 1, bloom: false },
] as const;

export type FluidStatus =
  | "idle"
  | "running"
  | "sleeping"
  | "unsupported"
  | "disabled-reduced-motion"
  | "disabled-touch"
  | "disabled-low-end"
  | "context-lost"
  | "duplicate-instance";

export interface FluidStats {
  fps: number;
  qualityLevel: number;
  status: FluidStatus;
}
