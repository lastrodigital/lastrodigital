"use client";

import dynamic from "next/dynamic";

/**
 * Camada global do fluido para o site público.
 * O código WebGL é carregado sob demanda, depois da hidratação, sem afetar o SSR nem o LCP.
 * Posição na pilha: acima dos fundos/visuais das seções, abaixo do conteúdo (ver --z-* em globals.css).
 */
const FluidCanvas = dynamic(() => import("./FluidCanvas").then((m) => m.FluidCanvas), {
  ssr: false,
});

export function FluidLayer() {
  return <FluidCanvas />;
}
