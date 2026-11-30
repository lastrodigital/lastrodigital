import { FluidLayer } from "@/components/effects/fluid/FluidLayer";
import { RevealObserver } from "@/components/layout/RevealObserver";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";

/**
 * Layout do site público. Elementos globais (navbar, botão de WhatsApp)
 * ficam aqui para não serem reimplementados em cada página.
 * O futuro painel ficará em `app/(dashboard)/admin`, com layout próprio.
 */
export default function WebsiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative">
      <SmoothScroll />
      <RevealObserver />
      <FluidLayer />
      <SiteHeader />
      <main id="conteudo">{children}</main>
      <WhatsAppButton />
    </div>
  );
}
