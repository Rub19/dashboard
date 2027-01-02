import type { ReactNode } from "react";
import Site from "@/components/botsite/Site";

export const metadata = { icons: { icon: "/branding/ethone-console-icon.svg" } };

export default function BotLayout({ children }: { children: ReactNode }) {
  return <Site>{children}</Site>;
}
