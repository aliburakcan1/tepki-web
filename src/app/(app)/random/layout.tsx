import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rastgele tepki videosu",
  description: "Tepki arşivinden rastgele bir video keşfet.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function RandomLayout({ children }: { children: React.ReactNode }) {
  return children;
}
