/*
 * FluidEngine — simulação de fluidos (Navier–Stokes, grade euleriana) na GPU via WebGL.
 *
 * Adaptado de WebGL-Fluid-Simulation — Copyright (c) 2017 Pavel Dobryakov — MIT License.
 * https://github.com/PavelDoGreat/WebGL-Fluid-Simulation
 * Texto completo da licença em ./LICENSE-WebGL-Fluid-Simulation
 *
 * Modificações Lastro Digital:
 * - port para TypeScript como classe isolada (sem estado global), configurável em tempo real;
 * - pigmento como densidade escalar + shader de exibição próprio (ver shaders.ts);
 * - injeção por movimento com sensibilidade à velocidade e interpolação do traço;
 * - viscosidade aproximada;
 * - gestão de recursos (sem vazamentos em resize), perda/restauração de contexto,
 *   pausa, suspensão quando ocioso, qualidade adaptativa e descarte completo.
 */

import {
  advectionFragment,
  baseVertex,
  bloomBlurFragment,
  bloomFinalFragment,
  bloomPrefilterFragment,
  clearFragment,
  copyFragment,
  curlFragment,
  displayFragment,
  divergenceFragment,
  gradientSubtractFragment,
  pressureFragment,
  splatFragment,
  viscosityFragment,
  vorticityFragment,
} from "./shaders";
import {
  qualityLevels,
  type FluidConfig,
  type FluidStats,
  type FluidStatus,
} from "./fluid.config";

type GL = WebGLRenderingContext | WebGL2RenderingContext;

interface TextureFormat {
  internalFormat: number;
  format: number;
}

interface Capabilities {
  isWebGL2: boolean;
  halfFloatType: number;
  formatRGBA: TextureFormat;
  formatRG: TextureFormat;
  formatR: TextureFormat;
  linearFiltering: boolean;
}

interface FBO {
  texture: WebGLTexture;
  fbo: WebGLFramebuffer;
  width: number;
  height: number;
  texelSizeX: number;
  texelSizeY: number;
}

interface DoubleFBO {
  width: number;
  height: number;
  texelSizeX: number;
  texelSizeY: number;
  read: FBO;
  write: FBO;
}

interface Program {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation>;
}

export class FluidUnsupportedError extends Error {}

const BLOOM_RESOLUTION = 256;
const BLOOM_SOFT_KNEE = 0.7;
const SPEED_REFERENCE = 0.005; // deslocamento (uv/quadro) considerado "médio"
const MAX_SUBSTEPS = 10;
const LOW_FPS = 45;
const STATS_INTERVAL = 500;

export interface FluidEngineOptions {
  onStats?: (stats: FluidStats) => void;
}

