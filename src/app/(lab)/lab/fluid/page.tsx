import type { Metadata } from "next";
import { FluidLab } from "./FluidLab";

export const metadata: Metadata = { title: "Lab — Fluid" };

export default function FluidLabPage() {
  return <FluidLab />;
}
