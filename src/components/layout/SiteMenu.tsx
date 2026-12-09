"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/config/site";
import { getSmoothScroll } from "./SmoothScroll";
import styles from "./SiteMenu.module.css";

/** itens do menu (Figma 545:426); sem página ainda → "#" (não faz nada) */
const ITEMS = [
  { label: "cases", href: "/#portfolio" },
  { label: "serviços", href: "#" },
  { label: "manifesto", href: "#" },
  { label: "labs", href: "#" },
  { label: "contato", href: siteConfig.contact.pageHref },
] as const;

/** redes (545:446/451/459) — sem link por enquanto (PROVISÓRIO, como no rodapé) */
const SOCIAL = [
  { name: "Instagram", icon: "/assets/icons/menu/instagram.svg" },
  { name: "YouTube", icon: "/assets/icons/menu/youtube.svg" },
  { name: "LinkedIn", icon: "/assets/icons/menu/linkedin.svg" },
];

/** ordem de entrada: fechar, título, 5 itens, redes, endereço, telefone */
const order = (i: number) => ({ "--i": i }) as CSSProperties;

const noopSubscribe = () => () => {};

/** rolagem até o portfólio (cases): ease-in-out cúbico; duração em s */
const SCROLL_DURATION = 2;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Menu hambúrguer — Figma: botão 353:216 (menu-01) + menu aberto "Frame 66" (544:404).
 * Folha client do header: o botão fica no header; o menu vai para o <body> (portal), acima do
 * botão do WhatsApp e do header.
 *
 * Abertura (pedido do designer: animação "sofisticada" de menu lateral):
 *   overlay preto 17% + blur 2 px sobre a página (fade) → painel ciano (65%) desliza da
 *   direita → fechar, título, itens, redes, endereço e telefone entram em sequência
 *   (cada um com seu atraso). Fechar: tudo some rápido e o painel volta para a direita.
 * Hover/foco dos itens (estado "labs" do Figma, 545:420): faixa branca sobe de baixo para cima
 * (máscara), o texto anda 20 para a direita e fica #00BBC7, a seta entra com fade e atraso.
 *
 * Itens: cases → fecha e rola até o portfólio da Home (na Home: rolagem suave; em outra
 * página: navega para "/#portfolio"); contato → /contato; demais "#" (sem página ainda).
 * Telefone → WhatsApp. Redes sem link (PROVISÓRIO).
 *
 * Acessibilidade: diálogo modal (aria-modal), foco vai para o fechar e fica preso no menu,
 * Esc fecha, foco volta ao botão. Página travada enquanto aberto (Lenis parado ou overflow).
 * Tempos e curvas: SiteMenu.module.css — PROVISÓRIOS.
 */
export function SiteMenu({ buttonClassName, buttonStyle }: { buttonClassName: string; buttonStyle?: CSSProperties }) {
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const pathname = usePathname();
  const dialogId = useId();

  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const lock = () => {
    getSmoothScroll()?.stop();
    document.documentElement.dataset.menuOpen = "";
  };

  const unlock = () => {
    delete document.documentElement.dataset.menuOpen;
    getSmoothScroll()?.start();
  };

  const openMenu = () => {
    lock();
    setOpen(true);
  };

  const closeMenu = useCallback((restoreFocus = true) => {
    unlock();
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus({ preventScroll: true });
  }, []);

  // foco no fechar ao abrir; Esc fecha; Tab fica dentro do menu
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => closeRef.current?.focus({ preventScroll: true }));

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeMenu]);

  // se o componente sair (troca de layout), não deixa a página travada
  useEffect(
    () => () => {
      delete document.documentElement.dataset.menuOpen;
    },
    [],
  );

  const onItemClick = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href === "#") {
      event.preventDefault(); // sem página ainda
      return;
    }

    if (href === "/#portfolio" && pathname === "/") {
      event.preventDefault();
      closeMenu(false);
      const target = document.getElementById("portfolio");
      if (!target) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const lenis = getSmoothScroll();
      if (lenis) lenis.scrollTo(target, { duration: SCROLL_DURATION, easing: easeInOutCubic });
      else target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      return;
    }

    // outra página: o Link navega; o menu fecha junto
    closeMenu(false);
  };

  const whatsapp = siteConfig.contact.whatsappUrl;

  const menu = (
    <div className={styles.root} data-open={open ? "" : undefined} inert={!open}>
      <div className={styles.overlay} onClick={() => closeMenu()} aria-hidden="true" />

      <div
        ref={panelRef}
        id={dialogId}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        data-lenis-prevent=""
      >
        <button
          ref={closeRef}
          type="button"
          className={`${styles.close} ${styles.enter}`}
          style={order(0)}
          onClick={() => closeMenu()}
          aria-label="Fechar menu"
        >
          <Image src="/assets/icons/menu/close.svg" alt="" width={40} height={40} unoptimized />
        </button>

        <div className={styles.content}>
          {/* 544:407 — "naveg_ação", o "g" em #98EFEB */}
          <p className={`${styles.title} ${styles.enter}`} style={order(1)} aria-hidden="true">
            nave<span className={styles.titleAccent}>g</span>
            <br />
            _ação
          </p>

          <nav aria-label="Menu" className={styles.nav}>
            <ul className={styles.list}>
              {ITEMS.map((item, i) => (
                <li key={item.label} className={styles.enter} style={order(2 + i)}>
                  <Link
                    href={item.href}
                    className={styles.link}
                    onClick={(event) => onItemClick(event, item.href)}
                    aria-current={item.href === pathname ? "page" : undefined}
                    aria-disabled={item.href === "#" ? true : undefined}
                  >
                    <span className={styles.bar} aria-hidden="true" />
                    <span className={styles.label}>{item.label}</span>
                    <Image
                      className={styles.arrow}
                      src="/assets/icons/menu/arrow.svg"
                      alt=""
                      width={16.4}
                      height={14}
                      unoptimized
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className={styles.footer}>
            <div className={`${styles.social} ${styles.enter}`} style={order(7)}>
              {SOCIAL.map(({ name, icon }) => (
                <Image key={name} src={icon} alt={name} width={40} height={40} unoptimized />
              ))}
            </div>

            <p className={`${styles.address} ${styles.enter}`} style={order(8)}>
              Com base em Campinas, SP
              <br />e disponível para o mundo.
            </p>

            <div className={styles.enter} style={order(9)}>
              {whatsapp ? (
                <a className={styles.phone} href={whatsapp} target="_blank" rel="noopener noreferrer">
                  <Image src="/assets/icons/menu/whatsapp.svg" alt="" width={18.1274} height={18.1275} unoptimized />
                  <span>+55 (19) 9 9514 0641</span>
                </a>
              ) : (
                <span className={styles.phone}>
                  <Image src="/assets/icons/menu/whatsapp.svg" alt="" width={18.1274} height={18.1275} unoptimized />
                  <span>+55 (19) 9 9514 0641</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Abrir menu"
        aria-expanded={open}
        aria-controls={dialogId}
        aria-haspopup="dialog"
        className={buttonClassName}
        style={buttonStyle}
        onClick={openMenu}
      >
        <Image src="/assets/icons/menu.svg" alt="" width={24} height={24} unoptimized />
      </button>
      {mounted ? createPortal(menu, document.body) : null}
    </>
  );
}
