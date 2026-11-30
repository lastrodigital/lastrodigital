import type { CSSProperties } from "react";
import Image from "next/image";
import styles from "./Portfolio.module.css";

/**
 * Portfólio — Figma: Frame 55 (368:23), headline "nosso trabalho" (368:26), grid (368:21).
 *
 * PROVISÓRIO: cards de exemplo do Figma, sem títulos/links. Nesta etapa a seção existe
 * para validar a passagem cinematográfica Sobre → portfólio. O conteúdo virá do CMS.
 *
 * Server Component. Fica dentro do palco da Home (HomeStage): as camadas fixas do palco
 * (pretas depois da tinta) servem de fundo. A headline fica presa no centro da tela e aparece
 * em fade quando a tela fica preta; quando os cases sobem até ela, tudo segue o scroll.
 */

const projects = [
  {
    key: "calzone-1",
    src: "/assets/images/portfolio-calzone.jpg",
    width: 1200,
    height: 896,
    alt: "Mulher sorrindo enquanto come um calzone com queijo derretido",
    crop: styles.cropCalzone,
  },
  {
    key: "bike-1",
    src: "/assets/images/portfolio-bike.jpg",
    width: 1600,
    height: 1195,
    alt: "Pai e filho andando de bicicleta em um parque",
    crop: styles.cropBike,
  },
  {
    key: "calzone-2",
    src: "/assets/images/portfolio-calzone.jpg",
    width: 1200,
    height: 896,
    alt: "Mulher sorrindo enquanto come um calzone com queijo derretido",
    crop: styles.cropCalzone,
  },
  {
    key: "bike-2",
    src: "/assets/images/portfolio-bike.jpg",
    width: 1600,
    height: 1195,
    alt: "Pai e filho andando de bicicleta em um parque",
    crop: styles.cropBike,
  },
];

export function Portfolio() {
  return (
    <section
      id="portfolio"
      className={styles.portfolio}
      aria-labelledby="portfolio-title"
      data-header-theme="dark"
    >
      <div className={styles.intro}>
        {/* presa no centro da tela; aparece em fade quando a tinta deixa a tela preta */}
        <div className={styles.heading}>
          <h2 id="portfolio-title" className={styles.title}>
            nosso trabalho
          </h2>
        </div>
        <div className={styles.hold} aria-hidden="true" />
      </div>

      <ul className={styles.grid}>
        {projects.map((project, index) => (
          <li
            key={project.key}
            className={styles.card}
            data-reveal
            data-reveal-at="0.15"
            // entrada ao rolar: coluna da direita um pouco depois da esquerda
            style={{ "--reveal-delay": `${(index % 2) * 140}ms` } as CSSProperties}
          >
            <Image
              src={project.src}
              alt={project.alt}
              width={project.width}
              height={project.height}
              sizes="(min-width: 768px) 56vw, 150vw"
              className={`${styles.image} ${project.crop}`}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
