import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { HeaderThemeSync } from "./HeaderThemeSync";
import styles from "./SiteHeader.module.css";

const HEADER_ID = "site-header";

/** entrada no carregamento (globals.css): logo e menu em seus lugares na sequência */
const logoIntro = { "--intro-delay": "var(--intro-logo)" } as CSSProperties;
const menuIntro = { "--intro-delay": "var(--intro-menu)" } as CSSProperties;
const ctaIntro = { "--intro-delay": "calc(var(--intro-menu) - 200ms)" } as CSSProperties;

/**
 * Navbar global — Figma: node 353:195 (navbar_container).
 * Fixa no topo da viewport em todo o site (logo + menu).
 *
 * Figma: altura 130, padding 20, menu com borda 2px branca.
 * Tema (data-theme, definido pela seção sob o header — ver HeaderThemeSync):
 *   dark  → logo clara (logo-lastro.svg, versão atual da Hero);
 *   light → logo escura (logo-lastro-light.svg, versão original do Figma) — PROVISÓRIO até
 *           existir uma seção clara no Figma confirmando o asset.
 * O header não captura cliques fora da logo e do menu (pointer-events).
 * Pendência (aguardando definição no Figma): conteúdo e animação do menu; menu na versão light.
 *
 * Variante "case" — Figma: case-001 (416:41). Ativa quando a página declara
 * `data-header-variant="case"` (CSS :has(), sem JS): CTA "Inicie um projeto" (416:117) antes
 * do menu. A logo mantém o tamanho da Home (decisão do designer: o Figma usa 119.09, mas a
 * logo menor fica só no rodapé).
 *   CTA → link do WhatsApp (PROVISÓRIO: destino não definido no Figma).
 *   O botão fechar fica no box de informações do case (434:18, CaseStudy).
 */
export function SiteHeader() {
  return (
    <header
      id={HEADER_ID}
      data-theme="dark"
      className="group pointer-events-none fixed inset-x-0 top-0 z-20 flex h-[130px] items-center px-4 md:px-5"
    >
      <Link
        href="/"
        aria-label="Lastro Digital — página inicial"
        className="intro-rise pointer-events-auto shrink-0"
        style={logoIntro}
      >
        <Image
          src="/assets/images/logo-lastro.svg"
          alt="Lastro Digital"
          width={228}
          height={78}
          unoptimized
          className="w-[160px] group-data-[theme=light]:hidden md:w-[228px]"
          style={{ height: "auto" }}
        />
        <Image
          src="/assets/images/logo-lastro-light.svg"
          alt="Lastro Digital"
          width={228}
          height={78}
          unoptimized
          className="hidden w-[160px] group-data-[theme=light]:block md:w-[228px]"
          style={{ height: "auto" }}
        />
      </Link>

      <nav aria-label="Principal" className="flex flex-1 items-center justify-end gap-5">
        {siteConfig.contact.whatsappUrl ? (
          <a
            href={siteConfig.contact.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${styles.caseOnly} ${styles.cta} intro-rise pointer-events-auto`}
            style={ctaIntro}
          >
            Inicie um projeto
          </a>
        ) : (
          <span className={`${styles.caseOnly} ${styles.cta} intro-rise`} style={ctaIntro}>
            Inicie um projeto
          </span>
        )}
        <button
          type="button"
          aria-label="Abrir menu"
          className="intro-rise pointer-events-auto flex shrink-0 cursor-pointer items-center justify-center rounded-[40px] border-2 border-white p-[10px]"
          style={menuIntro}
        >
          <Image src="/assets/icons/menu.svg" alt="" width={24} height={24} unoptimized />
        </button>
      </nav>

      <HeaderThemeSync headerId={HEADER_ID} />
    </header>
  );
}
