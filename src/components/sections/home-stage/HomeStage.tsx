import { About } from "@/components/sections/about/About";
import { Hero } from "@/components/sections/hero/Hero";
import { Portfolio } from "@/components/sections/portfolio/Portfolio";
import { StageVisual } from "./StageVisual";
import styles from "./HomeStage.module.css";

/**
 * Palco cinematográfico da Home: Hero, Sobre e portfólio compartilham o mesmo fundo e a
 * mesma camada de vídeo, fixos na viewport. Só o conteúdo (HTML semântico, renderizado no
 * servidor) rola, sempre sob controle do usuário.
 *
 * Os vídeos não seguem o scroll: em cada seção o polvo fica em loop; quando o conteúdo
 * da seção sai da viewport, a transição toca sozinha (ver StageVisual):
 *   texto da Hero sai → nado para a esquerda → loop à esquerda (Sobre)
 *   box do Sobre sai  → nado ao centro, tinta, saída → tela preta (portfólio)
 * Se o conteúdo volta à tela, a transição reverte. Entre as seções há um respiro (tela só com o
 * polvo) para a transição acontecer enquanto o visitante segue rolando.
 *
 * Ordem das camadas: degradê (0) → véu de tinta (0) → fluido global (1) → vídeo em Screen (2)
 * → conteúdo (3).
 */
export function HomeStage() {
  return (
    <div className={styles.stage} data-header-theme="dark">
      <div className={styles.backdrop} aria-hidden="true" />
      <StageVisual />
      <Hero />
      <div className={styles.swimSpace} aria-hidden="true" />
      <About />
      <div className={styles.exitSpace} aria-hidden="true" />
      <Portfolio />
    </div>
  );
}
