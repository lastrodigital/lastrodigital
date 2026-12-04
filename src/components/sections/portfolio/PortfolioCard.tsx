import type { CSSProperties } from "react";
import Image from "next/image";
import { TransitionLink, type TransitionPreload } from "@/components/animations/page-transition/TransitionLink";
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
 * `data-card-title` alimenta o tooltip que segue o cursor (PortfolioFx → card-tooltip).
 *
 * Sem `href`, o card não é link. Com `href`, abre o case com transição de elemento
 * compartilhado (page-transition): o card inteiro (`data-pt-key` = URL do case) cresce até a
 * foto de destaque do case, que tem a mesma chave.
 */
export function PortfolioCard({
  project,
  priority = false,
  transitionImage,
}: {
  project: PortfolioProject;
  priority?: boolean;
  /** foto de destaque do case (pré-carregada quando o visitante demonstra intenção) */
  transitionImage?: TransitionPreload;
}) {
  const { thumbnail, format } = project;
  const span = cardFormats[format];

  const itemStyle = {
    "--card-cols": span.cols,
    "--card-rows": span.rows,
    "--card-col": project.placement.col,
    "--card-row": project.placement.row,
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
      data-pt-image
    />
  );

  return (
    <li
      className={styles.item}
      style={itemStyle}
      data-card={project.id}
      data-card-format={format}
      data-card-title={project.title}
      data-pt-key={project.href ?? undefined}
    >
      <div className={styles.reveal} data-card-reveal>
        <div className={styles.tilt} data-card-tilt data-pt-transform>
          {project.href ? (
            <TransitionLink
              href={project.href}
              preloadImage={transitionImage}
              className={styles.surface}
              style={surfaceStyle}
              data-card-surface
              data-pt-clip
              aria-label={project.title}
            >
              {media}
            </TransitionLink>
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
