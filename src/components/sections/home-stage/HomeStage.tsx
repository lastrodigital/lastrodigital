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
 * Os vídeos não seguem o scroll: em cada seção o polvo fica em loop e as transições
 * tocam sozinhas, disparadas pelo scroll (ver StageVisual):
 *   primeiro movimento de scroll → nado para a esquerda; a headline da Hero (presa) sai
 *                                  perto do fim do nado
 *   Sobre preso no centro, a 60% → nado ao centro, tinta, saída; o texto sai quando a tinta
 *                                  cobre a tela → portfólio (headline aparece no cinza)
 * Se o scroll volta, a transição reverte.
 *
 * Ordem das camadas: degradê (0) → véu de tinta (0) → fluido global (1) → vídeo em Screen (2)
 * → conteúdo (3).
 */
export function HomeStage() {
  return (
    <div className={styles.stage} data-header-theme="dark">
      <div className={`${styles.backdrop} intro-fade`} aria-hidden="true" data-pt-backdrop />
      <StageVisual />
      <Hero />
      <About />
      <div className={styles.exitSpace} aria-hidden="true" />
      <Portfolio />
    </div>
  );
}
