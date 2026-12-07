"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { tx } from "@/lib/tx";

export default function CommandsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/docs#commandes");
  }, [router]);
  return (
    <div className="flex min-h-full items-center justify-center bg-[var(--bg-main)] p-8 text-sm text-[var(--text-muted)]">
      <a href="/docs#commandes" className="underline">{tx("Ouvrir la liste des commandes")}</a>
    </div>
  );
}
