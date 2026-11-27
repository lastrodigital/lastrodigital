"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Hero.module.css";

/**
 * Vídeo do polvo da Hero — origem: public/assets/videos/back_polvo_04.mp4 (4K, fundo preto).
 * Versões web em public/assets/videos/hero/ (sem áudio, ponto de preto em 2,5%).
 *
 * Seleção de fonte (o navegador usa a primeira que casa com `media` e que consegue tocar):
 *   - telas que pedem mais de ~2400px físicos → 2160p; demais → 1080p;
 *   - HEVC (decodificação por hardware: Safari, Chrome/Edge com suporte de HW)
 *     → VP9 (Chrome/Firefox/Edge) → H.264 (fallback universal, só 1080p).
 *
 * - Só baixa/toca quando o usuário não pede movimento reduzido nem economia de dados;
 *   caso contrário, o poster estático (HeroBackground, renderizado no servidor) permanece.
 * - Fica invisível até o primeiro quadro tocar, para não "piscar" sobre o poster.
 * - Pausa quando a aba fica oculta.
 */
const HIGH_RES = "(min-width: 2400px), (min-width: 1200px) and (min-resolution: 2dppx)";
const BASE = "/assets/videos/hero/hero-polvo";

type NavigatorWithConnection = Navigator & { connection?: { saveData?: boolean } };

export function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as NavigatorWithConnection).connection?.saveData === true;

    const sync = () => {
      if (reduced.matches || saveData || document.hidden) {
        video.pause();
        if (reduced.matches) setVisible(false);
        return;
      }
      video.play().catch(() => {
        /* autoplay bloqueado: o poster continua visível */
      });
    };

    sync();
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <video
      ref={ref}
      className={styles.video}
      data-visible={visible || undefined}
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      onPlaying={() => setVisible(true)}
    >
      <source media={HIGH_RES} src={`${BASE}-2160.hevc.mp4`} type='video/mp4; codecs="hvc1"' />
      <source media={HIGH_RES} src={`${BASE}-2160.vp9.webm`} type='video/webm; codecs="vp9"' />
      <source src={`${BASE}-1080.hevc.mp4`} type='video/mp4; codecs="hvc1"' />
      <source src={`${BASE}-1080.vp9.webm`} type='video/webm; codecs="vp9"' />
      <source src={`${BASE}-1080.h264.mp4`} type="video/mp4" />
    </video>
  );
}
