/**
 * Configuração global do site.
 * Valores sensíveis ao ambiente vêm de variáveis NEXT_PUBLIC_* (ver .env.example).
 * Conteúdo editorial NÃO deve morar aqui — ele será migrado para o CMS (Supabase).
 */
export const siteConfig = {
  name: "Lastro Digital",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  locale: "pt_BR",
  contact: {
    /** Link completo do WhatsApp (ex.: https://wa.me/55XXXXXXXXXXX). Vazio = botão sem link. */
    whatsappUrl: process.env.NEXT_PUBLIC_WHATSAPP_URL ?? "",
  },
} as const;
