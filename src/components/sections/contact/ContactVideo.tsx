"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import styles from "./Contact.module.css";

const intro = { "--intro-delay": "var(--intro-loop)", "--intro-duration": "1600ms" } as CSSProperties;

/** a partir daqui o polvo aparece (abaixo dele, sem layout no Figma, fica oculto — PROVISÓRIO) */
const DESKTOP = "(min-width: 1024px)";

/**
 * Polvo da página de contato — vídeo `polvo_contato` no lugar da imagem de marcação do Figma
 * ("image 40", 541:341). Pedido do designer: loop fixo na página, com efeito "light"
 * (mix-blend-mode: screen — o fundo preto do vídeo some sobre o degradê).
 *
 * Loop recortado do original: quadros 10 → 205 (8,17 s a 24 qps). O clipe inteiro dava um salto
 * do último quadro para o primeiro; nesse trecho o último quadro emenda no primeiro com a
 * diferença de um quadro comum.
 *
 * Toca em loop, sem som, só no desktop, com a aba visível e sem reduced-motion (aí fica o
 * pôster = 1º quadro). Nada é baixado onde o vídeo não aparece (`preload="none"`; o `play()`
 * dispara o carregamento).
 */
export function ContactVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const desktop = window.matchMedia(DESKTOP);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = () => {
      if (desktop.matches && !reduced.matches && !document.hidden) video.play().catch(() => {});
      else video.pause();
    };

    sync();
    desktop.addEventListener("change", sync);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      desktop.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, []);

  return (
    <video
      ref={videoRef}
      className={`${styles.video} intro-fade`}
      style={intro}
      poster="/assets/images/contact-polvo-loop-poster.jpg"
      preload="none"
      muted
      loop
      playsInline
      disablePictureInPicture
      aria-hidden="true"
      tabIndex={-1}
    >
      <source src="/assets/videos/contact/polvo-contato-loop-1080.vp9.webm" type='video/webm; codecs="vp9"' />
      <source src="/assets/videos/contact/polvo-contato-loop-1080.h264.mp4" type="video/mp4" />
    </video>
  );
}
