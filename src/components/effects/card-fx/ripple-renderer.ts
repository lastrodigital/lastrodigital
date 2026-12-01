import { getCardFx } from "./card-fx.config";
import { MAX_RIPPLES, MAX_WAKE, rippleFragment, rippleVertex } from "./ripple.shaders";

/**
 * Water Ripple — renderer WebGL COMPARTILHADO por todos os cards.
 *
 * Arquitetura:
 *   - um único contexto WebGL, num canvas fora do DOM (criado no primeiro hover, nunca antes);
 *   - cada card em interação recebe um canvas 2D dentro da própria MediaSurface; a cada quadro
 *     o card é renderizado no canvas WebGL e copiado para o seu canvas 2D (drawImage, na GPU).
 *     Assim o resultado herda do DOM o recorte com cantos arredondados, o 3D Tilt e o scroll —
 *     sem sobreposição fixa que precise ser sincronizada com a página;
 *   - o canvas 2D só existe enquanto há ondas no card; quando elas se dissipam (deslocamento
 *     exatamente zero), ele é removido e a <img> original volta a ser o que se vê;
 *   - ondas principais na entrada do cursor (e secundárias ao mover) + rastro: fontes fracas e
 *     curtas deixadas ao longo do caminho do cursor, cada uma com o instante em que o cursor
 *     passou por ali — somadas, formam a esteira de um dedo arrastado na água;
 *   - um rAF para todos os cards, ativo só enquanto há ondas; cards fora da tela não desenham;
 *   - texturas por URL da imagem (cards com a mesma foto compartilham), com limite (LRU).
 *
 * Sem WebGL (ou contexto perdido), nada acontece: a thumbnail estática continua.
 */

interface Ripple {
  x: number;
  y: number;
  start: number;
  strength: number;
}

interface SurfaceState {
  item: HTMLElement;
  surface: HTMLElement;
  image: HTMLImageElement;
  canvas: HTMLCanvasElement | null;
  context: CanvasRenderingContext2D | null;
  ripples: Ripple[];
  wake: Ripple[];
  lastEmit: { time: number; x: number; y: number };
  /** último ponto do rastro (coordenadas de tela) */
  lastWake: { time: number; x: number; y: number } | null;
}

interface TextureEntry {
  texture: WebGLTexture;
  /** tamanho real em pixels (o naturalWidth da <img> vem dividido pela densidade do srcset) */
  width: number;
  height: number;
  lastUsed: number;
}

const MAX_TEXTURES = 6;

export interface RippleRenderer {
  /** primeira ondulação, no ponto exato de entrada do cursor */
  enter(item: HTMLElement, clientX: number, clientY: number): void;
  /** rastro contínuo + ondulações secundárias (limitadas por intervalo e distância) */
  move(item: HTMLElement, clientX: number, clientY: number): void;
  /** cursor saiu do card: o rastro para */
  leave(item: HTMLElement): void;
  destroy(): void;
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn("[ripple] shader:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** null quando não há WebGL disponível */
export function createRippleRenderer(): RippleRenderer | null {
  const glCanvas = document.createElement("canvas");
  const attributes: WebGLContextAttributes = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: "low-power",
  };
  const gl2 = glCanvas.getContext("webgl2", attributes);
  const gl = (gl2 ?? glCanvas.getContext("webgl", attributes)) as WebGLRenderingContext | null;
  if (!gl) return null;
  const isWebGL2 = Boolean(gl2);

  // as fontes de onda são arrays de uniforms: sem espaço suficiente, sem efeito (fallback estático)
  const uniformVectors = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) as number;
  if (uniformVectors < MAX_RIPPLES + MAX_WAKE + 16) return null;

  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  let uniforms: Record<string, WebGLUniformLocation | null> = {};
  let lost = false;

  const textures = new Map<string, TextureEntry>();
  const pending = new Set<string>();
  const failed = new Set<string>();
  let destroyed = false;
  const surfaces = new Map<HTMLElement, SurfaceState>();
  let frame = 0;
  const rippleData = new Float32Array(MAX_RIPPLES * 4);
  const wakeData = new Float32Array(MAX_WAKE * 4);

  const init = () => {
    const vs = compile(gl, gl.VERTEX_SHADER, rippleVertex);
    const fs = compile(gl, gl.FRAGMENT_SHADER, rippleFragment);
    if (!vs || !fs) return false;
    program = gl.createProgram();
    if (!program) return false;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn("[ripple] program:", gl.getProgramInfoLog(program));
      return false;
    }
    gl.useProgram(program);

