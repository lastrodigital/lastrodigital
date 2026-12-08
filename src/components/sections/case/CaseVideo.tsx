"use client";

import { useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { photoSizes, type CaseVideoBlock } from "./case.data";
import styles from "./CaseStudy.module.css";

/**
 * Vídeo de um bloco do case — Figma: case-003, 532:50 (quadro parado + play 532:60).
 *
 * Antes do play: o quadro parado do Figma (recortado como as fotos) com o botão de play no
 * centro. Ao clicar: o vídeo toca no próprio quadro, com som e os controles nativos do
 * navegador; o quadro parado e o play saem em fade. No fim do vídeo, volta ao quadro parado.
 * Nada do vídeo é baixado antes do clique (`preload="none"`).
 *
 * PROVISÓRIO (o Figma só mostra o estado parado): comportamento ao clicar, controles nativos,
 * fade de 400 ms e ausência de hover no play.
 */
export function CaseVideo({
  block,
  posterStyle,
  playStyle,
}: {
  block: CaseVideoBlock;
  /** posição do quadro parado e do play no quadro (% do Figma, calculados no servidor) */
  posterStyle: CSSProperties;
  playStyle: CSSProperties;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  const start = () => {
    const video = videoRef.current;
    if (!video) return;
    setStarted(true);
    // o botão some: o foco vai para o player (controles pelo teclado)
    video.focus({ preventScroll: true });
    video.play().catch(() => setStarted(false));
  };

  return (
    <>
      <video
        ref={videoRef}
        className={styles.video}
        data-started={started ? "" : undefined}
        preload="none"
        playsInline
        controls={started}
        tabIndex={started ? 0 : -1}
        aria-hidden={started ? undefined : true}
        aria-label={block.title}
        onEnded={() => setStarted(false)}
      >
        {block.sources.map((source) => (
          <source key={source.src} src={source.src} type={source.type} />
        ))}
      </video>

      <div
        className={styles.videoCover}
        data-started={started ? "" : undefined}
      >
        <div className={styles.photo} style={posterStyle}>
          <Image
            src={block.poster.src}
            alt={block.poster.alt}
            fill
            sizes={photoSizes({ image: block.poster.image, frame: block.frame })}
            className={styles.photoImage}
          />
        </div>
        <button
          type="button"
          className={styles.play}
          style={playStyle}
          onClick={start}
          disabled={started}
          aria-label={`Assistir: ${block.title}`}
        >
          <Image
            src={block.play.src}
            alt=""
            width={block.play.rect.width}
            height={block.play.rect.height}
            unoptimized
          />
        </button>
      </div>
    </>
  );
}
