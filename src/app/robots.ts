import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Rotas privadas futuras (painel e API) não devem ser indexadas.
      disallow: ["/admin", "/api", "/lab"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
