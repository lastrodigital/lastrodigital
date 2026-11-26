import Image from "next/image";
import { HeroBackground } from "./HeroBackground";
import styles from "./Hero.module.css";

/**
 * Hero da Home — Figma: node 353:320 (frame Home 353:184).
 *
 * Server Component: todo o texto é renderizado no servidor.
 * Camadas (de baixo para cima):
 *   1. gradiente da seção (CSS)
 *   2. <HeroBackground /> — visual substituível (hoje: imagem do polvo)
 *   3. conteúdo textual + CTA
 *   4. indicador de scroll
 */
export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.stage}>
        <HeroBackground />

        <div className={styles.content}>
          <h1 id="hero-title" className={styles.title}>
            <span className={styles.line}>
              <strong>Inteligência</strong>
            </span>
            <span className={styles.line}>
              <strong>criativa</strong> com
            </span>
            <span className={styles.line}>lastro digital</span>
          </h1>

          {/* TODO: definir o destino do CTA quando a seção de contato existir. */}
          <a href="#contato" className={styles.cta}>
            vem fazer diferente com a gente
            <span className={styles.ctaArrow} aria-hidden="true">
              <Image
                src="/assets/icons/arrow-right.svg"
                alt=""
                width={15.8843}
                height={10.5223}
                unoptimized
              />
            </span>
          </a>
        </div>

        {/* TODO: transformar em link para a próxima seção quando ela existir. */}
        <span className={styles.scrollHint} aria-hidden="true">
          <Image
            src="/assets/icons/scroll-down.svg"
            alt=""
            width={25.9669}
            height={45.2731}
            unoptimized
          />
        </span>
      </div>
    </section>
  );
}
