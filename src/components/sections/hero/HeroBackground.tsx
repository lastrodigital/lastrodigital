import Image from "next/image";
import styles from "./Hero.module.css";

/**
 * Camada visual da Hero — PROVISÓRIA.
 * Figma: polvo_transparente (353:193) + shadow (353:194).
 *
 * Este componente é o único ponto de troca do visual. Uma versão futura
 * (vídeo, WebGL, R3F…) deve:
 *   - ocupar a mesma caixa (`styles.visual`), sem afetar o layout do conteúdo;
 *   - ser um Client Component carregado sob demanda (next/dynamic, ssr: false),
 *     mantendo esta versão estática como fallback / prefers-reduced-motion.
 */
export function HeroBackground() {
  return (
    <div className={styles.visual} aria-hidden="true">
      <div className={styles.shadow}>
        <Image
          src="/assets/images/hero-octopus-shadow.png"
          alt=""
          fill
          sizes="(min-width: 768px) 78vw, 110vw"
          className="object-cover"
        />
      </div>
      <Image
        src="/assets/images/hero-octopus.png"
        alt=""
        fill
        preload
        sizes="(min-width: 768px) min(72vw, 1039px), 100vw"
        className="object-cover"
      />
    </div>
  );
}
