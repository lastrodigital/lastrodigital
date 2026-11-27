import Image from "next/image";
import { HeroVideo } from "./HeroVideo";
import styles from "./Hero.module.css";

/**
 * Camada visual da Hero — vídeo back_polvo_04 (polvo sobre fundo preto), mesclado em
 * Screen sobre o degradê do Figma; substitui polvo_transparente (353:193).
 *
 * - Poster (1º quadro do vídeo) renderizado no servidor: é o LCP e o fallback
 *   estático (prefers-reduced-motion, autoplay bloqueado, vídeo ainda carregando).
 * - <HeroVideo /> entra por cima assim que começa a tocar.
 *
 * Único ponto de troca do visual: uma versão futura (WebGL, R3F…) deve ocupar a mesma caixa.
 */
export function HeroBackground() {
  return (
    <div className={styles.visual} aria-hidden="true">
      <Image
        src="/assets/images/hero-poster.jpg"
        alt=""
        fill
        preload
        sizes="100vw"
        className={styles.poster}
      />
      <HeroVideo />
    </div>
  );
}
