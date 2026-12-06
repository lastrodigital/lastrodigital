/**
 * Parâmetros das transições entre páginas (Shared Element + Seamless Page Transition).
 * Valores iniciais para avaliação — pedido do designer: 900–1200 ms, easing cinematográfico.
 */
export const pageTransition = {
  /** duração do voo do elemento compartilhado (ms) */
  duration: 1100,
  /** easing do voo — cubic-bezier (lento na saída e na chegada) */
  easing: [0.76, 0, 0.24, 1] as [number, number, number, number],

  /** a cópia do elemento aparece sobre o original (esconde o ripple sem salto) */
  cloneFadeIn: 160,
  /** inclinação 3D do card → neutra (ms), em paralelo ao início do voo */
  neutralize: 520,

  /** saída da página anterior (cópia estática): duração, desfoque e escala finais */
  leave: { duration: 650, blur: 10, scale: 1.015, easing: "cubic-bezier(0.33, 1, 0.68, 1)" },

  /** espera máxima pelo destino antes de começar o voo rumo a uma posição provisória (ms) */
  maxWait: 450,
  /** correção suave quando o destino aparece depois que o voo começou (ms) */
  retarget: 280,
  /** espera máxima pela imagem de destino carregada e decodificada antes de trocar (ms) */
  maxImageWait: 4000,
  /** desiste se o destino não aparecer (ms depois do fim do voo) */
  giveUpAfter: 1500,
  /**
   * desiste se a rota não trocar (ms desde o início): a cópia da página anterior sai e a
   * página atual continua — rede de segurança, não deveria acontecer
   */
  maxArrive: 5000,
} as const;
