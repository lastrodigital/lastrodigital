import { PortfolioCard } from "./PortfolioCard";
import { PortfolioFx } from "./PortfolioFx";
import { portfolioProjects } from "./portfolio.data";
import styles from "./Portfolio.module.css";

/**
 * Portfólio — Figma: Cases (392:11), headline "nosso trabalho" (392:96), grid de cards.
 *
 * Conteúdo PROVISÓRIO (portfolio.data.ts): thumbnails do Figma com títulos genéricos, sem
 * links (as páginas dos cases ainda não existem). O conteúdo virá do CMS.
 *
 * Server Component. Fica dentro do palco da Home (HomeStage): as camadas fixas do palco
 * (cinza #2B2D2E depois da tinta) servem de fundo. A headline fica presa no centro da tela e
 * aparece em fade quando a tela chega ao cinza; quando os cases sobem até ela, tudo segue o
 * scroll.
 *
 * Interações dos cards (entrada, 3D tilt, Water Ripple): PortfolioFx, uma folha client que
 * só adiciona comportamento ao HTML já renderizado — sem ela, o grid continua completo.
 */
export function Portfolio() {
  const projects = [...portfolioProjects].sort((a, b) => a.order - b.order);

  return (
    <section
      id="portfolio"
      className={styles.portfolio}
      aria-labelledby="portfolio-title"
      data-header-theme="dark"
    >
      <div className={styles.intro}>
        {/* presa no centro da tela; aparece em fade quando a tinta se dilui no cinza */}
        <div className={styles.heading}>
          <h2 id="portfolio-title" className={styles.title}>
            nosso trabalho
          </h2>
        </div>
        <div className={styles.hold} aria-hidden="true" />
      </div>

      <ul className={styles.grid} data-portfolio-grid>
        {projects.map((project) => (
          <PortfolioCard key={project.id} project={project} />
        ))}
      </ul>

      <PortfolioFx />
    </section>
  );
}
