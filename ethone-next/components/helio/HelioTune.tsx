"use client";

import { useState, type FormEvent } from "react";
import { useSettings } from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import { ASSISTANT_NAME } from "@/lib/brain/assistant";
import type { HelioKey, HelioText } from "@/lib/helio-copy";
import type { Assistant } from "@/lib/hooks/useBrain";
import { Icon } from "@/lib/icons";
import type { BrainPermissions } from "@/lib/settings";

const TONES = ["calm", "direct", "warm", "technical", "creative"] as const;
const LENGTHS = ["brief", "balanced", "detailed"] as const;
const ACCESS = ["tasks", "calendar", "notes", "connections", "gaming", "activity", "settings"] as const satisfies readonly (keyof BrainPermissions)[];

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="helio-row">
      <span>{label}</span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className="look-switch" onClick={() => onChange(!on)}><span /></button>
    </div>
  );
}

function Choice<T extends string>({ label, values, value, prefix, t, onChange }: { label: string; values: readonly T[]; value: string; prefix: string; t: HelioText; onChange: (value: T) => void }) {
  return (
    <section>
      <h3>{label}</h3>
      <div className="helio-choice" role="radiogroup" aria-label={label}>
        {values.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}>{t(`${prefix}_${id}` as HelioKey)}</button>
        ))}
      </div>
    </section>
  );
}

export default function HelioTune({ assistant, t }: { assistant: Assistant; t: HelioText }) {
  const { settings, update } = useSettings();
  const { error } = useToast();
  const { preferences, patch, memories, remember, forget } = assistant;
  const [fact, setFact] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const text = fact.trim();
    if (!text) return;
    try {
      await remember(text);
      setFact("");
    } catch {
      error(t("memoryFail"));
    }
  };

  return (
    <div className="helio-tune">
      <section>
        <h3><label htmlFor="helio-name">{t("name")}</label></h3>
        <input
          id="helio-name"
          key={preferences.assistantName}
          defaultValue={preferences.assistantName}
          maxLength={20}
          onBlur={(event) => patch("assistantName", event.target.value.trim() || ASSISTANT_NAME)}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        />
      </section>
      <Choice label={t("tone")} values={TONES} value={preferences.tone} prefix="tone" t={t} onChange={(tone) => patch("tone", tone)} />
      <Choice label={t("length")} values={LENGTHS} value={preferences.detail} prefix="length" t={t} onChange={(detail) => patch("detail", detail)} />
      <section>
        <h3>{t("access")}</h3>
        <p>{t("accessHint")}</p>
        {ACCESS.map((id) => (
          <Switch key={id} label={t(id)} on={settings.brainPermissions[id]} onChange={(on) => update({ brainPermissions: { ...settings.brainPermissions, [id]: on } })} />
        ))}
      </section>
      <section>
        <h3>{t("memory")}</h3>
        <Switch label={t("memoryOn")} on={preferences.memory.enabled} onChange={(on) => patch("memory.enabled", on)} />
        {preferences.memory.enabled && (
          <>
            <form onSubmit={(event) => void save(event)}>
              <input value={fact} onChange={(event) => setFact(event.target.value)} maxLength={300} placeholder={t("memoryAdd")} aria-label={t("memoryAdd")} />
              <button type="submit" disabled={!fact.trim()}>{t("add")}</button>
            </form>
            {memories.length ? (
              <ul>
                {memories.map((memory) => (
                  <li key={memory.id}>
                    <span>{memory.value}</span>
                    <button type="button" aria-label={`${t("erase")} : ${memory.value}`} onClick={() => void forget(memory.id)}><Icon name="x" /></button>
                  </li>
                ))}
              </ul>
            ) : <p>{t("memoryNone")}</p>}
          </>
        )}
      </section>
    </div>
  );
}
