"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSettings } from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/lib/hooks/useI18n";
import { useUserData } from "@/lib/hooks/useUserData";
import { Icon } from "@/lib/icons";
import { DECK_GROUPS } from "@/lib/deck";

type MacroData = { action?: string; href?: string; setting?: string };

const isPage = (href?: string): href is string => Boolean(href && /^\/(?![/\\])/.test(href));

export default function MacrosPage() {
  const i18n = useI18n();
  const router = useRouter();
  const { settings, update } = useSettings();
  const { success, error: showError } = useToast();
  const { items: macros, create, remove } = useUserData("macro");
  const [name, setName] = useState("");
  const [target, setTarget] = useState("/tasks/");

  const pages = DECK_GROUPS.flatMap((group) => group.pages.filter((page) => !page.adminOnly));
  const describe = (data: MacroData) => {
    if (data.action !== "navigate") return i18n("macroBrain", "Allumer ou éteindre Brain");
    const page = pages.find((item) => item.href.replace(/\/$/, "") === data.href?.replace(/\/$/, ""));
    return `${i18n("deckOpen", "Ouvrir")} ${page ? i18n(page.label) : data.href ?? "—"}`;
  };

  const add = async (event: FormEvent) => {
    event.preventDefault();
    const label = name.trim();
    if (!label) return;
    try {
      await create(label, "", target === "brain" ? { action: "toggle", setting: "brainEnabled" } : { action: "navigate", href: target });
      setName("");
      success(i18n("created"));
    } catch {
      showError(i18n("error"));
    }
  };

  const run = (data: MacroData) => {
    if (data.action === "navigate") {
      if (isPage(data.href)) router.push(data.href);
      else showError(i18n("error"));
      return;
    }
    update({ brainEnabled: !settings.brainEnabled });
    success(i18n("applied"));
  };

  const erase = async (id: string) => {
    try {
      await remove(id);
      success(i18n("deleted"));
    } catch {
      showError(i18n("error"));
    }
  };

  return (
    <div className="tasks-page">
      <header className="tasks-head">
        <h1>{i18n("macrosTitle")}</h1>
        <p>{i18n("macroIntro", "Un bouton pour chaque chose que tu fais souvent.")}</p>
      </header>
      <form className="tasks-add" onSubmit={add}>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder={i18n("macroName", "Nom du raccourci")} aria-label={i18n("macroName", "Nom du raccourci")} />
        <select value={target} onChange={(event) => setTarget(event.target.value)} aria-label={i18n("action")}>
          <optgroup label={i18n("openPage")}>
            {pages.map((page) => (
              <option key={page.id} value={page.href}>
                {i18n(page.label)}
              </option>
            ))}
          </optgroup>
          <option value="brain">{i18n("macroBrain", "Allumer ou éteindre Brain")}</option>
        </select>
        <button type="submit" disabled={!name.trim()}>
          {i18n("taskAdd", "Ajouter")}
        </button>
      </form>
      {macros.length === 0 ? (
        <p className="tasks-empty">{i18n("macroEmpty", "Donne un nom à ton premier raccourci au-dessus.")}</p>
      ) : (
        <ul className="tiles">
          {macros.map((macro) => (
            <li key={macro.id} className="tile">
              <button type="button" className="tile__main" onClick={() => run(macro.data as MacroData)}>
                <Icon name="bolt" className="h-6 w-6" />
                <strong>{macro.label}</strong>
                <span>{describe(macro.data as MacroData)}</span>
              </button>
              <button type="button" className="task-tool" aria-label={`${i18n("delete")} ${macro.label}`} onClick={() => erase(macro.id)}>
                <Icon name="trash-2" className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
