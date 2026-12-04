import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { portfolioProjects, verticalCrop, type PortfolioProject } from "@/components/sections/portfolio/portfolio.data";
import styles from "./MoreCases.module.css";

/** largura da thumbnail no Figma (445:88): 366 × 507.992 */
const THUMB_W = 366;
const THUMB_H = 507.992;

/** largura renderizada da imagem (cover × zoom), em vw do desktop — para o `sizes` */
function thumbSizes(project: PortfolioProject) {
  const { width, height } = project.thumbnail;
  const crop = verticalCrop(project);
  const coverW = Math.max(THUMB_W, THUMB_H * (width / height));
  const vw = Math.ceil(((coverW * crop.zoom) / 1440) * 100);
  return `(min-width: 1024px) ${vw}vw, 0px`;
}

/**
 * "+ cases" — Figma: sessao mais cases (447:92), no fim da página de case. Server Component.
 *
 * Lista todos os cases cadastrados (portfolio.data.ts, a mesma fonte do portfólio da Home —
 * virá do CMS), menos o que está aberto. Hover/foco numa linha: a faixa fica branca (445:87),
 * a thumbnail do case (a mesma da Home, 445:88) aparece com uma entrada de tamanho e a seta
 * (452:364) entra da esquerda para a direita. Só CSS: sem JavaScript tudo funciona.
 *
 * Fica fora do .shell da página: o degradê de fundo precisa ficar abaixo do fluido (z 0) e o
 * conteúdo acima (z 3). Como vem depois do grid da página, é aqui que o box de informações
 * e a navegação deixam de ficar presos.
 *
 * Linhas sem página (href null) não são links.
 */
export function MoreCases({ currentHref }: { currentHref: string }) {
  const projects = portfolioProjects
    .filter((project) => project.href !== currentHref)
    .sort((a, b) => a.order - b.order);

  return (
    <section className={styles.section} aria-labelledby="more-cases-title" data-header-theme="dark">
      <div className={styles.backdrop} aria-hidden="true" />

      <div className={styles.inner}>
        <h2 id="more-cases-title" className={styles.title} data-reveal="">
          + cases
        </h2>

        <ul className={styles.list} data-reveal-group="">
          {projects.map((project, index) => {
            const crop = verticalCrop(project);
            const surfaceStyle = {
              "--crop-x": crop.x,
              "--crop-y": crop.y,
              "--crop-zoom": crop.zoom,
              "--img-ratio": project.thumbnail.width / project.thumbnail.height,
            } as CSSProperties;

            const content = (
              <>
                <span className={styles.name}>{project.title}</span>
                {/* arrow_ (452:364) — 14.4 × 12; o SVG inclui a espessura do traço */}
                <span className={styles.arrow} aria-hidden="true">
                  <Image src="/assets/icons/arrow-case.svg" alt="" width={17} height={14} unoptimized />
                </span>
                <span className={styles.thumb} aria-hidden="true">
                  <span className={styles.surface} style={surfaceStyle}>
                    <Image
                      src={project.thumbnail.src}
                      alt=""
                      width={project.thumbnail.width}
                      height={project.thumbnail.height}
                      sizes={thumbSizes(project)}
                      draggable={false}
                      className={styles.image}
                    />
                  </span>
                </span>
              </>
            );

            return (
              <li
                key={project.id}
                className={styles.row}
                style={{ "--reveal-delay": `${index * 60}ms`, "--reveal-y": "16px" } as CSSProperties}
                data-reveal=""
              >
                {project.href ? (
                  <Link href={project.href} className={styles.link}>
                    {content}
                  </Link>
                ) : (
                  <span className={styles.link}>{content}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
