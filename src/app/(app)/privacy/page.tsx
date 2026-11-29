import type { Metadata } from "next";
import { PrivacyContent } from "./privacy-content";

export const metadata: Metadata = {
  title: "Gizlilik ve çerez bildirimi",
  description: "Tepki'nin topladığı bilgiler, tarayıcı depolaması ve kullandığı hizmetler.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <PrivacyContent />;
}
