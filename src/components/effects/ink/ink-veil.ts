import matteData from "./ink.matte.json";
import { inkFragment, inkVertex } from "./ink.shaders";

/**
 * Véu de tinta — máscara cinematográfica da saída do polvo (Sobre → portfólio).
 *
 * Um único quadrilátero em tela cheia, renderizado SOB DEMANDA (só quando o quadro
 * do vídeo muda), em meia resolução. Nada roda em segundo plano.
 *
 * A forma da nuvem vem da própria tinta do vídeo: `stage-ink-matte.png` é um atlas com
 * a máscara da tinta de cada quadro (extraída do back_polvo_06: pixels não pretos e
 * não azuis, com abertura/fechamento morfológicos). O shader interpola entre quadros,
 * deforma as bordas com ruído e acrescenta o halo e o escurecimento global.
 *
 * Determinístico: render(f) sempre produz a mesma imagem para o mesmo quadro f.
 */

export interface InkVeilParams {
  /** quadro do vídeo (fracionário) */
  frame: number;
  /** força do halo escuro em volta da nuvem (0–1) */
  halo: number;
  /** escurecimento global do fundo (0–1) */
  dark: number;
  /** cobertura total (cor final sólida) */
  full: boolean;
}

export interface InkVeilOptions {
  atlasUrl: string;
  /** proporção e enquadramento do vídeo (object-fit: cover + object-position) */
  videoAspect: number;
  objectPosition: [number, number];
  /** resolução relativa à viewport e largura máxima do canvas */
  scale: number;
  maxWidth: number;
  /** cor final da saída (RGB 0–1) — fundo do portfólio */
  color: [number, number, number];
  onContextLost?: () => void;
}

type MatteTrack = [number, number, number][];

const meta = matteData as {
  firstFrame: number;
  lastFrame: number;
  cols: number;
  rows: number;
  tileW: number;
  tileH: number;
  track: MatteTrack;
};

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("ink: createShader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`ink: ${log ?? "shader"}`);
  }
  return shader;
}

/** centro (uv do vídeo) e raio da nuvem no quadro f, interpolados da trilha */
function cloudAt(frame: number, aspect: number): [number, number, number] {
  const { firstFrame, track } = meta;
  const k = Math.min(track.length - 1, Math.max(0, frame - firstFrame));
  const i = Math.floor(k);
  const j = Math.min(track.length - 1, i + 1);
  const t = k - i;
  const a = track[i];
  const b = track[j];
  const pick = (n: number) => (a[2] && b[2] ? a[n] + (b[n] - a[n]) * t : (b[2] ? b[n] : a[n]));
  const coverage = a[2] + (b[2] - a[2]) * t;
  // área → raio, no espaço (aspecto × 1) usado no shader
  const radius = Math.sqrt((coverage * aspect) / Math.PI);
  return [pick(0) || 0.58, pick(1) || 0.37, radius];
}

export class InkVeil {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGLRenderingContext;
  private readonly program: WebGLProgram;
  private readonly buffer: WebGLBuffer;
  private readonly texture: WebGLTexture;
  private readonly uniforms: Record<string, WebGLUniformLocation | null>;
  private readonly options: InkVeilOptions;
  private hasAtlas = false;
  private lost = false;
  private disposed = false;
  private cssWidth = 0;
  private cssHeight = 0;
  private last: InkVeilParams | null = null;
  private lastKey = "";
  private image: HTMLImageElement | null = null;

