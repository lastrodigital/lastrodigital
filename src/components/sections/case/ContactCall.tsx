import type { CSSProperties } from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import styles from "./ContactCall.module.css";

const reveal = (delay: number) => ({ "--reveal-delay": `${delay}ms`, "--reveal-y": "16px" }) as CSSProperties;

/**
 * Chamada de contato no fim das páginas de case — Figma: case-001 (416:26), headline
 * (452:366, dentro de "sessao mais cases" 447:92) + cta inicie um projeto (533:158, normal) /
 * (539:199, hover), sobre a marca d'água do rodapé. Server Component.
 *
 * Saiu do rodapé (pedido do designer) e ganhou destaque: headline e botão escalam com a
 * largura da tela (exceção à tipografia fixa das páginas internas — pedido do designer).
 * O botão leva ao mesmo destino do CTA "Inicie um projeto" do header (página de contato).
 *
 * "ideias" sem acento (grafia atual; o Figma tem "idéias").
 */
export function ContactCall() {
  return (
    <section className={styles.section} aria-labelledby="contact-call-title" data-header-theme="dark">
      <div className={styles.inner} data-reveal-group="">
        <h2 id="contact-call-title" className={styles.headline} data-reveal="" style={reveal(0)}>
          conheça o povo da lastro digital e mergulhe em ideias extraordinárias para a sua marca.
        </h2>

        <Link href={siteConfig.contact.pageHref} className={styles.cta} data-reveal="" style={reveal(150)}>
          Inicie um projeto com a gente
        </Link>
      </div>
    </section>
  );
}
