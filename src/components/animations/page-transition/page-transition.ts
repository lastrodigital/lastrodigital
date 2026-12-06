import { getSmoothScroll } from "@/components/layout/SmoothScroll";
import { pageTransition as C } from "./page-transition.config";

/**
 * Transições entre páginas — Shared Element Transition + Seamless Page Transition (FLIP manual).
 *
 * Contrato (atributos no HTML das páginas — nada específico de case):
 *   [data-pt-key="…"]   caixa do elemento compartilhado, sem transform (ex.: <li> do grid).
 *                       Mesma chave nas duas páginas (convenção: a URL do destino).
 *   [data-pt-image]     caixa da imagem dentro dela (pode ser maior que a caixa: recorte)
 *   [data-pt-clip]      elemento cujo border-radius recorta a imagem (padrão: a própria caixa)
 *   [data-pt-transform] elemento cujo transform atual a cópia herda (ex.: 3D tilt do card)
 *   [data-pt-surface]   cor de fundo da página de origem atrás da cópia estática
 *   [data-pt-backdrop]  camada de fundo da origem que a cópia descarta quando há [data-pt-surface]
 *                       (ex.: degradê e véu da Home — o cinza do portfólio é pintado num canvas
 *                       WebGL, que não pode ser copiado; sem isto, a cópia mostraria o degradê
 *                       azul da Hero que fica por baixo)
 *   [data-pt-after]     detalhe que só existe no destino (ex.: selo sobre a foto): entra
 *                       suavemente depois do pouso, em vez de surgir de repente
 *
 * Sequência (ida ou volta, por clique ou pelo botão voltar do navegador):
 *   1. início: cópia estática da página atual (camada abaixo do fluido) + cópia do elemento
 *      compartilhado (camada de voo); o original some. A navegação acontece em seguida — não
 *      espera o voo.
 *   2. chegada (rota nova montada): scroll do destino (0 ou o salvo, com o Lenis), a cópia da
 *      página anterior sai (fade + desfoque) revelando a nova, que faz as próprias entradas;
 *   3. voo: posição, tamanho, recorte e raio interpolados até o destino, medido a cada quadro;
 *   4. pouso: o destino aparece (imagem já carregada) e a cópia some no quadro seguinte.
 *
 * O fluido, o header e o WhatsApp vivem no layout: continuam ativos durante toda a transição.
 * Com prefers-reduced-motion, nada é interceptado (navegação normal).
 */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** geometria do elemento compartilhado (coordenadas da viewport) */
interface Shape {
  frame: Box;
  /** imagem relativa à caixa */
  image: Box;
  radius: number;
}

interface Run {
  key: string;
  /** pathname esperado na chegada */
  to: string;
  restoreY: number;
  source: HTMLElement | null;
  from: Shape | null;
  clone: { root: HTMLElement; tilt: HTMLElement; img: HTMLImageElement } | null;
  startedAt: number;
  arrived: boolean;
  target: HTMLElement | null;
  foundAt: number;
  flightStart: number;
  fallback: Shape | null;
  landingSince: number;
  imageReady: boolean;
  raf: number;
  unblock: () => void;
}

export interface ReturnRecord {
  from: string;
  to: string;
  key: string;
  scrollY: number;
}

const STORE_KEY = "lastro:page-transition";
const SKIP_FADE = "ptSkipFade";

let layers: { snapshot: HTMLElement; flight: HTMLElement } | null = null;
let run: Run | null = null;

/* ------------------------------------------------------------------ utilidades */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

function lerpBox(a: Box, b: Box, t: number): Box {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) };
}

function lerpShape(a: Shape, b: Shape, t: number): Shape {
  return { frame: lerpBox(a.frame, b.frame, t), image: lerpBox(a.image, b.image, t), radius: lerp(a.radius, b.radius, t) };
}

/** cubic-bezier(x1, y1, x2, y2) → função de easing (Newton + bisseção) */
function bezier([x1, y1, x2, y2]: readonly [number, number, number, number]) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i += 1) {
      const d = slopeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= (sampleX(t) - x) / d;
    }
    if (t < 0 || t > 1 || Math.abs(sampleX(t) - x) > 1e-4) {
      let lo = 0;
      let hi = 1;
      t = x;
      for (let i = 0; i < 24; i += 1) {
        if (sampleX(t) < x) lo = t;
        else hi = t;
        t = (lo + hi) / 2;
      }
    }
    return sampleY(t);
  };
}

const ease = bezier(C.easing);

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** visível (fora de rotas ocultas pelo Next e fora das camadas da transição) */
function isLive(el: HTMLElement) {
  return el.getClientRects().length > 0 && !el.closest("[data-pt-layer]");
}

