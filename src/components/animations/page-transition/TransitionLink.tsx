"use client";

import Link from "next/link";
import { getImageProps } from "next/image";
import { useRouter } from "next/navigation";
import { preload } from "react-dom";
import type { ComponentProps, MouseEvent } from "react";
import { beginPageTransition, readReturn, saveReturn } from "./page-transition";

/** imagem do elemento compartilhado na página de destino (pré-carregada na intenção) */
export interface TransitionPreload {
  src: string;
  width: number;
  height: number;
  sizes: string;
}

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  preloadImage?: TransitionPreload;
};

const pathOf = (href: string) => new URL(href, window.location.href).pathname;

/**
 * Link com transição de elemento compartilhado (ver page-transition.ts).
 * Deve ficar dentro do elemento `[data-pt-key]` que voa até o destino.
 *
 * Intenção (cursor/foco/toque) → pré-busca da rota e pré-carga da imagem de destino.
 * Clique comum → transição + navegação imediata (sem esperar o voo). Cliques com
 * modificadores (nova aba etc.), reduced-motion ou falta de suporte → navegação normal.
 */
export function TransitionLink({ href, preloadImage, onClick, onPointerEnter, onFocus, onTouchStart, ...rest }: Props) {
  const router = useRouter();

  const warm = () => {
    router.prefetch(href);
    if (preloadImage) {
      const { props } = getImageProps({ ...preloadImage, alt: "" });
      preload(props.src, {
        as: "image",
        imageSrcSet: props.srcSet,
        imageSizes: props.sizes,
        fetchPriority: "high",
      });
    }
  };

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const source = event.currentTarget.closest<HTMLElement>("[data-pt-key]");
    const key = source?.dataset.ptKey ?? href;
    const to = pathOf(href);
    const from = window.location.pathname;
    const scrollY = window.scrollY;
    if (!beginPageTransition({ key, to, source, restoreY: 0 })) return;

    event.preventDefault();
    saveReturn({ from, to, key, scrollY });
    router.push(href, { scroll: false });
  };

  return (
    <Link
      href={href}
      {...rest}
      onClick={handleClick}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        warm();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        warm();
      }}
      onTouchStart={(event) => {
        onTouchStart?.(event);
        warm();
      }}
    />
  );
}

/**
 * Link de retorno: se a página atual foi aberta por uma transição, volta pelo histórico
 * (a transição inversa acontece e o scroll da origem é restaurado). Senão, navega para `href`.
 */
export function TransitionBackLink({ href, onClick, ...rest }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  return (
    <Link
      href={href}
      {...rest}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
        const record = readReturn();
        if (record && record.to === window.location.pathname && window.history.length > 1) {
          event.preventDefault();
          window.history.back();
        }
      }}
    />
  );
}
