import Script from "next/script";
import { siteConfig } from "@/config/site";

/**
 * Google Tag Manager (Google Analytics configurado dentro do contêiner, no painel do GTM).
 * Sem dependência extra: `next/script` com `afterInteractive` — carrega depois da hidratação,
 * sem bloquear o conteúdo (LCP/INP).
 *
 * Só em builds de produção (`next build`): o tráfego do `next dev` não entra nos relatórios.
 * Navegações no cliente (troca de rota sem recarregar) não recarregam o GTM: a contagem de
 * páginas vem da medição otimizada do GA4 ("mudanças de página com base no histórico") ou de
 * um acionador "Alteração no histórico" no GTM.
 */
export function GoogleTagManager() {
  const id = siteConfig.analytics.gtmId;
  if (!id || process.env.NODE_ENV !== "production") return null;

  return (
    <>
      <Script id="gtm-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});`}
      </Script>
      <Script
        id="gtm"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`}
      />
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(id)}`}
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
          title="Google Tag Manager"
        />
      </noscript>
    </>
  );
}
