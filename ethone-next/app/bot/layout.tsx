import type { ReactNode } from "react";
import Site from "@/components/botsite/Site";

export default function BotLayout({ children }: { children: ReactNode }) {
  return <Site>{children}</Site>;
}
