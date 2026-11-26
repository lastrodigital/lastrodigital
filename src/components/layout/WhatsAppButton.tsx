import Image from "next/image";
import { siteConfig } from "@/config/site";

/**
 * Botão de WhatsApp — Figma: node 353:219 (logo_whats).
 * Posição reproduzida do layout estático (x 1355.65, y 516.61 no frame de 1440px).
 * Se ele deve ficar fixo na viewport durante o scroll ainda precisa ser definido.
 */
export function WhatsAppButton() {
  const icon = (
    <Image
      src="/assets/icons/whatsapp.svg"
      alt=""
      width={53.348}
      height={53.7765}
      unoptimized
    />
  );

  const className = "absolute right-4 top-[510.61px] z-20 block md:right-[31px]";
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
