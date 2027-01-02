"use client";

import { useRef, useState, type DragEvent } from "react";
import { useToast } from "@/components/ToastProvider";
import { TURN_LIMIT } from "@/lib/brain/assistant";
import type { HelioText } from "@/lib/helio-copy";
import type { BrainAttachment } from "@/lib/hooks/useBrain";
import { Icon } from "@/lib/icons";

const READABLE = /\.(txt|md|markdown|csv|tsv|json|ya?ml|xml|html?|css|jsx?|tsx?|py|java|c|cpp|cs|go|rs|rb|php|sql|sh|log|ini|toml)$/i;
const FILE_LIMIT = TURN_LIMIT - 120;

export default function HelioComposer({ t, busy, onSend, onStop, onTalk }: {
  t: HelioText;
  busy: boolean;
  onSend: (text: string, files: BrainAttachment[]) => boolean;
  onStop: () => void;
  onTalk?: () => void;
}) {
  const { error } = useToast();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<BrainAttachment[]>([]);
  const [over, setOver] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const add = async (list: FileList | null) => {
    for (const file of Array.from(list ?? []).slice(0, 2)) {
      if (!file.type.startsWith("text/") && !READABLE.test(file.name)) {
        error(t("fileType"));
        continue;
      }
      const content = await file.slice(0, FILE_LIMIT * 4).text();
      setFiles((now) => [...now.slice(-1), { id: crypto.randomUUID(), name: file.name, content: content.slice(0, FILE_LIMIT), cut: file.size > FILE_LIMIT }]);
    }
    if (picker.current) picker.current.value = "";
    box.current?.focus();
  };

  const submit = () => {
    if (!onSend(text, files)) return;
    setText("");
    setFiles([]);
    if (box.current) box.current.style.height = "";
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    void add(event.dataTransfer.files);
  };

  return (
    <form
      className="helio-write"
      data-over={over || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      {files.length > 0 && (
        <div className="helio-files">
          {files.map((file) => (
            <span key={file.id} className="helio-file">
              <Icon name="file-text" />
              <span>{file.name}</span>
              {file.cut && <small>{t("fileCut")}</small>}
              <button type="button" aria-label={`${t("fileRemove")} ${file.name}`} onClick={() => setFiles((now) => now.filter((item) => item.id !== file.id))}><Icon name="x" /></button>
            </span>
          ))}
        </div>
      )}
      <div>
        <input ref={picker} type="file" multiple hidden onChange={(event) => void add(event.target.files)} />
        <button type="button" onClick={() => picker.current?.click()} aria-label={t("attach")} title={t("attach")}><Icon name="plus" /></button>
        <textarea
          ref={box}
          rows={1}
          value={text}
          data-testid="brain-input"
          placeholder={t("ask")}
          aria-label={t("ask")}
          onChange={(event) => {
            setText(event.target.value);
            event.target.style.height = "auto";
            event.target.style.height = `${Math.min(event.target.scrollHeight, 200)}px`;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        {busy ? (
          <button type="button" className="helio-go" onClick={onStop} aria-label={t("stop")} title={t("stop")}><i /></button>
        ) : text.trim() || !onTalk ? (
          <button type="submit" className="helio-go" disabled={!text.trim()} aria-label={t("send")} title={t("send")}><Icon name="arrow-up" /></button>
        ) : (
          <button type="button" onClick={onTalk} aria-label={t("talk")} title={t("talk")}><Icon name="microphone" /></button>
        )}
      </div>
    </form>
  );
}