  constructor(canvas: HTMLCanvasElement, options: InkVeilOptions) {
    this.canvas = canvas;
    this.options = options;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    });
    if (!gl) throw new Error("ink: WebGL indisponível");
    this.gl = gl;

    const program = gl.createProgram();
    if (!program) throw new Error("ink: createProgram");
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, inkVertex));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, inkFragment));
    gl.bindAttribLocation(program, 0, "aPos");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`ink: ${gl.getProgramInfoLog(program) ?? "link"}`);
    }
    this.program = program;

    const buffer = gl.createBuffer();
    const texture = gl.createTexture();
    if (!buffer || !texture) throw new Error("ink: recursos");
    this.buffer = buffer;
    this.texture = texture;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const names = [
      "uAtlas", "uHasAtlas", "uTile", "uInset", "uTiles", "uMix", "uCover",
      "uAspect", "uFrame", "uCloud", "uHalo", "uDark", "uFull", "uColor",
    ];
    this.uniforms = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)]));

    canvas.addEventListener("webglcontextlost", this.onLost);
    this.loadAtlas();
  }

  private onLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    this.options.onContextLost?.();
  };

  private loadAtlas() {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      if (this.disposed || this.lost) return;
      const { gl } = this;
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.hasAtlas = true;
      this.lastKey = "";
      if (this.last) this.render(this.last);
    };
    image.src = this.options.atlasUrl;
    this.image = image;
  }

  /** tamanho da viewport em px CSS; o canvas usa uma fração dela */
  setSize(width: number, height: number) {
    if (width === this.cssWidth && height === this.cssHeight) return;
    this.cssWidth = width;
    this.cssHeight = height;
    const w = Math.max(2, Math.round(Math.min(width * this.options.scale, this.options.maxWidth)));
    const h = Math.max(2, Math.round((w * height) / Math.max(1, width)));
    this.canvas.width = w;
    this.canvas.height = h;
    this.lastKey = "";
    if (this.last) this.render(this.last);
  }

  render(params: InkVeilParams) {
    this.last = params;
    if (this.disposed || this.lost || !this.cssWidth) return;
    const key = `${params.frame.toFixed(3)}|${params.halo.toFixed(3)}|${params.dark.toFixed(3)}|${params.full}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const { gl, uniforms: u, options } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // antes da tinta não há nada a desenhar (o fundo azul fica intacto)
    if (!params.full && params.halo <= 0 && params.dark <= 0 && params.frame < meta.firstFrame) return;

    // uv da tela → uv do vídeo, replicando object-fit: cover + object-position
    const vw = this.cssWidth;
    const vh = this.cssHeight;
    const dw = Math.max(vw, vh * options.videoAspect);
    const dh = dw / options.videoAspect;
    const ox = (vw - dw) * options.objectPosition[0];
    const oy = (vh - dh) * options.objectPosition[1];

    // quadros do atlas
    const { firstFrame, lastFrame, cols, rows, tileW, tileH } = meta;
    const k = Math.min(lastFrame, Math.max(firstFrame, params.frame)) - firstFrame;
    const a = Math.floor(k);
    const b = Math.min(lastFrame - firstFrame, a + 1);
    const cloud = cloudAt(params.frame, options.videoAspect);

    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(u.uAtlas, 0);
    gl.uniform1f(u.uHasAtlas, this.hasAtlas ? 1 : 0);
    gl.uniform2f(u.uTile, 1 / cols, 1 / rows);
    gl.uniform2f(u.uInset, 0.5 / tileW, 0.5 / tileH);
    gl.uniform4f(u.uTiles, a % cols, Math.floor(a / cols), b % cols, Math.floor(b / cols));
    gl.uniform1f(u.uMix, k - a);
    gl.uniform4f(u.uCover, vw / dw, vh / dh, -ox / dw, -oy / dh);
    gl.uniform1f(u.uAspect, options.videoAspect);
    gl.uniform1f(u.uFrame, params.frame);
    gl.uniform3f(u.uCloud, cloud[0], cloud[1], cloud[2]);
    gl.uniform1f(u.uHalo, params.halo);
    gl.uniform1f(u.uDark, params.dark);
    gl.uniform1f(u.uFull, params.full ? 1 : 0);
    gl.uniform3f(u.uColor, options.color[0], options.color[1], options.color[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    if (this.image) this.image.onload = null;
    const { gl } = this;
    if (!this.lost) {
      gl.deleteTexture(this.texture);
      gl.deleteBuffer(this.buffer);
      gl.deleteProgram(this.program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  }
}
