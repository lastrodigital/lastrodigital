import Image from "next/image";
import { HeroBackground } from "./HeroBackground";
import styles from "./Hero.module.css";

/**
 * Hero da Home — Figma: node 353:320 (frame Home 353:184).
 *
 * Server Component: todo o texto é renderizado no servidor.
 * Ocupa 100% da viewport (largura e altura); textos escalam com ela (ver --u no CSS).
 * Camadas (de baixo para cima):
 *   1. degradê da seção (CSS) — fallback enquanto o poster carrega
 *   2. <HeroBackground /> — visual substituível (hoje: poster + vídeo back_polvo_03)
 *   3. conteúdo textual + CTA
 *   4. indicador de scroll
 */
export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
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
              src="/assets/icons/arrow-right-white.svg"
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
    </section>
  );
}