export class FluidEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: GL;
  private readonly caps: Capabilities;
  private config: FluidConfig;
  private readonly onStats?: (stats: FluidStats) => void;

  /* recursos GL */
  private textures = new Set<WebGLTexture>();
  private framebuffers = new Set<WebGLFramebuffer>();
  private programs: Program[] = [];
  private shaders: WebGLShader[] = [];
  private buffers: WebGLBuffer[] = [];
  private vertexShader!: WebGLShader;
  private displayVariants = new Map<string, Program>();
  private p!: Record<
    | "copy"
    | "clear"
    | "splat"
    | "advection"
    | "divergence"
    | "curl"
    | "vorticity"
    | "viscosity"
    | "pressure"
    | "gradientSubtract"
    | "bloomPrefilter"
    | "bloomBlur"
    | "bloomFinal",
    Program
  >;

  private dye: DoubleFBO | null = null;
  private velocity: DoubleFBO | null = null;
  private divergence: FBO | null = null;
  private curl: FBO | null = null;
  private pressure: DoubleFBO | null = null;
  private bloom: FBO | null = null;
  private bloomChain: FBO[] = [];

  /* estado */
  private raf = 0;
  private running = false;
  private paused = false;
  private contextLost = false;
  private disposed = false;
  private lastTime = 0;
  private lastInputTime = 0;
  private status: FluidStatus = "idle";
  private colors = { deep: [0, 0, 0], mid: [0, 0, 0], light: [0, 0, 0] };
  private appliedRes = { sim: 0, dye: 0, pixelRatio: 0, bloomRadius: 0 };
  private cssSize = { width: 1, height: 1 };
  private sizeDirty = true;

  /* cursor */
  private pointer = { x: 0, y: 0, prevX: 0, prevY: 0, hasPrev: false, moved: false };

  /* desempenho */
  private qualityLevel = 0;
  private frameCount = 0;
  private fpsWindowStart = 0;
  private fps = 0;
  private lowFpsWindows = 0;
  private warmupUntil = 0;
  private lastStatsEmit = 0;

  constructor(canvas: HTMLCanvasElement, config: FluidConfig, options: FluidEngineOptions = {}) {
    this.canvas = canvas;
    this.config = config;
    this.onStats = options.onStats;

    const { gl, caps } = createContext(canvas);
    this.gl = gl;
    this.caps = caps;
    this.updateColors();

    canvas.addEventListener("webglcontextlost", this.handleContextLost, false);
    canvas.addEventListener("webglcontextrestored", this.handleContextRestored, false);

    this.createResources();
  }

  /* ---------------------------------------------------------------- API */

  /** Lido a cada quadro; mudanças de resolução são aplicadas no próximo quadro. */
  setConfig(config: FluidConfig) {
    this.config = config;
    this.updateColors();
  }

  setSize(width: number, height: number) {
    this.cssSize = { width: Math.max(1, width), height: Math.max(1, height) };
    this.sizeDirty = true;
    this.wake();
  }

  /** Coordenadas em px CSS relativas ao canvas. */
  pointerMove(x: number, y: number) {
    const p = this.pointer;
    if (!p.hasPrev) {
      p.prevX = x;
      p.prevY = y;
      p.x = x;
      p.y = y;
      p.hasPrev = true;
      return;
    }
    p.x = x;
    p.y = y;
    p.moved = true;
    this.lastInputTime = performance.now();
    this.wake();
  }

  pointerLeave() {
    this.pointer.hasPrev = false;
    this.pointer.moved = false;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) this.stopLoop();
    else this.wake();
  }

  start() {
    this.lastInputTime = performance.now();
    this.wake();
  }

  getStats(): FluidStats {
    return { fps: this.fps, qualityLevel: this.qualityLevel, status: this.status };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored);
    if (!this.contextLost) this.deleteResources();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  /* ------------------------------------------------------------ ciclo */

  private wake() {
    if (this.disposed || this.paused || this.contextLost || this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.fpsWindowStart = this.lastTime;
    this.frameCount = 0;
    this.warmupUntil = this.lastTime + 1500;
    this.setStatus("running");
    this.raf = requestAnimationFrame(this.frame);
  }

  private stopLoop() {
    cancelAnimationFrame(this.raf);
    this.running = false;
  }

  private frame = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);

    const dt = Math.min((now - this.lastTime) / 1000, 1 / 60);
    this.lastTime = now;

    this.trackPerformance(now);
    this.applyResolution();
    this.applyInput();
    this.step(dt);
    this.render();

    if (now - this.lastInputTime > this.idleTimeout()) this.sleep();
  };

  /** Tempo até o pigmento ficar invisível (< 1/255) após o último input. */
  private idleTimeout() {
    const k = this.config.densityDissipation;
    if (k < 0.01) return Infinity;
    const seconds = (2 + 6 * this.config.persistence) / k + 0.5;
    return Math.min(seconds, 120) * 1000;
  }

  private sleep() {
    this.stopLoop();
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.fps = 0;
    this.setStatus("sleeping");
  }

  private setStatus(status: FluidStatus) {
    if (this.status === status) return;
    this.status = status;
    this.onStats?.(this.getStats());
  }

  private trackPerformance(now: number) {
    this.frameCount++;
    const elapsed = now - this.fpsWindowStart;
    if (elapsed >= 1000) {
      this.fps = Math.round((this.frameCount * 1000) / elapsed);
      this.frameCount = 0;
      this.fpsWindowStart = now;

      if (this.config.adaptiveQuality && now > this.warmupUntil) {
        this.lowFpsWindows = this.fps < LOW_FPS ? this.lowFpsWindows + 1 : 0;
        if (this.lowFpsWindows >= 2 && this.qualityLevel < qualityLevels.length - 1) {
          this.qualityLevel++;
          this.lowFpsWindows = 0;
          this.warmupUntil = now + 1500;
        }
      }
    }
    if (now - this.lastStatsEmit >= STATS_INTERVAL) {
      this.lastStatsEmit = now;
      this.onStats?.(this.getStats());
    }
  }

  /* ------------------------------------------------- contexto/recursos */

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    this.stopLoop();
    // os objetos GL já são inválidos: apenas descarta referências
    this.textures.clear();
    this.framebuffers.clear();
    this.programs = [];
    this.shaders = [];
    this.buffers = [];
    this.displayVariants.clear();
    this.dye = this.velocity = this.pressure = null;
    this.divergence = this.curl = this.bloom = null;
    this.bloomChain = [];
    this.setStatus("context-lost");
  };

  private handleContextRestored = () => {
    if (this.disposed) return;
    this.contextLost = false;
    this.appliedRes = { sim: 0, dye: 0, pixelRatio: 0, bloomRadius: 0 };
    this.sizeDirty = true;
    this.createResources();
    this.wake();
  };

  private createResources() {
    const gl = this.gl;
    this.vertexShader = this.compile(gl.VERTEX_SHADER, baseVertex);
    const manual = this.caps.linearFiltering ? [] : ["MANUAL_FILTERING"];
    this.p = {
      copy: this.program(copyFragment),
      clear: this.program(clearFragment),
      splat: this.program(splatFragment),
      advection: this.program(advectionFragment, manual),
      divergence: this.program(divergenceFragment),
      curl: this.program(curlFragment),
      vorticity: this.program(vorticityFragment),
      viscosity: this.program(viscosityFragment),
      pressure: this.program(pressureFragment),
      gradientSubtract: this.program(gradientSubtractFragment),
      bloomPrefilter: this.program(bloomPrefilterFragment),
      bloomBlur: this.program(bloomBlurFragment),
      bloomFinal: this.program(bloomFinalFragment),
    };

    const buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
    const indices = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    this.buffers.push(buffer, indices);
  }

  private deleteResources() {
    const gl = this.gl;
    this.framebuffers.forEach((f) => gl.deleteFramebuffer(f));
    this.textures.forEach((t) => gl.deleteTexture(t));
    this.programs.forEach((p) => gl.deleteProgram(p.program));
    this.shaders.forEach((s) => gl.deleteShader(s));
    this.buffers.forEach((b) => gl.deleteBuffer(b));
    this.framebuffers.clear();
    this.textures.clear();
    this.programs = [];
    this.shaders = [];
    this.buffers = [];
    this.displayVariants.clear();
  }

  private compile(type: number, source: string, keywords: string[] = []) {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, keywords.map((k) => `#define ${k}\n`).join("") + source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error("[fluid] shader:", gl.getShaderInfoLog(shader));
    }
    this.shaders.push(shader);
    return shader;
  }

  private program(fragmentSource: string, keywords: string[] = []): Program {
    const gl = this.gl;
    const fragment = this.compile(gl.FRAGMENT_SHADER, fragmentSource, keywords);
    const program = gl.createProgram()!;
    gl.attachShader(program, this.vertexShader);
    gl.attachShader(program, fragment);
    gl.bindAttribLocation(program, 0, "aPosition");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      console.error("[fluid] program:", gl.getProgramInfoLog(program));
    }
    const uniforms: Record<string, WebGLUniformLocation> = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (!info) continue;
      const location = gl.getUniformLocation(program, info.name);
      if (location) uniforms[info.name] = location;
    }
    const result = { program, uniforms };
    this.programs.push(result);
    return result;
  }

  private displayProgram(shading: boolean, bloom: boolean) {
    const key = `${shading ? "S" : ""}${bloom ? "B" : ""}`;
    let program = this.displayVariants.get(key);
    if (!program) {
      const keywords = [...(shading ? ["SHADING"] : []), ...(bloom ? ["BLOOM"] : [])];
      program = this.program(displayFragment, keywords);
      this.displayVariants.set(key, program);
    }
    return program;
  }

  /* --------------------------------------------------- framebuffers */

  private effective() {
    const level = qualityLevels[this.qualityLevel];
    const c = this.config;
    const devicePixelRatio = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
    const linear = this.caps.linearFiltering;
    return {
      sim: Math.min(c.simResolution, level.sim),
      dye: linear ? Math.min(c.dyeResolution, level.dye) : Math.min(512, c.dyeResolution),
      pixelRatio: Math.min(devicePixelRatio, c.maxPixelRatio, level.pixelRatio),
      bloom: c.bloom && level.bloom && linear,
      shading: c.shading && linear,
    };
  }

  private applyResolution() {
    const e = this.effective();
    let resized = false;

    if (this.sizeDirty || e.pixelRatio !== this.appliedRes.pixelRatio) {
      const width = Math.max(1, Math.floor(this.cssSize.width * e.pixelRatio));
      const height = Math.max(1, Math.floor(this.cssSize.height * e.pixelRatio));
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
        resized = true;
      }
      this.sizeDirty = false;
      this.appliedRes.pixelRatio = e.pixelRatio;
    }

    if (resized || e.sim !== this.appliedRes.sim || e.dye !== this.appliedRes.dye || !this.dye) {
      this.initFramebuffers(e.sim, e.dye);
      this.appliedRes.sim = e.sim;
      this.appliedRes.dye = e.dye;
      this.appliedRes.bloomRadius = 0;
    }

    const bloomRadius = Math.round(this.config.bloomRadius);
    if (bloomRadius !== this.appliedRes.bloomRadius) {
      this.initBloom(bloomRadius);
      this.appliedRes.bloomRadius = bloomRadius;
    }
  }

  private resolution(base: number) {
    const gl = this.gl;
    let aspect = gl.drawingBufferWidth / gl.drawingBufferHeight;
    if (aspect < 1) aspect = 1 / aspect;
    const min = Math.round(base);
    const max = Math.round(base * aspect);
    return gl.drawingBufferWidth > gl.drawingBufferHeight
      ? { width: max, height: min }
      : { width: min, height: max };
  }

  private initFramebuffers(simBase: number, dyeBase: number) {
    const gl = this.gl;
    const { formatRGBA: rgba, formatRG: rg, formatR: r, halfFloatType } = this.caps;
    const filter = this.caps.linearFiltering ? gl.LINEAR : gl.NEAREST;
    const sim = this.resolution(simBase);
    const dye = this.resolution(dyeBase);

    gl.disable(gl.BLEND);

    this.dye = this.resizeDouble(this.dye, dye.width, dye.height, rgba, halfFloatType, filter);
    this.velocity = this.resizeDouble(this.velocity, sim.width, sim.height, rg, halfFloatType, filter);

    this.deleteFBO(this.divergence);
    this.deleteFBO(this.curl);
    this.deleteDouble(this.pressure);
    this.divergence = this.createFBO(sim.width, sim.height, r, halfFloatType, gl.NEAREST);
    this.curl = this.createFBO(sim.width, sim.height, r, halfFloatType, gl.NEAREST);
    this.pressure = this.createDouble(sim.width, sim.height, r, halfFloatType, gl.NEAREST);

  }

  /** Cadeia de downsample do glow: mais níveis = halo mais largo. */
  private initBloom(iterations: number) {
    const gl = this.gl;
    const { formatRGBA: rgba, halfFloatType } = this.caps;
    const filter = this.caps.linearFiltering ? gl.LINEAR : gl.NEAREST;
    this.deleteFBO(this.bloom);
    this.bloomChain.forEach((f) => this.deleteFBO(f));
    this.bloomChain = [];
    const bloomRes = this.resolution(BLOOM_RESOLUTION);
    this.bloom = this.createFBO(bloomRes.width, bloomRes.height, rgba, halfFloatType, filter);
    // +1: a cadeia precisa de pelo menos 2 níveis
    for (let i = 0; i < Math.max(2, iterations + 1); i++) {
      const width = bloomRes.width >> (i + 1);
      const height = bloomRes.height >> (i + 1);
      if (width < 2 || height < 2) break;
      this.bloomChain.push(this.createFBO(width, height, rgba, halfFloatType, filter));
    }
  }

  private createFBO(w: number, h: number, fmt: TextureFormat, type: number, filter: number): FBO {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt.internalFormat, w, h, 0, fmt.format, type, null);

    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    this.textures.add(texture);
    this.framebuffers.add(fbo);
    return { texture, fbo, width: w, height: h, texelSizeX: 1 / w, texelSizeY: 1 / h };
  }

  private createDouble(w: number, h: number, fmt: TextureFormat, type: number, filter: number): DoubleFBO {
    const read = this.createFBO(w, h, fmt, type, filter);
    const write = this.createFBO(w, h, fmt, type, filter);
    return { width: w, height: h, texelSizeX: 1 / w, texelSizeY: 1 / h, read, write };
  }

  /** Redimensiona preservando o conteúdo (copia o estado atual para a nova resolução). */
  private resizeDouble(
    target: DoubleFBO | null,
    w: number,
    h: number,
    fmt: TextureFormat,
    type: number,
    filter: number,
  ): DoubleFBO {
    if (!target) return this.createDouble(w, h, fmt, type, filter);
    if (target.width === w && target.height === h) return target;
    const read = this.createFBO(w, h, fmt, type, filter);
    this.use(this.p.copy);
    this.gl.uniform1i(this.p.copy.uniforms.uTexture, this.attach(target.read, 0));
    this.blit(read);
    this.deleteDouble(target);
    const write = this.createFBO(w, h, fmt, type, filter);
    return { width: w, height: h, texelSizeX: 1 / w, texelSizeY: 1 / h, read, write };
  }

  private deleteFBO(target: FBO | null) {
    if (!target) return;
    this.gl.deleteFramebuffer(target.fbo);
    this.gl.deleteTexture(target.texture);
    this.framebuffers.delete(target.fbo);
    this.textures.delete(target.texture);
  }

  private deleteDouble(target: DoubleFBO | null) {
    if (!target) return;
    this.deleteFBO(target.read);
    this.deleteFBO(target.write);
  }

  private swap(target: DoubleFBO) {
    const tmp = target.read;
    target.read = target.write;
    target.write = tmp;
  }

  private attach(target: FBO, unit: number) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    return unit;
  }

  private use(program: Program) {
    this.gl.useProgram(program.program);
  }

  private blit(target: FBO | null) {
    const gl = this.gl;
    if (target) {
      gl.viewport(0, 0, target.width, target.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    } else {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }

  /* ------------------------------------------------------- simulação */

  private applyInput() {
    const p = this.pointer;
    if (!p.moved) return;
    p.moved = false;

    const width = this.cssSize.width;
    const height = this.cssSize.height;
    const aspect = width / height;

    // posição em uv (y para cima, como no original)
    const x0 = p.prevX / width;
    const y0 = 1 - p.prevY / height;
    const x1 = p.x / width;
    const y1 = 1 - p.y / height;
    p.prevX = p.x;
    p.prevY = p.y;

    let dx = x1 - x0;
    let dy = y1 - y0;
    if (aspect < 1) dx *= aspect;
    if (aspect > 1) dy /= aspect;

    // descarta saltos (ex.: cursor que voltou à janela em outro ponto)
    const speed = Math.hypot(dx, dy);
    if (speed === 0 || speed > 0.25) return;

    const c = this.config;
    const response = Math.min(
      5,
      Math.max(0.2, Math.pow(speed / SPEED_REFERENCE, c.velocitySensitivity - 1)),
    );

    // interpolação do traço: evita "contas" separadas em movimentos rápidos
    const radius = this.splatRadius();
    const distance = Math.hypot((x1 - x0) * aspect, y1 - y0);
    const spacing = 0.5 * Math.sqrt(radius / Math.max(aspect, 1));
    const steps = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(distance / spacing)));
    const share = 1 / Math.sqrt(steps);

    const fx = dx * c.splatForce * response * share;
    const fy = dy * c.splatForce * response * share;
    const pigment = c.pigment * share;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.splat(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, fx, fy, pigment, radius);
    }
  }

  private splatRadius() {
    const aspect = this.canvas.width / this.canvas.height;
    let radius = this.config.splatRadius / 100;
    if (aspect > 1) radius *= aspect;
    return radius;
  }

  private splat(x: number, y: number, fx: number, fy: number, pigment: number, radius: number) {
    const gl = this.gl;
    const s = this.p.splat;
    const velocity = this.velocity!;
    const dye = this.dye!;

    this.use(s);
    gl.uniform1i(s.uniforms.uTarget, this.attach(velocity.read, 0));
    gl.uniform1f(s.uniforms.aspectRatio, this.canvas.width / this.canvas.height);
    gl.uniform2f(s.uniforms.point, x, y);
    gl.uniform3f(s.uniforms.color, fx, fy, 0);
    gl.uniform1f(s.uniforms.radius, radius);
    this.blit(velocity.write);
    this.swap(velocity);

    gl.uniform1i(s.uniforms.uTarget, this.attach(dye.read, 0));
    gl.uniform3f(s.uniforms.color, pigment, pigment, pigment);
    this.blit(dye.write);
    this.swap(dye);
  }

  private step(dt: number) {
    const gl = this.gl;
    const c = this.config;
    const velocity = this.velocity!;
    const dye = this.dye!;
    const pressure = this.pressure!;
    const p = this.p;

    gl.disable(gl.BLEND);

    this.use(p.curl);
    gl.uniform2f(p.curl.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(p.curl.uniforms.uVelocity, this.attach(velocity.read, 0));
    this.blit(this.curl);

    this.use(p.vorticity);
    gl.uniform2f(p.vorticity.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(p.vorticity.uniforms.uVelocity, this.attach(velocity.read, 0));
    gl.uniform1i(p.vorticity.uniforms.uCurl, this.attach(this.curl!, 1));
    gl.uniform1f(p.vorticity.uniforms.curl, c.curl);
    gl.uniform1f(p.vorticity.uniforms.dt, dt);
    this.blit(velocity.write);
    this.swap(velocity);

    if (c.viscosity > 0) {
      const amount = 1 - Math.exp(-c.viscosity * dt * 10);
      this.use(p.viscosity);
      gl.uniform2f(p.viscosity.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1f(p.viscosity.uniforms.amount, amount);
      for (let i = 0; i < 2; i++) {
        gl.uniform1i(p.viscosity.uniforms.uVelocity, this.attach(velocity.read, 0));
        this.blit(velocity.write);
        this.swap(velocity);
      }
    }

    this.use(p.divergence);
    gl.uniform2f(p.divergence.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(p.divergence.uniforms.uVelocity, this.attach(velocity.read, 0));
    this.blit(this.divergence);

    this.use(p.clear);
    gl.uniform1i(p.clear.uniforms.uTexture, this.attach(pressure.read, 0));
    gl.uniform1f(p.clear.uniforms.value, c.pressure);
    this.blit(pressure.write);
    this.swap(pressure);

    this.use(p.pressure);
    gl.uniform2f(p.pressure.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(p.pressure.uniforms.uDivergence, this.attach(this.divergence!, 0));
    for (let i = 0; i < c.pressureIterations; i++) {
      gl.uniform1i(p.pressure.uniforms.uPressure, this.attach(pressure.read, 1));
      this.blit(pressure.write);
      this.swap(pressure);
    }

    this.use(p.gradientSubtract);
    gl.uniform2f(p.gradientSubtract.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    gl.uniform1i(p.gradientSubtract.uniforms.uPressure, this.attach(pressure.read, 0));
    gl.uniform1i(p.gradientSubtract.uniforms.uVelocity, this.attach(velocity.read, 1));
    this.blit(velocity.write);
    this.swap(velocity);

    const a = p.advection;
    this.use(a);
    gl.uniform2f(a.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    if (!this.caps.linearFiltering) {
      gl.uniform2f(a.uniforms.dyeTexelSize, velocity.texelSizeX, velocity.texelSizeY);
    }
    const velocityUnit = this.attach(velocity.read, 0);
    gl.uniform1i(a.uniforms.uVelocity, velocityUnit);
    gl.uniform1i(a.uniforms.uSource, velocityUnit);
    gl.uniform1f(a.uniforms.dt, dt);
    gl.uniform1f(a.uniforms.dissipation, c.velocityDissipation);
    this.blit(velocity.write);
    this.swap(velocity);

    if (!this.caps.linearFiltering) {
      gl.uniform2f(a.uniforms.dyeTexelSize, dye.texelSizeX, dye.texelSizeY);
    }
    gl.uniform1i(a.uniforms.uVelocity, this.attach(velocity.read, 0));
    gl.uniform1i(a.uniforms.uSource, this.attach(dye.read, 1));
    gl.uniform1f(a.uniforms.dissipation, c.densityDissipation);
    this.blit(dye.write);
    this.swap(dye);
  }

  /* ---------------------------------------------------------- render */

  private render() {
    const gl = this.gl;
    const c = this.config;
    const e = this.effective();

    if (e.bloom) this.applyBloom();

    gl.disable(gl.BLEND);
    const d = this.displayProgram(e.shading, e.bloom);
    this.use(d);
    gl.uniform2f(d.uniforms.texelSize, 1 / gl.drawingBufferWidth, 1 / gl.drawingBufferHeight);
    gl.uniform1i(d.uniforms.uTexture, this.attach(this.dye!.read, 0));
    if (e.bloom) gl.uniform1i(d.uniforms.uBloom, this.attach(this.bloom!, 1));
    gl.uniform3fv(d.uniforms.uColorDeep, this.colors.deep);
    gl.uniform3fv(d.uniforms.uColorMid, this.colors.mid);
    gl.uniform3fv(d.uniforms.uColorLight, this.colors.light);
    gl.uniform1f(d.uniforms.uOpacity, c.opacity);
    gl.uniform1f(d.uniforms.uIntensity, c.intensity);
    gl.uniform1f(d.uniforms.uShading, c.shadingStrength);
    gl.uniform1f(d.uniforms.uPersistence, Math.max(0.05, c.persistence));
    this.blit(null);
  }

  private applyBloom() {
    const chain = this.bloomChain;
    if (chain.length < 2 || !this.bloom) return;
    const gl = this.gl;
    const c = this.config;
    const p = this.p;
    let last: FBO = this.bloom;

    gl.disable(gl.BLEND);
    this.use(p.bloomPrefilter);
    const knee = c.bloomThreshold * BLOOM_SOFT_KNEE + 0.0001;
    gl.uniform3f(p.bloomPrefilter.uniforms.curve, c.bloomThreshold - knee, knee * 2, 0.25 / knee);
    gl.uniform1f(p.bloomPrefilter.uniforms.threshold, c.bloomThreshold);
    gl.uniform1i(p.bloomPrefilter.uniforms.uTexture, this.attach(this.dye!.read, 0));
    this.blit(last);

    this.use(p.bloomBlur);
    for (const dest of chain) {
      gl.uniform2f(p.bloomBlur.uniforms.texelSize, last.texelSizeX, last.texelSizeY);
      gl.uniform1i(p.bloomBlur.uniforms.uTexture, this.attach(last, 0));
      this.blit(dest);
      last = dest;
    }

    gl.blendFunc(gl.ONE, gl.ONE);
    gl.enable(gl.BLEND);
    for (let i = chain.length - 2; i >= 0; i--) {
      const base = chain[i];
      gl.uniform2f(p.bloomBlur.uniforms.texelSize, last.texelSizeX, last.texelSizeY);
      gl.uniform1i(p.bloomBlur.uniforms.uTexture, this.attach(last, 0));
      this.blit(base);
      last = base;
    }

    gl.disable(gl.BLEND);
    this.use(p.bloomFinal);
    gl.uniform2f(p.bloomFinal.uniforms.texelSize, last.texelSizeX, last.texelSizeY);
    gl.uniform1i(p.bloomFinal.uniforms.uTexture, this.attach(last, 0));
    gl.uniform1f(p.bloomFinal.uniforms.intensity, c.bloomIntensity);
    this.blit(this.bloom);
  }

  private updateColors() {
    this.colors = {
      deep: hexToRgb(this.config.colorDeep),
      mid: hexToRgb(this.config.colorMid),
      light: hexToRgb(this.config.colorLight),
    };
  }
}

/* ===================================================================== */

function hexToRgb(hex: string): number[] {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.replace(/./g, (ch) => ch + ch) : value;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function createContext(canvas: HTMLCanvasElement): { gl: GL; caps: Capabilities } {
  const params: WebGLContextAttributes = {
    alpha: true,
    depth: false,
    stencil: false,
    antialias: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: "default",
  };

  const gl2 = canvas.getContext("webgl2", params);
  const gl: GL | null = gl2 ?? canvas.getContext("webgl", params);
  if (!gl) throw new FluidUnsupportedError("WebGL indisponível");

  let halfFloatType: number;
  let linearFiltering: boolean;
  let formatRGBA: TextureFormat | null;
  let formatRG: TextureFormat | null;
  let formatR: TextureFormat | null;

  if (gl2) {
    gl2.getExtension("EXT_color_buffer_float");
    linearFiltering = !!gl2.getExtension("OES_texture_float_linear");
    halfFloatType = gl2.HALF_FLOAT;
    formatRGBA = supportedFormat(gl2, gl2.RGBA16F, gl2.RGBA, halfFloatType);
    formatRG = supportedFormat(gl2, gl2.RG16F, gl2.RG, halfFloatType);
    formatR = supportedFormat(gl2, gl2.R16F, gl2.RED, halfFloatType);
  } else {
    const halfFloat = gl.getExtension("OES_texture_half_float");
    if (!halfFloat) throw new FluidUnsupportedError("Half float indisponível");
    linearFiltering = !!gl.getExtension("OES_texture_half_float_linear");
    halfFloatType = halfFloat.HALF_FLOAT_OES;
    formatRGBA = supportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatType);
    formatRG = formatRGBA;
    formatR = formatRGBA;
  }

  if (!formatRGBA || !formatRG || !formatR) {
    throw new FluidUnsupportedError("Texturas de ponto flutuante renderizáveis indisponíveis");
  }

  return {
    gl,
    caps: { isWebGL2: !!gl2, halfFloatType, formatRGBA, formatRG, formatR, linearFiltering },
  };
}

function supportedFormat(gl: GL, internalFormat: number, format: number, type: number): TextureFormat | null {
  if (canRenderToFormat(gl, internalFormat, format, type)) return { internalFormat, format };
  if ("RG16F" in gl) {
    const gl2 = gl as WebGL2RenderingContext;
    if (internalFormat === gl2.R16F) return supportedFormat(gl, gl2.RG16F, gl2.RG, type);
    if (internalFormat === gl2.RG16F) return supportedFormat(gl, gl2.RGBA16F, gl2.RGBA, type);
  }
  return null;
}

function canRenderToFormat(gl: GL, internalFormat: number, format: number, type: number) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fbo);
  gl.deleteTexture(texture);
  return ok;
}
