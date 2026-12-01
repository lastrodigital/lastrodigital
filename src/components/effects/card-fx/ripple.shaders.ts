/**
 * Water Ripple — shaders (GLSL ES 1.0: roda em WebGL 1 e 2).
 *
 * Não desenha círculos: desloca as coordenadas UV da thumbnail. Cada ondulação é um trem de
 * ondas concêntricas que nasce num ponto, se propaga (frente = velocidade × idade) e perde
 * amplitude com o tempo (dissipação), com a distância e atrás da frente. O deslocamento é
 * radial, proporcional ao seno da fase — a refração de uma superfície de água inclinada.
 *
 * Duas listas de fontes, com a mesma física:
 *   u_ripples — ondas principais (entrada do cursor e secundárias), duração u_duration;
 *   u_wake    — rastro: muitas fontes fracas e curtas deixadas ao longo do caminho do cursor;
 *               somadas, formam a esteira de um dedo arrastado na água (duração u_wakeLife).
 * Ao fim de cada duração a amplitude chega exatamente a zero (a imagem volta a ser a original).
 */

export const MAX_RIPPLES = 8;
export const MAX_WAKE = 40;

export const rippleVertex = /* glsl */ `
attribute vec2 a_position;
varying vec2 v_uv;

void main() {
  // y para baixo, como no DOM
  v_uv = vec2(a_position.x * 0.5 + 0.5, 0.5 - a_position.y * 0.5);
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

export const rippleFragment = /* glsl */ `
precision highp float;

#define MAX_RIPPLES ${MAX_RIPPLES}
#define MAX_WAKE ${MAX_WAKE}

varying vec2 v_uv;

uniform sampler2D u_image;
// uv da imagem = uv do card * u_map.xy + u_map.zw (enquadramento idêntico ao CSS)
uniform vec4 u_map;
// altura / largura do card (as posições usam a largura do card como unidade)
uniform float u_aspect;
// x, y (larguras de card), idade (s), força (0–1)
uniform vec4 u_ripples[MAX_RIPPLES];
uniform int u_count;
uniform vec4 u_wake[MAX_WAKE];
uniform int u_wakeCount;

uniform float u_amplitude;
uniform float u_wavenumber;
uniform float u_speed;
uniform float u_duration;
uniform float u_dissipation;
uniform float u_train;
uniform float u_wakeLife;
uniform float u_shading;
// tamanho real da textura (px) e se a imagem está sendo ampliada (1) ou reduzida (0)
uniform vec2 u_texSize;
uniform float u_bicubic;

/*
 * Catmull-Rom em 9 leituras bilineares (técnica de M. Pettineo). Na ampliação, o navegador
 * filtra a <img> com um filtro cúbico; o bilinear puro ficaria visivelmente mais macio quando
 * o canvas substitui a imagem.
 */
vec3 sampleBicubic(vec2 uv) {
  vec2 samplePos = uv * u_texSize;
  vec2 texPos1 = floor(samplePos - 0.5) + 0.5;
  vec2 f = samplePos - texPos1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 p0 = (texPos1 - 1.0) / u_texSize;
  vec2 p3 = (texPos1 + 2.0) / u_texSize;
  vec2 p12 = (texPos1 + w2 / w12) / u_texSize;

  vec3 c = vec3(0.0);
  c += texture2D(u_image, vec2(p0.x, p0.y)).rgb * w0.x * w0.y;
  c += texture2D(u_image, vec2(p12.x, p0.y)).rgb * w12.x * w0.y;
  c += texture2D(u_image, vec2(p3.x, p0.y)).rgb * w3.x * w0.y;
  c += texture2D(u_image, vec2(p0.x, p12.y)).rgb * w0.x * w12.y;
  c += texture2D(u_image, vec2(p12.x, p12.y)).rgb * w12.x * w12.y;
  c += texture2D(u_image, vec2(p3.x, p12.y)).rgb * w3.x * w12.y;
  c += texture2D(u_image, vec2(p0.x, p3.y)).rgb * w0.x * w3.y;
  c += texture2D(u_image, vec2(p12.x, p3.y)).rgb * w12.x * w3.y;
  c += texture2D(u_image, vec2(p3.x, p3.y)).rgb * w3.x * w3.y;
  return clamp(c, 0.0, 1.0);
}

/*
 * Uma fonte de ondas em p. Retorna (deslocamento x, deslocamento y, inclinação).
 * Envelope no tempo: decai em exponencial lenta e termina com uma saída longa (smoothstep a
 * partir de 35% da vida) — a onda se desfaz sem corte perceptível.
 */
vec3 wave(vec2 p, vec4 r, float life, float wavelength) {
  float age = r.z;
  vec2 delta = p - r.xy;
  float dist = length(delta);
  float behind = u_speed * age - dist;
  if (behind <= 0.0 || age >= life) return vec3(0.0);

  vec2 dir = dist > 0.0001 ? delta / dist : vec2(0.0);
  float envFront = smoothstep(0.0, wavelength * 1.25, behind);
  float envTrain = exp(-behind / (u_train * wavelength));
  float envTime = exp(-u_dissipation * age) * (1.0 - smoothstep(life * 0.35, life, age));
  float envDist = 1.0 / (1.0 + 1.5 * dist);
  float envelope = r.w * envFront * envTrain * envTime * envDist;

  float phase = u_wavenumber * behind;
  return vec3(dir * sin(phase) * envelope, cos(phase) * envelope);
}

void main() {
  vec2 p = vec2(v_uv.x, v_uv.y * u_aspect);
  float wavelength = 6.2831853 / u_wavenumber;
  vec3 sum = vec3(0.0);

  for (int i = 0; i < MAX_RIPPLES; i++) {
    if (i >= u_count) break;
    sum += wave(p, u_ripples[i], u_duration, wavelength);
  }
  for (int i = 0; i < MAX_WAKE; i++) {
    if (i >= u_wakeCount) break;
    sum += wave(p, u_wake[i], u_wakeLife, wavelength);
  }

  // deslocamento em larguras de card → uv do card
  vec2 uv = v_uv + sum.xy * u_amplitude * vec2(1.0, 1.0 / u_aspect);
  vec2 imageUv = clamp(uv * u_map.xy + u_map.zw, 0.0, 1.0);
  vec3 color = u_bicubic > 0.5 ? sampleBicubic(imageUv) : texture2D(u_image, imageUv).rgb;
  color *= 1.0 + u_shading * sum.z;

  gl_FragColor = vec4(color, 1.0);
}
`;