export function findShared(key: string, exclude?: HTMLElement | null): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>("[data-pt-key]")) {
    if (el !== exclude && el.dataset.ptKey === key && isLive(el)) return el;
  }
  return null;
}

function imageBox(el: HTMLElement) {
  return el.querySelector<HTMLElement>("[data-pt-image]") ?? el;
}

function imageElement(el: HTMLElement): HTMLImageElement | null {
  const box = imageBox(el);
  return box instanceof HTMLImageElement ? box : box.querySelector("img");
}

/** mede a caixa e a imagem (offsets: ignoram transforms de hover/entrada) */
function measure(el: HTMLElement): Shape {
  const rect = el.getBoundingClientRect();
  const img = imageBox(el);
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = img;
  while (node && node !== el) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  if (node !== el) {
    const r = img.getBoundingClientRect();
    x = r.left - rect.left;
    y = r.top - rect.top;
  }
  const clip = el.querySelector<HTMLElement>("[data-pt-clip]") ?? el;
  return {
    frame: { x: rect.left, y: rect.top, w: rect.width, h: rect.height },
    image: { x, y, w: img.offsetWidth || rect.width, h: img.offsetHeight || rect.height },
    radius: parseFloat(getComputedStyle(clip).borderTopLeftRadius) || 0,
  };
}

/** posição provisória enquanto o destino não existe: centro da tela, mesma proporção */
function provisional(from: Shape): Shape {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scale = Math.min((vw * 0.64) / from.frame.w, (vh * 0.6) / from.frame.h);
  const w = from.frame.w * scale;
  const h = from.frame.h * scale;
  return {
    frame: { x: (vw - w) / 2, y: (vh - h) / 2, w, h },
    image: { x: from.image.x * scale, y: from.image.y * scale, w: from.image.w * scale, h: from.image.h * scale },
    radius: from.radius,
  };
}

/* ------------------------------------------------------------------ scroll e entrada */

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

