"use client";

import { useSettings } from "@/components/SettingsProvider";
import { useI18n } from "@/lib/hooks/useI18n";

export default function DayNightButton({ className = "" }: { className?: string }) {
  const i18n = useI18n();
  const { skinMode, update } = useSettings();
  const night = skinMode === "night";
  const label = night ? i18n("switchToDay", "Passer en mode jour") : i18n("switchToNight", "Passer en mode nuit");
  return (
    <button
      type="button"
      className={`skin-round ${className}`}
      aria-label={label}
      title={label}
      onClick={() => update({ appearance: night ? "day" : "night" })}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" className="skin-daynight" data-night={night} aria-hidden="true">
        <g className="skin-daynight__rays" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </g>
        <circle className="skin-daynight__sun" cx="12" cy="12" r="4.5" fill="currentColor" />
        <path className="skin-daynight__moon" d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2Z" fill="currentColor" />
      </svg>
    </button>
  );
}
