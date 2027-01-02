"use client";

import { useSettings } from "@/components/SettingsProvider";
import { useSettingsForm } from "@/components/settings/SettingsFormContext";
import { ScenePreview } from "@/components/skin/SkinScene";
import { useI18n } from "@/lib/hooks/useI18n";
import { getSkin, SKINS, type AppearancePreference, type SkinMode } from "@/lib/skins";

const MODES: { id: AppearancePreference; key: string; fallback: string; scenes: SkinMode[] }[] = [
  { id: "auto", key: "lookAuto", fallback: "Automatique", scenes: ["day", "night"] },
  { id: "day", key: "lookDay", fallback: "Jour", scenes: ["day"] },
  { id: "night", key: "lookNight", fallback: "Nuit", scenes: ["night"] },
  { id: "dark", key: "lookDark", fallback: "Sombre", scenes: ["dark"] },
];

const SIZES = [90, 100, 112, 125];

export default function AppearancePanel() {
  const i18n = useI18n();
  const { settings } = useSettings();
  const { updateInstant } = useSettingsForm();
  const skin = getSkin(settings.skin);
  const toggles = [
    { key: "glassEnabled", on: settings.glassEnabled, label: i18n("lookGlass", "Effet verre"), hint: i18n("lookGlassHint", "Laisse voir le paysage à travers les panneaux.") },
    { key: "reducedMotion", on: settings.reducedMotion, label: i18n("lookCalm", "Réduire les animations"), hint: i18n("lookCalmHint", "Les pages changent sans mouvement.") },
  ];

  return (
    <div className="look">
      {SKINS.length > 1 && (
        <div className="look-sizes" role="radiogroup" aria-label={i18n("lookSkin", "Thème")}>
          {SKINS.map((entry) => (
            <button key={entry.id} type="button" role="radio" aria-checked={entry.id === skin.id} onClick={() => updateInstant("skin", entry.id)}>
              {entry.label}
            </button>
          ))}
        </div>
      )}
      <div className="look-modes" role="radiogroup" aria-label={i18n("lookMode", "Ambiance")}>
        {MODES.map((mode) => (
          <button key={mode.id} type="button" role="radio" aria-checked={settings.appearance === mode.id} className="look-mode" onClick={() => updateInstant("appearance", mode.id)}>
            <span className="look-mode__view">
              {mode.scenes.map((scene) => (
                <ScenePreview key={scene} colors={skin.modes[scene].scene} />
              ))}
            </span>
            {i18n(mode.key, mode.fallback)}
          </button>
        ))}
      </div>
      <p className="look-hint">{i18n("lookAutoHint", "En automatique, le jour va de 7 h à 19 h.")}</p>
      <div className="look-row">
        <span>{i18n("lookTextSize", "Taille du texte")}</span>
        <div className="look-sizes" role="radiogroup" aria-label={i18n("lookTextSize", "Taille du texte")}>
          {SIZES.map((size) => (
            <button key={size} type="button" role="radio" aria-checked={settings.fontSize === size} aria-label={`${size} %`} onClick={() => updateInstant("fontSize", size)}>
              <span style={{ fontSize: `${(size * 16) / 100}px` }}>Aa</span>
            </button>
          ))}
        </div>
      </div>
      {toggles.map((toggle) => (
        <div key={toggle.key} className="look-row">
          <span>
            {toggle.label}
            <small>{toggle.hint}</small>
          </span>
          <button type="button" role="switch" aria-checked={toggle.on} aria-label={toggle.label} className="look-switch" onClick={() => updateInstant(toggle.key, !toggle.on)}>
            <span />
          </button>
        </div>
      ))}
    </div>
  );
}
