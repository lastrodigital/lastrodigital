import Image from "next/image";
import { siteConfig } from "@/config/site";

/**
 * Botão de WhatsApp — Figma: node 353:219 (logo_whats).
 * Fixo na viewport em todo o site. Figma: 59 × 59.48, a 31px da direita e 50px da base.
 */
export function WhatsAppButton() {
  const icon = (
    <Image
      src="/assets/icons/whatsapp.svg"
      alt=""
      width={59.0022}
      height={59.48}
      unoptimized
    />
  );

  const className = "fixed right-4 bottom-[50px] z-20 block md:right-[31px]";
  const href = siteConfig.contact.whatsappUrl;

  if (!href) {
    return (
      <span className={className} aria-hidden="true">
        {icon}
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Fale conosco pelo WhatsApp"
      className={`${className} rounded-full`}
    >
      {icon}
    </a>
  );
}
