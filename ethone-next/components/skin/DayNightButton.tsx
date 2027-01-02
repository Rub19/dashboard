"use client";

import { useSettings } from "@/components/SettingsProvider";
import { useI18n } from "@/lib/hooks/useI18n";
import type { SkinMode } from "@/lib/skins";

const NEXT: Record<SkinMode, SkinMode> = { day: "night", night: "dark", dark: "day" };
const LABELS: Record<SkinMode, [key: string, fallback: string]> = {
  day: ["switchToDay", "Passer en mode jour"],
  night: ["switchToNight", "Passer en mode nuit"],
  dark: ["switchToDark", "Passer en mode sombre"],
};

export default function DayNightButton({ className = "" }: { className?: string }) {
  const i18n = useI18n();
  const { skinMode, update } = useSettings();
  const next = NEXT[skinMode];
  const label = i18n(...LABELS[next]);
  return (
    <button type="button" className={`skin-round ${className}`} aria-label={label} title={label} onClick={() => update({ appearance: next })}>
      <svg viewBox="0 0 24 24" width="20" height="20" className="skin-daynight" data-mode={skinMode} aria-hidden="true">
        <g className="skin-daynight__rays" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </g>
        <circle className="skin-daynight__sun" cx="12" cy="12" r="4.5" fill="currentColor" />
        <path className="skin-daynight__moon" d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2Z" fill="currentColor" />
        <g className="skin-daynight__eclipse">
          <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" />
        </g>
      </svg>
    </button>
  );
}
