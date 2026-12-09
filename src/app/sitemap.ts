import type { MetadataRoute } from "next";
import { caseStudies } from "@/components/sections/case/case.data";
import { siteConfig } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteConfig.url, changeFrequency: "monthly", priority: 1 },
    { url: `${siteConfig.url}/contato`, changeFrequency: "yearly", priority: 0.7 },
    ...caseStudies.map(({ slug }) => ({
      url: `${siteConfig.url}/cases/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