    // triângulo que cobre o viewport
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    uniforms = {};
    for (const name of [
      "u_image",
      "u_map",
      "u_aspect",
      "u_ripples",
      "u_count",
      "u_amplitude",
      "u_wavenumber",
      "u_speed",
      "u_duration",
      "u_dissipation",
      "u_train",
      "u_wake",
      "u_wakeCount",
      "u_wakeLife",
      "u_shading",
      "u_texSize",
      "u_bicubic",
    ]) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    gl.uniform1i(uniforms.u_image, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    return true;
  };

  if (!init()) return null;

  /* --------------------------------------------------------------- texturas */

  const upload = (key: string, source: HTMLImageElement) => {
    const texture = gl.createTexture();
    if (!texture) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } catch {
      gl.deleteTexture(texture);
      return;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (isWebGL2) {
      // mipmaps (texturas não potência de 2 só no WebGL 2): redução nítida, como a <img>
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    textures.set(key, {
      texture,
      width: source.naturalWidth,
      height: source.naturalHeight,
      lastUsed: performance.now(),
    });

    // limite de memória: descarta a menos usada que não esteja em uso agora
    if (textures.size > MAX_TEXTURES) {
      const inUse = new Set(Array.from(surfaces.values()).map((state) => keyOf(state.image)));
      const victim = Array.from(textures.entries())
        .filter(([url]) => !inUse.has(url))
        .sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];
      if (victim) {
        gl.deleteTexture(victim[1].texture);
        textures.delete(victim[0]);
      }
    }
  };

  const keyOf = (image: HTMLImageElement) => image.currentSrc || image.src;

  /**
   * Textura da thumbnail. A primeira vez é assíncrona: a mesma URL (já no cache do navegador)
   * é decodificada numa <img> sem srcset, para conhecer o tamanho real em pixels.
   */
  const textureFor = (image: HTMLImageElement): TextureEntry | null => {
    const key = keyOf(image);
    const cached = textures.get(key);
    if (cached) {
      cached.lastUsed = performance.now();
      return cached;
    }
    if (!key || pending.has(key)) return null;
    pending.add(key);
    const source = new Image();
    source.decoding = "async";
    source.src = key;
    source
      .decode()
      .then(() => {
        pending.delete(key);
        if (destroyed || lost) return;
        upload(key, source);
        schedule();
      })
      .catch(() => {
        pending.delete(key);
        failed.add(key);
      });
    return null;
  };

  /* ---------------------------------------------------------------- superfícies */

  const stateFor = (item: HTMLElement): SurfaceState | null => {
    let state = surfaces.get(item);
    if (state) return state;
    const surface = item.querySelector<HTMLElement>("[data-card-surface]");
    const image = surface?.querySelector<HTMLImageElement>("img[data-card-image]");
    if (!surface || !image) return null;
    state = {
      item,
      surface,
      image,
      canvas: null,
      context: null,
      ripples: [],
      wake: [],
      lastEmit: { time: 0, x: 0, y: 0 },
      lastWake: null,
    };
    surfaces.set(item, state);
    return state;
  };

  const release = (state: SurfaceState) => {
    state.canvas?.remove();
    state.canvas = null;
    state.context = null;
    surfaces.delete(state.item);
  };

  /** mesmo enquadramento do CSS (PortfolioCard.module.css → .image) */
  const mapFor = (state: SurfaceState, w: number, h: number): [number, number, number, number] => {
    const style = state.surface.style;
    const cropX = Number(style.getPropertyValue("--crop-x")) || 0.5;
    const cropY = Number(style.getPropertyValue("--crop-y")) || 0.5;
    const zoom = Number(style.getPropertyValue("--crop-zoom")) || 1;
    const ratio = state.image.naturalWidth / state.image.naturalHeight;
    const imgW = zoom * Math.max(w, h * ratio);
    const imgH = imgW / ratio;
    const left = Math.min(0, Math.max(w - imgW, w / 2 - cropX * imgW));
    const top = Math.min(0, Math.max(h - imgH, h / 2 - cropY * imgH));
    return [w / imgW, h / imgH, -left / imgW, -top / imgH];
  };

