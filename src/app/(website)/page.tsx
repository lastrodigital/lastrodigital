import type { Metadata } from "next";
import { Hero } from "@/components/sections/hero/Hero";

export const metadata: Metadata = {
  title: { absolute: "Lastro Digital — Inteligência criativa com lastro digital" },
};

export default function HomePage() {
  return <Hero />;
}
