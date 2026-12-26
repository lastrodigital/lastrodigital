/**
 * Configuração global do site.
 * Valores sensíveis ao ambiente vêm de variáveis NEXT_PUBLIC_* (ver .env.example).
 * Conteúdo editorial NÃO deve morar aqui — ele será migrado para o CMS (Supabase).
 */
export const siteConfig = {
  name: "Lastro Digital",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  locale: "pt_BR",
  analytics: {
    /** contêiner do Google Tag Manager; NEXT_PUBLIC_GTM_ID substitui. Vazio = sem GTM. */
    gtmId: process.env.NEXT_PUBLIC_GTM_ID || "GTM-NDQ6KXHZ",
  },
  contact: {
    /** Página de contato — destino dos CTAs "Inicie um projeto" (header e páginas de case) e do CTA da Hero. */
    pageHref: "/contato",
    /**
     * Link do WhatsApp — só no botão flutuante. Padrão: (19) 99514-0641;
     * NEXT_PUBLIC_WHATSAPP_URL substitui. Vazio = botão sem link.
     */
    whatsappUrl: process.env.NEXT_PUBLIC_WHATSAPP_URL || "https://wa.me/5519995140641",
  },
} as const;
