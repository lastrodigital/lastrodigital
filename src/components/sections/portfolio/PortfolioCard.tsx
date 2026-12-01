import type { CSSProperties } from "react";
import Image from "next/image";
import { cardFormats, type PortfolioProject } from "./portfolio.data";
import styles from "./PortfolioCard.module.css";

/**
 * Card do portfólio (Server Component). Camadas independentes — cada interação mexe só
 * na sua (ver PortfolioFx):
 *
 *   li      .item     GridItem      — posição/tamanho no grid (nunca animado)
 *   div     .reveal   RevealWrapper — entrada na viewport (scale + opacity)
 *   div     .tilt     TiltWrapper   — inclinação 3D (transform)
 *   a|div   .surface  MediaSurface  — thumbnail recortada (cantos arredondados); o Water
 *                                    Ripple desenha num canvas aqui dentro, sobre a imagem
 *
 * Sem `href`, o card não é link (não há páginas de case ainda).
 */
export function PortfolioCard({ project, priority = false }: { project: PortfolioProject; priority?: boolean }) {
  const { thumbnail, format } = project;
  const span = cardFormats[format];

  const itemStyle = {
    "--card-cols": span.cols,
    "--card-rows": span.rows,
  } as CSSProperties;

  const surfaceStyle = {
    "--crop-x": thumbnail.crop.x,
    "--crop-y": thumbnail.crop.y,
    "--crop-zoom": thumbnail.crop.zoom,
    "--img-ratio": thumbnail.width / thumbnail.height,
  } as CSSProperties;

  const media = (
    <Image
      src={thumbnail.src}
      alt={thumbnail.alt}
      width={thumbnail.width}
      height={thumbnail.height}
      // thumbnails ampliadas pelo enquadramento: até ~2× a largura do card (≈ 25vw no desktop)
      sizes="(min-width: 1024px) 50vw, (min-width: 768px) 70vw, 140vw"
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={styles.image}
      data-card-image
    />
  );

  return (
    <li className={styles.item} style={itemStyle} data-card={project.id} data-card-format={format}>
      <div className={styles.reveal} data-card-reveal>
        <div className={styles.tilt} data-card-tilt>
          {project.href ? (
            <a
              href={project.href}
              className={styles.surface}
              style={surfaceStyle}
              data-card-surface
              aria-label={`${project.title} — ${project.category}`}
            >
              {media}
            </a>
          ) : (
            <div className={styles.surface} style={surfaceStyle} data-card-surface>
              {media}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
