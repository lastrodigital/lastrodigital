import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./SiteFooter.module.css";

/** ícones sociais (453:106) — links ainda não definidos (PROVISÓRIO: sem link) */
const social = [
  { name: "Instagram", icon: "/assets/icons/social/instagram.svg" },
  { name: "YouTube", icon: "/assets/icons/social/youtube.svg" },
  { name: "LinkedIn", icon: "/assets/icons/social/linkedin.svg" },
];

const reveal = (delay: number) => ({ "--reveal-delay": `${delay}ms`, "--reveal-y": "16px" }) as CSSProperties;

/**
 * Rodapé — Figma: case-001 (416:26) → logo marca d'água (455:378) + footer (453:93).
 * Server Component. Por enquanto só nas páginas de case (a Home ainda não tem rodapé no Figma).
 *
 * A marca d'água ("LASTRO" em branco 3%) fica logo acima do footer, sobre o fundo da página.
 * Logo do rodapé = a mesma do header, menor (185.287 — pedido do designer: a logo menor fica só
 * no rodapé).
 *
 * Camadas: fundos (marca d'água e #252E37) em z 0, abaixo do fluido; conteúdo em z 3.
 * O rodapé não é posicionado com z-index (não cria stacking context).
 *
 * PROVISÓRIOS: links das redes sociais e das páginas de privacidade/cookies (ainda não
 * existem — ficam como texto/ícone sem link).
 */
export function SiteFooter() {
  return (
    <footer className={styles.footer} data-header-theme="dark">
      <div className={styles.watermark} aria-hidden="true">
        <Image
          src="/assets/images/footer/watermark-lastro.svg"
          alt=""
          width={1440}
          height={240}
          unoptimized
          className={styles.watermarkImage}
          data-reveal=""
          style={reveal(0)}
        />
      </div>

      <div className={styles.body}>
        <div className={styles.inner} data-reveal-group="">
          {/* 452:366 — Sansation 40/100%, "lastro digital" em negrito */}
          <p className={styles.headline} data-reveal="" style={reveal(0)}>
            Venha aprofundar-se em novas ideias e conhecer um povo com <strong>lastro digital</strong>
          </p>

          <div className={styles.bar} data-reveal="" style={reveal(150)}>
            {/* Group 12 (453:110) — 185.287 × 63.538 */}
            <Link href="/" aria-label="Lastro Digital — página inicial" className={styles.logo}>
              <Image
                src="/assets/images/logo-lastro.svg"
                alt="Lastro Digital"
                width={228}
                height={78}
                unoptimized
                style={{ width: "185.287px", height: "auto" }}
              />
            </Link>

            <div className={styles.social}>
              <p className={styles.follow}>Siga nosso lastro</p>
              <ul className={styles.icons} aria-label="Redes sociais">
                {social.map(({ name, icon }) => (
                  <li key={name}>
                    <Image src={icon} alt={name} width={43} height={43} unoptimized />
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className={styles.legal} data-reveal="" style={reveal(250)}>
            <p>© 2025 - 2027 Lastro Digital — Todos os direitos reservados.</p>
            <p className={styles.policies}>
              <span>Política de privacidade</span>
              <span aria-hidden="true">|</span>
              <span>Cookies</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
