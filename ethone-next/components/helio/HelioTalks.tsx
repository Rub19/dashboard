"use client";

import { useEffect, useState } from "react";
import type { HelioText } from "@/lib/helio-copy";
import { conversationTitle, type Assistant } from "@/lib/hooks/useBrain";
import { Icon } from "@/lib/icons";

export default function HelioTalks({ assistant, t, onPick }: { assistant: Assistant; t: HelioText; onPick: () => void }) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [sure, setSure] = useState<string | null>(null);
  const wanted = query.trim().toLowerCase();

  useEffect(() => {
    if (!sure) return;
    const id = setTimeout(() => setSure(null), 4000);
    return () => clearTimeout(id);
  }, [sure]);

  const list = assistant.conversations
    .filter((item) => item.messages.length && (!wanted || conversationTitle(item).toLowerCase().includes(wanted) || item.messages.some((message) => message.content.toLowerCase().includes(wanted))))
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.updatedAt - a.updatedAt);

  return (
    <div className="helio-talks">
      <button type="button" className="helio-new" onClick={() => { assistant.begin(); onPick(); }}><Icon name="plus" />{t("newTalk")}</button>
      <label className="tasks-search"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("findTalk")} aria-label={t("findTalk")} /></label>
      {wanted && !list.length && <p>{t("noTalk")}</p>}
      <ul>
        {list.map((item) => {
          const title = conversationTitle(item) || t("untitled");
          return (
            <li key={item.id} data-active={item.id === assistant.active?.id || undefined}>
              {editing === item.id ? (
                <input
                  autoFocus
                  defaultValue={title}
                  aria-label={t("rename")}
                  onBlur={(event) => { assistant.rename(item.id, event.target.value); setEditing(null); }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                    if (event.key === "Escape") setEditing(null);
                  }}
                />
              ) : (
                <button type="button" className="helio-talk" onClick={() => { assistant.select(item.id); onPick(); }}>{title}</button>
              )}
              <span>
                <button type="button" aria-pressed={!!item.favorite} aria-label={`${t(item.favorite ? "unstar" : "star")} : ${title}`} title={t(item.favorite ? "unstar" : "star")} onClick={() => assistant.star(item.id)}><Icon name="star" /></button>
                <button type="button" aria-label={`${t("rename")} : ${title}`} title={t("rename")} onClick={() => setEditing(item.id)}><Icon name="file-edit" /></button>
                <button type="button" data-sure={sure === item.id || undefined} aria-label={`${t(sure === item.id ? "eraseSure" : "erase")} ${title}`} title={t(sure === item.id ? "eraseSure" : "erase")} onClick={() => (sure === item.id ? assistant.erase(item.id) : setSure(item.id))}>
                  {sure === item.id ? t("eraseSure") : <Icon name="trash-2" />}
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
