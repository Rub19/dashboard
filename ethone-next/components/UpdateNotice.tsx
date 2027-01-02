"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { isBotSurface } from "@/lib/skins";

const BotNotice = dynamic(() => import("@/components/VersionUpdateToast"), { ssr: false });
const UpdateBanner = dynamic(() => import("@/components/UpdateBanner"), { ssr: false });

export default function UpdateNotice() {
  const pathname = usePathname();
  const host = typeof window === "undefined" ? "" : window.location.hostname;
  if (isBotSurface(pathname, host)) return <BotNotice />;
  return pathname?.startsWith("/docs") ? null : <UpdateBanner />;
}
