"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import styles from "./Hero.module.css";

/** fração da altura da viewport rolada a partir da qual o indicador sai de cena */
const HIDE_AFTER = 0.1;

/**
 * Indicador de scroll da Hero — Figma: bt_scroll (353:290).
 *
 * É um link para a próxima seção. Fica fixo na base da viewport enquanto a Hero está
 * em cena; quando o scroll começa, sai com fade descendo (sentido inverso ao do scroll)
 * e volta ao estado original quando a viewport retorna à Hero.
 */
export function ScrollHint({ href, label }: { href: string; label: string }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      setHidden(window.scrollY > window.innerHeight * HIDE_AFTER);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <a
      href={href}
      aria-label={label}
      className={styles.scrollHint}
      data-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
    >
      <span className={`${styles.scrollHintIntro} intro-rise`}>
      <span className={styles.scrollHintIcon}>
        <Image
          src="/assets/icons/scroll-down.svg"
          alt=""
          width={23.3723}
          height={40.7495}
          unoptimized
        />
      </span>
      </span>
    </a>
  );
}
