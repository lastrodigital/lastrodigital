/**
 * Shaders do véu de tinta (palco da Home, transição Sobre → portfólio).
 *
 * Saída: cor pré-multiplicada com alfa = cobertura. O véu fica ACIMA do degradê e
 * ABAIXO do vídeo em Screen: onde ele é opaco e preto, o vídeo aparece como foi renderizado
 * (a tinta cinza-escura do vídeo volta a ser escura, em vez de clarear o azul).
 * Cobertura total (portfólio): a cor final, sólida (uColor = #2B2D2E). A passagem da tinta
 * para esse cinza é feita pela camada de acabamento do palco, acima do vídeo.
 *
 * Totalmente determinístico: depende só do quadro do vídeo (uFrame) e da viewport.
 * Sem tempo real nem simulação → o scroll reverso refaz exatamente o mesmo caminho.
 */

export const inkVertex = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  // origem no canto superior esquerdo (mesma convenção do vídeo/CSS)
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const inkFragment = /* glsl */ `
precision highp float;
varying vec2 vUv;

uniform sampler2D uAtlas;   // máscara da tinta extraída do vídeo, 1 tile por quadro
uniform float uHasAtlas;
uniform vec2 uTile;         // tamanho de um tile no atlas (uv)
uniform vec2 uInset;        // meio texel dentro do tile (evita vazar para o vizinho)
uniform vec4 uTiles;        // (coluna, linha) do quadro A e do quadro B
uniform float uMix;         // interpolação A → B
uniform vec4 uCover;        // uv da tela → uv do vídeo (object-fit: cover + object-position)
uniform float uAspect;      // proporção do vídeo (16/9)
uniform float uFrame;       // quadro do vídeo (fracionário)
uniform vec3 uCloud;        // centro da nuvem (uv do vídeo) e raio
uniform float uHalo;        // força do halo escuro em volta da nuvem
uniform float uDark;        // escurecimento global do fundo
uniform float uFull;        // 1 = cobertura total
uniform vec3 uColor;        // cor final (fundo do portfólio)

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = r * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}

float matte(vec2 tile, vec2 uv) {
  uv = clamp(uv, uInset, 1.0 - uInset);
  return texture2D(uAtlas, (tile + uv) * uTile).r;
}

void main() {
  if (uFull > 0.5) {
    gl_FragColor = vec4(uColor, 1.0);
    return;
  }
  vec2 v = vUv * uCover.xy + uCover.zw;
  float t = uFrame;

  // turbulência: deformação do domínio que evolui com o quadro (vórtices suaves)
  vec2 q = vec2(fbm(v * vec2(3.2, 1.8) + vec2(0.0, t * 0.045)),
                fbm(v * vec2(3.2, 1.8) + vec2(5.2, 1.3) - vec2(t * 0.038, 0.0)));
  vec2 w = v + (q - 0.5) * vec2(0.05, 0.08);

  // nuvem: a tinta real do vídeo, com bordas irregulares e variação de densidade
  float ink = 0.0;
  if (uHasAtlas > 0.5) {
    float m = mix(matte(uTiles.xy, w), matte(uTiles.zw, w), uMix);
    float n = fbm(v * vec2(9.0, 5.0) + q * 2.5 + t * 0.03);
    ink = smoothstep(0.42, 0.9, m + (n - 0.5) * 0.45);
    ink *= 0.9 + 0.1 * smoothstep(0.25, 0.75, n);
  }

  // halo: o fundo escurece a partir da nuvem, com contorno orgânico (não é um fade plano)
  vec2 d = (v - uCloud.xy) * vec2(uAspect, 1.0);
  float r = length(d) + (fbm(v * 2.4 + q + t * 0.02) - 0.5) * 0.35;
  float halo = (1.0 - smoothstep(uCloud.z * 0.8, uCloud.z * 2.2, r)) * uHalo;

  // escurecimento global: entra pelas regiões mais densas primeiro
  float g = fbm(v * 1.7 + t * 0.015);
  float dark = smoothstep(0.0, 1.0, uDark * 1.35 - (1.0 - g) * 0.35);

  float a = clamp(max(ink, max(halo * 0.6, dark)), 0.0, 1.0);
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}
`;
