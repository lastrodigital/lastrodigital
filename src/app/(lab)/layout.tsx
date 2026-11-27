import type { Metadata } from "next";
import { notFound } from "next/navigation";

/**
 * Laboratório de experimentos — ambiente local de direção de arte.
 * Bloqueado em produção (404) a menos que ENABLE_LAB=true seja definido explicitamente.
 */
export const metadata: Metadata = {
  title: "Lab",
  robots: { index: false, follow: false },
};

const labEnabled = process.env.NODE_ENV !== "production" || process.env.ENABLE_LAB === "true";

export default function LabLayout({ children }: { children: React.ReactNode }) {
  if (!labEnabled) notFound();
  return children;
}
