import { About } from "@/components/sections/about/About";
import { Hero } from "@/components/sections/hero/Hero";
import { StageVisual } from "./StageVisual";
import styles from "./HomeStage.module.css";

/**
 * Palco cinematográfico da Home: Hero e Sobre compartilham o mesmo fundo e a mesma
 * camada de vídeo, fixos na viewport. Só os textos (HTML semântico, renderizado no
 * servidor) rolam; o polvo muda de lugar pelo vídeo de nado sincronizado ao scroll.
 *
 * Ordem das camadas: degradê (0) → fluido global (1) → vídeo em Screen (2) → textos (3).
 */
export function HomeStage() {
  return (
    <div className={styles.stage} data-header-theme="dark">
      <div className={styles.backdrop} aria-hidden="true" />
      <StageVisual />
      <Hero />
      <div className={styles.swimSpace} aria-hidden="true" />
      <About />
    </div>
  );
}
