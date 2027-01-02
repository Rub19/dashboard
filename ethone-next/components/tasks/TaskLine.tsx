"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useI18n } from "@/lib/hooks/useI18n";
import type { CloudTaskItem, TaskPriority } from "@/lib/hooks/useCloudTasks";
import { hapticSuccessPattern } from "@/lib/haptics";
import { Icon } from "@/lib/icons";
import { dayKey, PRIORITIES } from "@/lib/task-groups";

export type TaskPatch = { title?: string; done?: boolean; data?: CloudTaskItem["data"] };

export default function TaskLine({ task, onChange, onRemove }: { task: CloudTaskItem; onChange: (id: string, patch: TaskPatch) => void; onRemove: (id: string) => void }) {
  const i18n = useI18n();
  const router = useRouter();
  const still = useReducedMotion();
  const [draft, setDraft] = useState<string | null>(null);
  const priority: TaskPriority = task.data?.priority === "urgent" ? "high" : task.data?.priority ?? "medium";
  const due = task.data?.dueDate ? new Date(task.data.dueDate) : null;
  const names: Record<string, string> = { low: i18n("taskLow", "Basse"), medium: i18n("taskMedium", "Normale"), high: i18n("taskHigh", "Haute") };
  const saveTitle = () => {
    const title = draft?.trim();
    if (title && title !== task.title) onChange(task.id, { title });
    setDraft(null);
  };
  const nextPriority = PRIORITIES[(PRIORITIES.indexOf(priority) + 1) % PRIORITIES.length];

  return (
    <motion.li layout={!still} initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: still ? 0 : 40 }} className="task-line" data-done={task.done}>
      <button
        type="button"
        role="checkbox"
        aria-checked={Boolean(task.done)}
        aria-label={task.title}
        className="task-check"
        onClick={() => {
          if (!task.done) hapticSuccessPattern();
          onChange(task.id, { done: !task.done });
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6.5 12.5 3.7 3.7 7.3-8" pathLength="1" />
        </svg>
      </button>
      {draft === null ? (
        <button type="button" className="task-title" onClick={() => setDraft(task.title)} title={i18n("taskRename", "Renommer")}>
          {task.title}
        </button>
      ) : (
        <input
          autoFocus
          className="task-title"
          value={draft}
          aria-label={i18n("taskRename", "Renommer")}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={saveTitle}
          onKeyDown={(event) => {
            if (event.key === "Enter") saveTitle();
            if (event.key === "Escape") setDraft(null);
          }}
        />
      )}
      <div className="task-tools">
        <label className="task-date" data-empty={!due}>
          <span>{due ? due.toLocaleDateString([], { day: "numeric", month: "short" }) : i18n("taskDate", "Date")}</span>
          <input
            type="date"
            value={due ? dayKey(due) : ""}
            aria-label={`${i18n("taskDate", "Date")} : ${task.title}`}
            onChange={(event) => event.target.value && onChange(task.id, { data: { dueDate: new Date(`${event.target.value}T12:00`).toISOString() } })}
          />
        </label>
        <button type="button" className="task-priority" data-level={priority} onClick={() => onChange(task.id, { data: { priority: nextPriority } })} title={i18n("taskPriority", "Changer la priorité")}>
          {names[priority]}
        </button>
        {!task.done && (
          <button type="button" className="task-tool" onClick={() => router.push("/focus")} aria-label={i18n("focus")} title={i18n("focus")}>
            <Icon name="focus" className="h-5 w-5" />
          </button>
        )}
        <button type="button" className="task-tool" onClick={() => onRemove(task.id)} aria-label={i18n("delete", "Supprimer")} title={i18n("delete", "Supprimer")}>
          <Icon name="trash" className="h-5 w-5" />
        </button>
      </div>
    </motion.li>
  );
}
