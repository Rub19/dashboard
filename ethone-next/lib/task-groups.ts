import type { CloudTaskItem, TaskPriority } from "@/lib/hooks/useCloudTasks";

export type TaskGroupId = "late" | "today" | "later" | "someday" | "done";
export const TASK_GROUP_ORDER: TaskGroupId[] = ["late", "today", "later", "someday", "done"];
export const PRIORITIES: TaskPriority[] = ["low", "medium", "high"];

const RANK: Record<string, number> = { urgent: 0, high: 0, medium: 1, low: 2 };

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function taskGroup(task: CloudTaskItem, now: Date): TaskGroupId {
  if (task.done) return "done";
  const due = task.data?.dueDate ? new Date(task.data.dueDate) : null;
  if (!due || Number.isNaN(due.getTime())) return "someday";
  const day = dayKey(due);
  const today = dayKey(now);
  return day < today ? "late" : day === today ? "today" : "later";
}

export function groupTasks(tasks: CloudTaskItem[], now: Date, query = ""): { id: TaskGroupId; tasks: CloudTaskItem[] }[] {
  const needle = query.trim().toLowerCase();
  const found = tasks
    .filter((task) => !needle || task.title.toLowerCase().includes(needle))
    .sort(
      (a, b) =>
        (a.data?.dueDate ?? "").localeCompare(b.data?.dueDate ?? "") || (RANK[a.data?.priority ?? "medium"] ?? 1) - (RANK[b.data?.priority ?? "medium"] ?? 1)
    );
  return TASK_GROUP_ORDER.map((id) => ({ id, tasks: found.filter((task) => taskGroup(task, now) === id) })).filter((group) => group.tasks.length > 0);
}
