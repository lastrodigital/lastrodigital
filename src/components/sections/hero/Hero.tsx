import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { ScrollHint } from "./ScrollHint";
import styles from "./Hero.module.css";

/**
 * Hero da Home — Figma: node 353:320 (frame Home 353:184).
 *
 * Server Component: todo o texto é renderizado no servidor.
 * Ocupa 100% da viewport (largura e altura); textos escalam com ela (ver --u no CSS).
 * A seção é mais alta que a tela (--stage-hero-hold): a headline fica presa enquanto o polvo
 * nada e sai com animação junto com o início do nado — não sobe com o scroll.
 * Entrada no carregamento: linhas da headline e CTA em sequência (.intro-rise, globals.css).
 * Fundo (degradê) e polvo (vídeo em Screen) vêm do palco da Home — HomeStage —,
 * fixos na viewport; aqui ficam só o conteúdo textual, o CTA e o indicador de scroll.
 */
export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      {/* presa na tela; sai junto com o início do nado (data-hero no palco) */}
      <div className={styles.pin}>
      <div className={styles.content}>
        <h1 id="hero-title" className={styles.title}>
          <span className={`${styles.line} ${styles.exitItem} ${styles.introLine1} intro-rise`}>
            <strong>Inteligência criativa</strong>
          </span>
          <span className={`${styles.line} ${styles.exitItem} ${styles.introLine2} intro-rise`}>com lastro digital</span>
        </h1>

        <Link
          href={siteConfig.contact.pageHref}
          className={`${styles.cta} ${styles.exitItem} ${styles.introCta} intro-rise`}
        >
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
        </Link>
      </div>
      </div>

      <ScrollHint href="#sobre" label="Ir para a próxima seção: Sobre" />
    </section>
  );
}