/** bloqueia o scroll do usuário durante o voo (sem esconder a barra: nada de layout shift) */
function blockInput() {
  const stop = (event: Event) => {
    if (event instanceof KeyboardEvent && !SCROLL_KEYS.has(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const options = { capture: true, passive: false } as const;
  window.addEventListener("wheel", stop, options);
  window.addEventListener("touchmove", stop, options);
  window.addEventListener("keydown", stop, options);
  return () => {
    window.removeEventListener("wheel", stop, options);
    window.removeEventListener("touchmove", stop, options);
    window.removeEventListener("keydown", stop, options);
  };
}

/** scroll imediato, sincronizado com o Lenis (sem inércia pendente) */
function jumpTo(y: number) {
  const lenis = getSmoothScroll();
  window.scrollTo({ top: y, behavior: "instant" });
  lenis?.scrollTo(y, { immediate: true, force: true });
}

/* ------------------------------------------------------------------ camadas */

/** cópia estática da página atual, para sair com animação depois que a rota trocar */
function snapshotPage(key: string, surface: string) {
  if (!layers) return;
  const main = document.getElementById("conteudo");
  if (!main) return;
  const rect = main.getBoundingClientRect();
  const page = document.createElement("div");
  page.style.cssText = `position:absolute;left:${rect.left}px;top:${rect.top}px;width:${main.clientWidth}px;`;

  for (const child of Array.from(main.children)) {
    if (getComputedStyle(child).display === "none") continue; // rotas ocultas pelo Next
    page.append(child.cloneNode(true));
  }

  // nada vivo nem interativo na cópia; sem sinais que outras partes do site leem
  page.querySelectorAll("video, canvas, iframe, audio, script, noscript").forEach((el) => el.remove());
  // a cor da origem (surface) substitui as camadas de fundo — inclusive as pintadas em canvas
  if (surface) page.querySelectorAll("[data-pt-backdrop]").forEach((el) => el.remove());
  page.querySelectorAll<HTMLElement>("[data-pt-key]").forEach((el) => {
    if (el.dataset.ptKey === key) el.style.visibility = "hidden";
    el.removeAttribute("data-pt-key");
  });
  page.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  page.querySelectorAll("[data-header-theme], [data-header-variant]").forEach((el) => {
    el.removeAttribute("data-header-theme");
    el.removeAttribute("data-header-variant");
  });

  layers.snapshot.getAnimations().forEach((a) => a.cancel());
  layers.snapshot.style.backgroundColor = surface;
  layers.snapshot.replaceChildren(page);
}

function leaveSnapshot() {
  const layer = layers?.snapshot;
  if (!layer || !layer.childElementCount) return;
  const animation = layer.animate(
    [
      { opacity: 1, filter: "blur(0px)", transform: "scale(1)" },
      { opacity: 0, filter: `blur(${C.leave.blur}px)`, transform: `scale(${C.leave.scale})` },
    ],
    { duration: C.leave.duration, easing: C.leave.easing, fill: "forwards" },
  );
  animation.onfinish = () => {
    layer.replaceChildren();
    layer.style.backgroundColor = "";
    animation.cancel();
  };
}

function clearSnapshot() {
  if (!layers) return;
  layers.snapshot.getAnimations().forEach((a) => a.cancel());
  layers.snapshot.replaceChildren();
  layers.snapshot.style.backgroundColor = "";
}

function createClone(source: HTMLElement, from: Shape) {
  if (!layers) return null;
  const src = imageElement(source);
  const root = document.createElement("div");
  const tilt = document.createElement("div");
  const img = document.createElement("img");
  root.style.cssText = "position:absolute;left:0;top:0;will-change:transform,width,height;";
  tilt.style.cssText = "position:absolute;inset:0;overflow:hidden;transform-origin:50% 50%;";
  img.style.cssText = "position:absolute;max-width:none;object-fit:cover;user-select:none;";
  img.alt = "";
  img.decoding = "sync";
  img.draggable = false;
  if (src) img.src = src.currentSrc || src.src;

  // inclinação atual (3D tilt) → neutra, em paralelo ao início do voo
  const transformed = source.querySelector<HTMLElement>("[data-pt-transform]");
  const current = transformed ? getComputedStyle(transformed).transform : "none";
  tilt.append(img);
  root.append(tilt);
  layers.flight.append(root);
  render({ root, tilt, img }, from);

  root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: C.cloneFadeIn, easing: "ease-out" });
  if (current && current !== "none") {
    tilt.animate([{ transform: current }, { transform: "none" }], {
      duration: C.neutralize,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
  }
  return { root, tilt, img };
}

function render(clone: NonNullable<Run["clone"]>, shape: Shape) {
  const { frame, image, radius } = shape;
  clone.root.style.transform = `translate3d(${frame.x}px, ${frame.y}px, 0)`;
  clone.root.style.width = `${frame.w}px`;
  clone.root.style.height = `${frame.h}px`;
  clone.tilt.style.borderRadius = `${radius}px`;
  clone.img.style.left = `${image.x}px`;
  clone.img.style.top = `${image.y}px`;
  clone.img.style.width = `${image.w}px`;
  clone.img.style.height = `${image.h}px`;
}

/* ------------------------------------------------------------------ ciclo */

/** desliga (inline) as entradas de carregamento do elemento que pousou e dos seus filhos */
function settle(target: HTMLElement) {
  const intro = ".intro-rise, .intro-fade";
  const els = Array.from(target.querySelectorAll<HTMLElement>(intro));
  if (target.matches(intro)) els.push(target);
  els.forEach((el) => {
    el.style.animation = "none";
  });
}

function finish(current: Run, { fadeClone = false } = {}) {
  cancelAnimationFrame(current.raf);
  current.unblock();
  if (current.source) delete current.source.dataset.ptActive;
  const target = current.target;
  if (target) {
    if (!fadeClone) {
      // Já está no estado final: as entradas de carregamento (.intro-*) não podem recomeçar.
      // Ao sair de [data-pt-active] (animation: none), o navegador reiniciaria a animação do
      // zero (opacidade 0) → "piscada". Inline ANTES de liberar: não depende do CSS global.
      settle(target);
      target.dataset.ptSettled = "";
      target.dataset.ptLanded = "";
      window.setTimeout(() => delete target.dataset.ptLanded, 1500);
    }
    delete target.dataset.ptActive;
  }
  const clone = current.clone;
  if (clone) {
    if (fadeClone) {
      const a = clone.root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
      a.onfinish = () => clone.root.remove();
    } else {
      // o destino já foi pintado neste quadro: a cópia sai no próximo, sem piscar
      requestAnimationFrame(() => clone.root.remove());
    }
  }
  if (run === current) run = null;
}

function tick(now: number) {
  const current = run;
  if (!current) return;
  current.raf = requestAnimationFrame(tick);

  // a rota não trocou (ex.: entrada do histórico que o router ignora): desfaz a transição em
  // vez de deixar a cópia da página anterior presa sobre a página atual
  if (!current.arrived && now - current.startedAt > C.maxArrive) {
    finish(current, { fadeClone: true });
    leaveSnapshot();
    return;
  }

  const { clone, from } = current;
  if (!clone || !from) return;

  if (!current.target && current.arrived) {
    const target = findShared(current.key, current.source);
    if (target) {
      current.target = target;
      current.foundAt = now;
      target.dataset.ptActive = "";
    }
  }

  if (!current.flightStart) {
    if (current.target || now - current.startedAt > C.maxWait) {
      current.flightStart = now;
      if (!current.target) current.fallback = provisional(from);
    } else {
      return; // ainda no lugar de origem (o destino aparece em instantes)
    }
  }

  let to: Shape;
  if (current.target) {
    const actual = measure(current.target);
    to = current.fallback
      ? lerpShape(current.fallback, actual, smooth(clamp01((now - current.foundAt) / C.retarget)))
      : actual;
  } else {
    to = current.fallback ?? from;
  }

  const p = clamp01((now - current.flightStart) / C.duration);
  render(clone, lerpShape(from, to, ease(p)));
  if (p < 1) return;

  // fim do voo: o scroll volta ao visitante (a cópia acompanha o destino, medido a cada quadro)
  current.unblock();
  current.unblock = () => {};

  if (!current.target) {
    if (now - current.flightStart > C.duration + C.giveUpAfter) finish(current, { fadeClone: true });
    return;
  }
  if (current.fallback && now - current.foundAt < C.retarget) return;

  // pouso: a cópia (mesma foto) fica no lugar até a imagem do destino estar carregada E
  // decodificada — nunca aparece um quadro vazio
  if (!current.landingSince) {
    current.landingSince = now;
    const img = imageElement(current.target);
    if (!img) current.imageReady = true;
    else {
      const decode = () => img.decode().catch(() => undefined).then(() => (current.imageReady = true));
      if (img.complete && img.naturalWidth > 0) decode();
      else {
        img.addEventListener("load", decode, { once: true });
        img.addEventListener("error", () => (current.imageReady = true), { once: true });
      }
    }
  }
  if (!current.imageReady && now - current.landingSince < C.maxImageWait) return;
  finish(current);
}

/* ------------------------------------------------------------------ API */

export function registerLayers(snapshot: HTMLElement, flight: HTMLElement) {
  layers = { snapshot, flight };
  return () => {
    if (run) finish(run);
    clearSnapshot();
    layers = null;
  };
}

export function canTransition() {
  return !!layers && !reducedMotion();
}

/**
 * Inicia a transição a partir do elemento compartilhado `source` (ou sem ele: só a página).
 * Retorna false se a transição não pode acontecer (a navegação segue normal).
 */
export function beginPageTransition({
  key,
  to,
  source,
  restoreY,
}: {
  key: string;
  to: string;
  source: HTMLElement | null;
  restoreY: number;
}): boolean {
  if (!canTransition()) return false;
  if (run) finish(run);

  // o elemento só voa se estiver na tela (ou perto dela)
  let from: Shape | null = null;
  if (source && isLive(source)) {
    const shape = measure(source);
    const vh = window.innerHeight;
    if (shape.frame.y < vh * 1.5 && shape.frame.y + shape.frame.h > -vh * 0.5) from = shape;
  }

  // a inércia do scroll para aqui (a página de origem fica exatamente onde está)
  getSmoothScroll()?.scrollTo(window.scrollY, { immediate: true, force: true });

  const surface = source?.closest<HTMLElement>("[data-pt-surface]")?.dataset.ptSurface ?? "";
  snapshotPage(key, surface);

  const current: Run = {
    key,
    to,
    restoreY,
    source: from ? source : null,
    from,
    clone: null,
    startedAt: performance.now(),
    arrived: false,
    target: null,
    foundAt: 0,
    flightStart: 0,
    fallback: null,
    landingSince: 0,
    imageReady: false,
    raf: 0,
    unblock: blockInput(),
  };
  if (source && from) {
    current.clone = createClone(source, from);
    source.dataset.ptActive = "";
  }
  run = current;
  current.raf = requestAnimationFrame(tick);
  return true;
}

/** a rota mudou (layout effect, no mesmo commit em que a página nova aparece) */
export function arrive(pathname: string) {
  const current = run;
  if (!current || current.arrived) return;
  if (pathname !== current.to) {
    finish(current, { fadeClone: true });
    clearSnapshot();
    return;
  }
  current.arrived = true;
  jumpTo(current.restoreY);
  // a página nova não repete o fade de entrada do fundo: quem faz a passagem é a transição
  const main = document.getElementById("conteudo");
  main?.querySelectorAll<HTMLElement>(":scope > *").forEach((child) => {
    if (getComputedStyle(child).display !== "none") child.dataset[SKIP_FADE] = "";
  });
  leaveSnapshot();
  if (!current.clone) finish(current);
}

/* ------------------------------------------------------------------ retorno */

export function saveReturn(record: ReturnRecord) {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(record));
  } catch {
    // sem sessionStorage: só não haverá transição de volta
  }
}

export function readReturn(): ReturnRecord | null {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as ReturnRecord) : null;
  } catch {
    return null;
  }
}
