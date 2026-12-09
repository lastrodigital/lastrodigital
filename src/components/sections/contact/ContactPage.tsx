import type { CSSProperties } from "react";
import { TopBlur } from "@/components/layout/TopBlur";
import { ContactForm } from "./ContactForm";
import { ContactVideo } from "./ContactVideo";
import styles from "./Contact.module.css";

const headingIntro = { "--intro-delay": "var(--intro-heading)" } as CSSProperties;

/**
 * Página de contato — Figma: Contato (539:201). Server Component: fundo, título e a casca do
 * formulário saem no HTML do servidor; só o formulário (ContactForm) e o vídeo (ContactVideo)
 * são folhas cliente.
 *
 * Camadas: fundo fixo (z 0) → fluido global (1) → polvo em `screen` (2) → conteúdo (3).
 * O fundo e o vídeo ficam FORA do `.shell` (que é container de consulta e, por isso, cria
 * stacking context): o `screen` do vídeo precisa enxergar o degradê por baixo.
 *
 * Header na variante padrão (logo + menu): o "Group 15" do header no Figma está oculto.
 */
export function ContactPage() {
  return (
    <div data-header-theme="dark">
      <div className={styles.backdrop} aria-hidden="true" />
      <ContactVideo />
      {/* blur do topo: o que sai da tela passa desfocado sob a logo (mesmo efeito dos cases) */}
      <TopBlur />

      <div className={styles.shell}>
        <div className={styles.column}>
          <h1 className={`${styles.title} intro-rise`} style={headingIntro}>
            Conte-nos no que você está pensando, respondemos em até um dia útil.
          </h1>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