  /**
   * `rect` = caixa do item do grid (sem transformações — o tilt e a entrada ficam nos filhos).
   * Tamanho fracionário, como o da <img>: clientWidth/Height arredondariam e deslocariam o
   * enquadramento em até meio pixel.
   */
  const draw = (state: SurfaceState, texture: TextureEntry, now: number, rect: DOMRect) => {
    const config = getCardFx().ripple;
    const w = rect.width;
    const h = rect.height;
    if (!w || !h || !program) return false;

    const dpr = Math.min(window.devicePixelRatio || 1, config.maxPixelRatio);
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));

    // o canvas WebGL só cresce (evita realocar a cada card)
    if (glCanvas.width < pw || glCanvas.height < ph) {
      glCanvas.width = Math.max(glCanvas.width, pw);
      glCanvas.height = Math.max(glCanvas.height, ph);
    }

    const pack = (list: Ripple[], data: Float32Array, max: number) => {
      let count = 0;
      for (const ripple of list) {
        if (count >= max) break;
        data[count * 4] = ripple.x;
        data[count * 4 + 1] = ripple.y;
        data[count * 4 + 2] = (now - ripple.start) / 1000;
        data[count * 4 + 3] = ripple.strength;
        count += 1;
      }
      return count;
    };
    const count = pack(state.ripples, rippleData, MAX_RIPPLES);
    const wakeCount = pack(state.wake, wakeData, MAX_WAKE);

    const map = mapFor(state, w, h);
    // pixels de tela por texel: > 1 = imagem ampliada → filtro cúbico (como a <img>)
    const magnification = pw / (map[0] * texture.width);

    gl.viewport(0, 0, pw, ph);
    gl.bindTexture(gl.TEXTURE_2D, texture.texture);
    gl.uniform4fv(uniforms.u_map, map);
    gl.uniform2f(uniforms.u_texSize, texture.width, texture.height);
    gl.uniform1f(uniforms.u_bicubic, magnification > 1.01 ? 1 : 0);
    gl.uniform1f(uniforms.u_aspect, h / w);
    gl.uniform4fv(uniforms.u_ripples, rippleData);
    gl.uniform1i(uniforms.u_count, count);
    gl.uniform4fv(uniforms.u_wake, wakeData);
    gl.uniform1i(uniforms.u_wakeCount, wakeCount);
    gl.uniform1f(uniforms.u_wakeLife, Math.max(0.1, config.wakeLife));
    gl.uniform1f(uniforms.u_amplitude, config.amplitude);
    gl.uniform1f(uniforms.u_wavenumber, 2 * Math.PI * Math.max(0.5, config.frequency));
    gl.uniform1f(uniforms.u_speed, config.speed);
    gl.uniform1f(uniforms.u_duration, config.duration);
    gl.uniform1f(uniforms.u_dissipation, config.dissipation);
    gl.uniform1f(uniforms.u_train, Math.max(0.1, config.train));
    gl.uniform1f(uniforms.u_shading, config.shading);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // canvas 2D do card: criado já com o primeiro quadro (sem piscar)
    let created = false;
    if (!state.canvas || !state.context) {
      const canvas = document.createElement("canvas");
      canvas.dataset.rippleCanvas = "";
      canvas.setAttribute("aria-hidden", "true");
      state.canvas = canvas;
      state.context = canvas.getContext("2d", { alpha: false });
      created = true;
      if (!state.context) return false;
    }
    if (state.canvas.width !== pw || state.canvas.height !== ph) {
      state.canvas.width = pw;
      state.canvas.height = ph;
    }
    // o desenho fica no canto inferior esquerdo do buffer WebGL
    state.context.drawImage(glCanvas, 0, glCanvas.height - ph, pw, ph, 0, 0, pw, ph);
    if (created) state.surface.append(state.canvas);
    return true;
  };

  /* ---------------------------------------------------------------- loop */

  const tick = () => {
    frame = 0;
    if (lost) return;
    const now = performance.now();
    const { duration, wakeLife } = getCardFx().ripple;
    const viewportH = window.innerHeight;

    for (const state of Array.from(surfaces.values())) {
      state.ripples = state.ripples.filter((ripple) => now - ripple.start < duration * 1000);
      state.wake = state.wake.filter((ripple) => now - ripple.start < wakeLife * 1000);
      // sem ondas: libera mesmo com o cursor parado sobre o card (o próximo movimento recomeça)
      if (!state.ripples.length && !state.wake.length) {
        // amplitude já é zero: a <img> assume sem diferença visível
        release(state);
        continue;
      }
      if (failed.has(keyOf(state.image))) {
        release(state);
        continue;
      }
      const texture = textureFor(state.image);
      if (!texture) {
        // textura ainda decodificando: as ondas só começam a contar quando puderem ser vistas
        state.ripples.forEach((ripple) => {
          ripple.start = now;
        });
        state.wake.forEach((ripple) => {
          ripple.start = now;
        });
        continue;
      }
      const rect = state.item.getBoundingClientRect();
      const visible = rect.bottom > 0 && rect.top < viewportH;
      if (visible && !draw(state, texture, now, rect)) {
        release(state);
        continue;
      }
    }

    if (surfaces.size) frame = requestAnimationFrame(tick);
  };

  const schedule = () => {
    if (!frame && !lost) frame = requestAnimationFrame(tick);
  };

  const emit = (item: HTMLElement, clientX: number, clientY: number, primary: boolean) => {
    if (lost) return;
    const state = stateFor(item);
    if (!state) return;
    const config = getCardFx().ripple;
    const now = performance.now();

    if (!primary) {
      const dx = clientX - state.lastEmit.x;
      const dy = clientY - state.lastEmit.y;
      if (now - state.lastEmit.time < config.emitInterval) return;
      if (dx * dx + dy * dy < config.emitDistance * config.emitDistance) return;
      if (config.secondaryIntensity <= 0) return;
    }

    const rect = item.getBoundingClientRect();
    if (!rect.width) return;
    state.ripples.push({
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.width,
      start: now,
      strength: primary ? 1 : config.secondaryIntensity,
    });
    // mantém as mais recentes
    if (state.ripples.length > MAX_RIPPLES) state.ripples.splice(0, state.ripples.length - MAX_RIPPLES);
    state.lastEmit = { time: now, x: clientX, y: clientY };
    schedule();
  };

  /**
   * Rastro: fontes a cada `wakeSpacing` px ao longo do segmento percorrido desde o último
   * ponto, com instantes interpolados (os pontos mais antigos do caminho já estão mais velhos).
   * Orçamento: no máximo MAX_WAKE fontes vivas — em movimentos rápidos o espaçamento cresce.
   * A força acompanha a velocidade do cursor (dedo lento = rastro mais leve).
   */
  const emitWake = (state: SurfaceState, clientX: number, clientY: number) => {
    const config = getCardFx().ripple;
    const now = performance.now();
    const last = state.lastWake;
    state.lastWake = last ?? { time: now, x: clientX, y: clientY };
    if (!last || config.wakeIntensity <= 0) return;

    const dx = clientX - last.x;
    const dy = clientY - last.y;
    const distance = Math.hypot(dx, dy);
    const spacing = Math.max(2, config.wakeSpacing);
    if (distance < spacing) return;

    const elapsed = Math.max(1, now - last.time);
    const minInterval = (config.wakeLife * 1000) / MAX_WAKE;
    const budget = Math.max(1, Math.floor(elapsed / minInterval));
    const steps = Math.min(Math.floor(distance / spacing), budget);
    if (steps < 1) return;

    const speed = distance / elapsed; // px/ms
    const strength = config.wakeIntensity * Math.min(1, Math.max(0.5, speed / 0.35));
    const rect = state.item.getBoundingClientRect();
    if (!rect.width) return;

    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      state.wake.push({
        x: (last.x + dx * t - rect.left) / rect.width,
        y: (last.y + dy * t - rect.top) / rect.width,
        start: last.time + elapsed * t,
        strength,
      });
    }
    if (state.wake.length > MAX_WAKE) state.wake.splice(0, state.wake.length - MAX_WAKE);
    state.lastWake = { time: now, x: clientX, y: clientY };
    schedule();
  };

  /* ---------------------------------------------------------- perda de contexto */

  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    frame = 0;
    textures.clear();
    Array.from(surfaces.values()).forEach(release);
  };
  const onRestored = () => {
    lost = !init();
  };
  glCanvas.addEventListener("webglcontextlost", onLost);
  glCanvas.addEventListener("webglcontextrestored", onRestored);

  return {
    enter(item, clientX, clientY) {
      emit(item, clientX, clientY, true);
      const state = surfaces.get(item);
      if (state) state.lastWake = { time: performance.now(), x: clientX, y: clientY };
    },
    move(item, clientX, clientY) {
      if (lost) return;
      emit(item, clientX, clientY, false);
      const state = stateFor(item);
      if (state) emitWake(state, clientX, clientY);
    },
    leave(item) {
      // o rastro para; as ondas existentes se dissipam sozinhas
      const state = surfaces.get(item);
      if (state) state.lastWake = null;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      frame = 0;
      Array.from(surfaces.values()).forEach(release);
      glCanvas.removeEventListener("webglcontextlost", onLost);
      glCanvas.removeEventListener("webglcontextrestored", onRestored);
      if (!lost) {
        textures.forEach((entry) => gl.deleteTexture(entry.texture));
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
      textures.clear();
      // libera o contexto imediatamente (não espera o GC)
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      glCanvas.width = 0;
      glCanvas.height = 0;
    },
  };
}
