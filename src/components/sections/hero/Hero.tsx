import Image from "next/image";
import { ScrollHint } from "./ScrollHint";
import styles from "./Hero.module.css";

/**
 * Hero da Home — Figma: node 353:320 (frame Home 353:184).
 *
 * Server Component: todo o texto é renderizado no servidor.
 * Ocupa 100% da viewport (largura e altura); textos escalam com ela (ver --u no CSS).
 * Fundo (degradê) e polvo (vídeo em Screen) vêm do palco da Home — HomeStage —,
 * fixos na viewport; aqui ficam só o conteúdo textual, o CTA e o indicador de scroll.
 */
export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      {/* data-stage-content: quando sai da viewport, o polvo nada para a esquerda (HomeStage) */}
      <div className={styles.content} data-stage-content>
        <h1 id="hero-title" className={styles.title}>
          <span className={styles.line}>
            <strong>Inteligência criativa</strong>
          </span>
          <span className={styles.line}>com lastro digital</span>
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

      <ScrollHint href="#sobre" label="Ir para a próxima seção: Sobre" />
    </section>
  );
}
