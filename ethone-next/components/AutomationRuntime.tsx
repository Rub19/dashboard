"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAutomationRunner } from "@/lib/hooks/useBrainPreferences";
import { useLocalStorage } from "@/lib/hooks/useLocalStorage";

function formatTime(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function routeFromPathname(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  return parts[0] === "helio" ? "brain" : parts[0] || "home";
}

export default function AutomationRuntime() {
  const pathname = usePathname();
  const run = useAutomationRunner();
  const [space, setSpace] = useLocalStorage<string>("ethone-active-workspace", "personal");

  useEffect(() => {
    const change = (event: Event) => setSpace((event as CustomEvent<string>).detail);
    window.addEventListener("ethone:workspace", change);
    return () => window.removeEventListener("ethone:workspace", change);
  }, [setSpace]);

  useEffect(() => {
    const check = () => run({ route: routeFromPathname(pathname), space, localTime: formatTime(new Date()) });
    check();
    const id = setInterval(() => {
      if (!document.hidden) check();
    }, 15000);
    return () => clearInterval(id);
  }, [pathname, space, run]);

  return null;
}
