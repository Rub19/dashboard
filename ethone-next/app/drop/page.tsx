"use client";

import { Suspense, useState } from "react";
import PublicLink, { CopyLink, type PublicText } from "@/components/files/PublicLink";
import { useSettings } from "@/components/SettingsProvider";
import { uploadPublic, WorkerError } from "@/lib/api";
import { formatBytes } from "@/lib/files";
import { Icon } from "@/lib/icons";
import { publicProblem, type PublicKey } from "@/lib/public-copy";

type Drop = { title: string; description?: string; maxFiles?: number | null; maxSize?: number | null; fileCount?: number; expiresAt?: string | null };
type Sent = { id: string; file: File; state: "sending" | "sent" | PublicKey };

function DropZone({ drop, query, t, refresh }: { drop: Drop; query: string; t: PublicText; refresh: () => void }) {
  const { settings } = useSettings();
  const [list, setList] = useState<Sent[]>([]);
  const [over, setOver] = useState(false);
  const mark = (id: string, state: Sent["state"]) => setList((rows) => rows.map((row) => (row.id === id ? { ...row, state } : row)));

  async function send(rows: Sent[]) {
    for (const row of rows) {
      if (drop.maxSize && row.file.size > drop.maxSize) {
        mark(row.id, "tooLarge");
        continue;
      }
      mark(row.id, "sending");
      try {
        await uploadPublic(`/api/cloud/drops/upload?${query}`, row.file);
        mark(row.id, "sent");
      } catch (failure) {
        mark(row.id, failure instanceof WorkerError ? publicProblem(failure.code, failure.status) : "failed");
      }
    }
    refresh();
  }

  function add(files: FileList | null) {
    const rows = Array.from(files ?? []).map((file) => ({ id: crypto.randomUUID(), file, state: "sending" as const }));
    if (!rows.length) return;
    setList((current) => [...rows, ...current]);
    void send(rows);
  }

  return (
    <>
      {drop.description && <p className="public-text">{drop.description}</p>}
      <label
        className="public-drop"
        data-over={over}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          add(event.dataTransfer.files);
        }}
      >
        <Icon name="upload-cloud" />
        <strong>{t("choose")}</strong>
        <span>{t("dropHere")}</span>
        <input
          type="file"
          multiple
          onChange={(event) => {
            add(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
      {list.length > 0 && (
        <ul className="public-sent" aria-live="polite">
          {list.map((row) => (
            <li key={row.id} data-state={row.state}>
              <span>{row.file.name}</span>
              {row.state === "sending" ? (
                <i aria-label={t("sending", { name: row.file.name })} />
              ) : row.state === "sent" ? (
                <b>{t("sent")}</b>
              ) : (
                <>
                  <b>{t(row.state)}</b>
                  {row.state !== "tooLarge" && (
                    <button type="button" className="auth-link" onClick={() => void send([row])}>
                      {t("retry")}
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <ul className="public-limits">
        {drop.maxFiles ? <li>{t("room", { n: drop.maxFiles })}</li> : null}
        {drop.maxSize ? <li>{t("maxSize", { size: formatBytes(drop.maxSize) })}</li> : null}
        {drop.expiresAt ? <li>{t("until", { date: new Date(drop.expiresAt).toLocaleDateString(settings.language, { day: "numeric", month: "long" }) })}</li> : null}
      </ul>
      <CopyLink t={t} />
    </>
  );
}

export default function DropPage() {
  return (
    <Suspense>
      <PublicLink<Drop> kind="drops" title={(drop) => drop.title}>
        {(drop, query, t, refresh) => <DropZone drop={drop} query={query} t={t} refresh={refresh} />}
      </PublicLink>
    </Suspense>
  );
}
