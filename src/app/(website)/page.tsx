import type { Metadata } from "next";
import { HomeStage } from "@/components/sections/home-stage/HomeStage";

export const metadata: Metadata = {
  title: { absolute: "Lastro Digital — Inteligência criativa com lastro digital" },
};

export default function HomePage() {
  return <HomeStage />;
}
