"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import type { CaseLoopVideoBlock } from "./case.data";
import styles from "./CaseStudy.module.css";

/**
 * Vídeo em loop, sem som, na área do player — Figma: case-004, 533:50 (quadro #000) + play
 * (533:115). Pedido do designer: o vídeo roda em loop dentro do quadro, sem som.
 *
 * Toca sozinho enquanto o quadro está perto da tela e pausa fora dela (IntersectionObserver),
 * sem controles. Nada é baixado antes de o quadro se aproximar (`preload="none"`; o `play()`
 * dispara o carregamento). Antes disso aparece o primeiro quadro do vídeo (pôster).
 *
 * Com reduced-motion o vídeo não toca sozinho: fica no primeiro quadro com o play do Figma;
 * clicar inicia o loop (o play sai em fade). Sem JavaScript: só o pôster.
 *
 * PROVISÓRIO: o play só aparece com reduced-motion (com o vídeo tocando sozinho, um botão de
 * play não faria sentido); distância de pré-carregamento (300 px).
 */
export function CaseLoopVideo({
  block,
  playStyle,
}: {
  block: CaseLoopVideoBlock;
  /** posição do play no quadro (% do Figma, calculada no servidor) */
  playStyle: CSSProperties;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  /** reduced-motion: o visitante iniciou o loop pelo play */
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced && !started) return;

    let visible = false;
    const play = () => {
      if (visible && !document.hidden) video.play().catch(() => {});
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) play();
        else video.pause();
      },
      { rootMargin: "300px 0px" },
    );
    const onVisibility = () => (document.hidden ? video.pause() : play());

    observer.observe(video);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      video.pause();
    };
  }, [started]);

  return (
    <>
      <video
        ref={videoRef}
        className={styles.video}
        poster={block.poster}
        preload="none"
        muted
        loop
        playsInline
        disablePictureInPicture
        aria-label={block.title}
      >
        {block.sources.map((source) => (
          <source key={source.src} src={source.src} type={source.type} />
        ))}
      </video>

      <button
        type="button"
        className={`${styles.play} ${styles.loopPlay}`}
        style={playStyle}
        data-started={started ? "" : undefined}
        onClick={() => setStarted(true)}
        disabled={started}
        aria-label={`Reproduzir: ${block.title}`}
      >
        <Image
          src={block.play.src}
          alt=""
          width={block.play.rect.width}
          height={block.play.rect.height}
          unoptimized
        />
      </button>
    </>
  );
}
