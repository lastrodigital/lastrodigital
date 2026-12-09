import type { Metadata } from "next";
import { ContactPage } from "@/components/sections/contact/ContactPage";

export const metadata: Metadata = {
  title: "Contato",
  description: "Conte-nos no que você está pensando, respondemos em até um dia útil.",
  alternates: { canonical: "/contato" },
};

export default function ContatoPage() {
  return <ContactPage />;
}
