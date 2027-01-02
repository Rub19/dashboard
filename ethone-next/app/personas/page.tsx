"use client";

import { useState, type FormEvent } from "react";
import { useSettings } from "@/components/SettingsProvider";
import { ScenePreview } from "@/components/skin/SkinScene";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/lib/hooks/useI18n";
import { useUserData } from "@/lib/hooks/useUserData";
import { Icon } from "@/lib/icons";
import { personaLook } from "@/lib/persona-look";
import { getSkin, type AppearancePreference } from "@/lib/skins";

const LOOKS: { id: AppearancePreference; key: string; fallback: string }[] = [
  { id: "auto", key: "lookAuto", fallback: "Automatique" },
  { id: "day", key: "lookDay", fallback: "Jour" },
  { id: "night", key: "lookNight", fallback: "Nuit" },
  { id: "dark", key: "lookDark", fallback: "Sombre" },
];

export default function PersonasPage() {
  const i18n = useI18n();
  const { settings, skinMode, update: updateSettings } = useSettings();
  const { success, error: showError } = useToast();
  const { items: personas, create, update, remove } = useUserData("persona");
  const [name, setName] = useState("");
  const [look, setLook] = useState<AppearancePreference>("auto");
  const [editing, setEditing] = useState<string | null>(null);
  const skin = getSkin(settings.skin);

  const attempt = async (job: () => Promise<unknown>, done: string) => {
    try {
      await job();
      success(i18n(done));
      return true;
    } catch {
      showError(i18n("error"));
      return false;
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const label = name.trim();
    if (!label) return;
    const old = personas.find((persona) => persona.id === editing);
    const ok = old
      ? await attempt(() => update(old.id, { label, data: { ...(old.data as object), appearance: look } }), "saved")
      : await attempt(() => create(label, "", { appearance: look }), "created");
    if (ok) {
      setName("");
      setEditing(null);
    }
  };

  const options = (
    <select value={look} onChange={(event) => setLook(event.target.value as AppearancePreference)} aria-label={i18n("lookMode", "Ambiance")}>
      {LOOKS.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {i18n(entry.key, entry.fallback)}
        </option>
      ))}
    </select>
  );

  return (
    <div className="tasks-page">
      <header className="tasks-head">
        <h1>{i18n("personasTitle")}</h1>
        <p>{i18n("personaIntro", "Une ambiance pour chaque moment, à changer d'un geste.")}</p>
      </header>
      <form className="tasks-add" onSubmit={save}>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder={i18n("personaName", "Nom du persona")} aria-label={i18n("personaName", "Nom du persona")} />
        {options}
        <button type="submit" disabled={!name.trim()}>
          {editing ? i18n("save") : i18n("taskAdd", "Ajouter")}
        </button>
      </form>
      {personas.length === 0 ? (
        <p className="tasks-empty">{i18n("personaEmpty", "Crée ton premier persona au-dessus, par exemple « Travail » ou « Jeu ».")}</p>
      ) : (
        <ul className="tiles">
          {personas.map((persona) => {
            const choice = personaLook(persona.data as Record<string, unknown>);
            const label = LOOKS.find((entry) => entry.id === choice)!;
            return (
              <li key={persona.id} className="tile">
                <button type="button" className="tile__main" onClick={() => { updateSettings({ appearance: choice }); success(i18n("applied")); }}>
                  <span className="look-mode__view">
                    <ScenePreview colors={skin.modes[choice === "auto" ? skinMode : choice].scene} />
                  </span>
                  <strong>{persona.label}</strong>
                  <span>{i18n(label.key, label.fallback)}</span>
                </button>
                <button type="button" className="task-tool" aria-label={`${i18n("edit")} ${persona.label}`} onClick={() => { setEditing(persona.id); setName(persona.label); setLook(choice); }}>
                  <Icon name="pencil" className="h-5 w-5" />
                </button>
                <button type="button" className="task-tool" aria-label={`${i18n("delete")} ${persona.label}`} onClick={() => { if (editing === persona.id) { setEditing(null); setName(""); } attempt(() => remove(persona.id), "deleted"); }}>
                  <Icon name="trash-2" className="h-5 w-5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
