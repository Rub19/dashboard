"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import NoteEditor, { type NoteDraft } from "@/components/notes/NoteEditor";
import { useSettings } from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import { indexSpotlightItems } from "@/lib/apple";
import { hapticRigidImpact } from "@/lib/haptics";
import { useItems, type Item } from "@/lib/hooks/useItems";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { Icon } from "@/lib/icons";
import { nativeShare } from "@/lib/native";
import { findNotes, groupNotes, htmlToMarkdown, isPinned, noteTime, stripMarkup, type NoteSort } from "@/lib/notes";
import { notesCopy } from "@/lib/notes-copy";

type Open = { key: string; id: string | null };

export default function NotesPage() {
  const { settings } = useSettings();
  const t = useMemo(() => notesCopy(settings.language), [settings.language]);
  const { success, error } = useToast();
  const { items, loading, isOffline, create, update, remove } = useItems("notes");
  const { reduced } = useMotionPref();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<NoteSort>("recent");
  const [open, setOpen] = useState<Open | null>(null);
  const [showing, setShowing] = useState(false);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    indexSpotlightItems(items.map((note) => ({ id: `note-${note.id}`, title: note.title, description: stripMarkup(note.body ?? "").slice(0, 200), contentType: "public.text", url: `ethone://notes/${note.id}` })));
  }, [items]);

  useEffect(() => {
    if (asked.current || open || !items.length) return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("selected") ?? params.get("note");
    const wanted = id ? items.find((note) => note.id === id) : undefined;
    asked.current = true;
    const target = wanted ?? groupNotes(items, "recent", new Date())[0]?.notes[0];
    if (target) {
      setOpen({ key: target.id, id: target.id });
      setShowing(Boolean(wanted));
    }
  }, [items, open]);

  const groups = useMemo(() => groupNotes(findNotes(items, query), sort, new Date()), [items, query, sort]);
  const note = open?.id ? items.find((item) => item.id === open.id) ?? null : null;
  const today = new Date().toDateString();

  const show = (id: string | null) => {
    setOpen({ key: id ?? crypto.randomUUID(), id });
    setShowing(true);
  };

  async function attempt(work: () => Promise<unknown>) {
    try {
      await work();
      return true;
    } catch {
      error(t("failed"));
      return false;
    }
  }

  async function save(id: string | null, draft: NoteDraft) {
    const title = draft.title.trim() || stripMarkup(draft.body).slice(0, 60) || t("untitled");
    if (id) {
      await update(id, { title, body: draft.body });
      return id;
    }
    const saved = await create({ title, body: draft.body });
    setOpen((now) => (now && !now.id ? { ...now, id: saved.id } : now));
    return saved.id;
  }

  const copyBack = (notes: Item[]) => attempt(() => Promise.all(notes.map(({ title, body, data }) => create({ title, body, data }))));

  async function erase(notes: Item[]) {
    hapticRigidImpact();
    if (open?.id && notes.some((item) => item.id === open.id)) {
      setOpen(null);
      setShowing(false);
    }
    setPicked(null);
    if (!(await attempt(() => Promise.all(notes.map((item) => remove(item.id)))))) return;
    success(notes.length === 1 ? t("removed") : t("removedMany", { n: notes.length }), undefined, { label: t("undo"), onClick: () => void copyBack(notes) });
  }

  async function share({ title, body }: NoteDraft) {
    const text = htmlToMarkdown(body);
    const result = await nativeShare({ title, text: `${title}\n\n${text}`.trim() });
    if (result.ok || result.error?.name === "AbortError") return;
    await attempt(async () => {
      await navigator.clipboard.writeText(`${title}\n\n${text}`.trim());
      success(t("copied"));
    });
  }

  function download({ title, body }: NoteDraft) {
    const url = URL.createObjectURL(new Blob([`# ${title || t("untitled")}\n\n${htmlToMarkdown(body)}\n`], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(title || t("untitled")).replace(/[\\/:*?"<>|]/g, " ").trim()}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const toggle = (id: string) =>
    setPicked((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const chosen = items.filter((item) => picked?.has(item.id));

  return (
    <div className="notes" data-note-open={showing}>
      <section className="notes-list" aria-label={t("title")}>
        <header>
          <h1>{t("title")}</h1>
          <button type="button" className="notes-new" onClick={() => show(null)}>
            <Icon name="plus" />
            {t("fresh")}
          </button>
        </header>
        <div className="notes-find">
          <label>
            <Icon name="search" />
            <input type="search" value={query} placeholder={t("search")} aria-label={t("search")} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </div>
        {picked ? (
          <div className="notes-bar">
            <span>{t("selected", { n: picked.size })}</span>
            <button type="button" disabled={!chosen.length} onClick={() => void attempt(() => Promise.all(chosen.map(({ title, body, data }) => create({ title: t("copyOf", { title }), body, data: { ...data, pinned: false } })))).then(() => setPicked(null))}>
              {t("duplicate")}
            </button>
            <button type="button" disabled={!chosen.length} onClick={() => void erase(chosen)}>
              {t("remove")}
            </button>
            <button type="button" onClick={() => setPicked(null)}>
              {t("done")}
            </button>
          </div>
        ) : (
          items.length > 1 && (
            <div className="notes-bar">
              <select value={sort} aria-label={t("sort")} onChange={(event) => setSort(event.target.value as NoteSort)}>
                <option value="recent">{t("recent")}</option>
                <option value="title">{t("byTitle")}</option>
                <option value="length">{t("byLength")}</option>
              </select>
              <button type="button" onClick={() => setPicked(new Set())}>
                {t("select")}
              </button>
            </div>
          )
        )}
        <div className="notes-scroll">
          {isOffline && <p className="notes-offline">{t("offline")}</p>}
          {loading && !items.length && <div className="notes-wait" role="status" aria-label={t("title")} />}
          {groups.map((group) => (
            <section key={group.id}>
              {group.id !== "all" && <h2>{t(group.id)}</h2>}
              <ul>
                <AnimatePresence initial={false}>
                  {group.notes.map((item) => {
                    const at = noteTime(item);
                    return (
                      <motion.li key={item.id} layout={reduced ? false : "position"} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.24 }}>
                        <button
                          type="button"
                          className="notes-row"
                          data-testid="note-open"
                          data-context-menu="note"
                          data-context-id={item.id}
                          aria-current={!picked && item.id === open?.id ? "true" : undefined}
                          aria-pressed={picked ? picked.has(item.id) : undefined}
                          onClick={() => (picked ? toggle(item.id) : show(item.id))}
                        >
                          {picked && <i aria-hidden="true">{picked.has(item.id) && <Icon name="check" />}</i>}
                          <span>
                            <strong>{item.title || t("untitled")}</strong>
                            <small>
                              {at > 0 && <time dateTime={new Date(at).toISOString()}>{new Date(at).toLocaleString(settings.language, new Date(at).toDateString() === today ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" })}</time>}
                              {stripMarkup(item.body ?? "").slice(0, 90) || t("blank")}
                            </small>
                          </span>
                          {isPinned(item) && <Icon name="pin" />}
                        </button>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </section>
          ))}
          {!loading && query && !groups.length && <p className="notes-none">{t("nothing", { query })}</p>}
        </div>
      </section>
      {open ? (
        <NoteEditor
          key={open.key}
          note={note}
          t={t}
          onSave={save}
          onBack={() => setShowing(false)}
          onPin={() => note && void attempt(() => update(note.id, { data: { ...note.data, pinned: !isPinned(note) } }))}
          onShare={(draft) => void share(draft)}
          onDownload={download}
          onRemove={() => note && void erase([note])}
        />
      ) : (
        <div className="notes-start">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="56" r="26" />
            <path d="M14 78h92M26 92h68M42 106h36" />
          </svg>
          <h2>{t(items.length ? "title" : "emptyTitle")}</h2>
          {!items.length && <p>{t("emptyText")}</p>}
          <button type="button" className="notes-new" onClick={() => show(null)}>
            <Icon name="plus" />
            {t("fresh")}
          </button>
        </div>
      )}
    </div>
  );
}
