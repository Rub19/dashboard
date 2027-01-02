"use client";

import { useState, type FormEvent } from "react";
import { AnimatePresence } from "framer-motion";
import AiTaskDrawer from "@/components/tasks/AiTaskDrawer";
import TaskLine, { type TaskPatch } from "@/components/tasks/TaskLine";
import { useToast } from "@/components/ToastProvider";
import { useCloudTasks } from "@/lib/hooks/useCloudTasks";
import { useI18n } from "@/lib/hooks/useI18n";
import { Icon } from "@/lib/icons";
import { groupTasks, type TaskGroupId } from "@/lib/task-groups";
import type { GeneratedTask } from "@/lib/tasks/ai-task-engine";

export default function TasksPage() {
  const i18n = useI18n();
  const { items, loading, error, create, update, remove, reload } = useCloudTasks();
  const { notify, error: showError } = useToast();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [query, setQuery] = useState("");
  const [planning, setPlanning] = useState(false);
  const [board, setBoard] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const names: Record<TaskGroupId, string> = {
    late: i18n("taskLate", "En retard"),
    today: i18n("deckToday", "Aujourd'hui"),
    later: i18n("taskLater", "Plus tard"),
    someday: i18n("taskSomeday", "Sans date"),
    done: i18n("taskDone", "Terminées"),
  };
  const groups = groupTasks(items, new Date(), query);
  const done = items.filter((task) => task.done).length;
  const left = items.length - done;

  const add = async (event: FormEvent) => {
    event.preventDefault();
    const name = title.trim();
    if (!name) return;
    setTitle("");
    try {
      await create({ title: name, body: "", done: false, data: { priority: "medium", dueDate: date ? new Date(`${date}T12:00`).toISOString() : undefined } });
      notify.taskAdded(name);
      setDate("");
    } catch {
      setTitle(name);
      showError(i18n("taskSaveError", "La tâche n'a pas pu être enregistrée."));
    }
  };

  const change = async (id: string, patch: TaskPatch) => {
    try {
      await update(id, patch);
    } catch {
      showError(i18n("taskSaveError", "La tâche n'a pas pu être enregistrée."));
    }
  };

  const erase = async (id: string) => {
    try {
      await remove(id);
      notify.taskDeleted();
    } catch {
      showError(i18n("taskRemoveError", "La tâche n'a pas pu être supprimée."));
    }
  };

  const addPlan = async (tasks: GeneratedTask[]) => {
    for (const task of tasks) {
      await create({ title: task.title, body: "", done: false, data: { priority: task.priority, dueDate: new Date().toISOString() } });
    }
  };

  return (
    <div className="tasks-page" data-wide={board}>
      <header className="tasks-head">
        <h1>{loading && !items.length ? i18n("tasks") : left === 0 ? i18n("deckTasksEmpty", "Tout est fait") : i18n(left === 1 ? "deckSumTask" : "deckSumTasks").replace("{count}", String(left))}</h1>
        {items.length > 0 && (
          <div className="tasks-progress" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done} aria-label={names.done}>
            <span style={{ transform: `scaleX(${done / items.length})` }} />
          </div>
        )}
      </header>

      <form className="tasks-add" onSubmit={add}>
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={i18n("deckNewTask", "Nouvelle tâche")} aria-label={i18n("deckNewTask", "Nouvelle tâche")} />
        <input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label={i18n("taskDate", "Date")} />
        <button type="submit" disabled={!title.trim()}>
          {i18n("taskAdd", "Ajouter")}
        </button>
      </form>

      <div className="tasks-bar">
        <label className="tasks-search">
          <Icon name="search" className="h-5 w-5" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={i18n("search")} aria-label={i18n("search")} />
        </label>
        <button type="button" className="tasks-plan" aria-pressed={board} onClick={() => setBoard((value) => !value)}>
          <Icon name="columns" className="h-5 w-5" />
          {i18n("taskBoard", "Colonnes")}
        </button>
        <button type="button" className="tasks-plan" onClick={() => setPlanning(true)}>
          <Icon name="sparkles" className="h-5 w-5" />
          {i18n("taskPlan", "Préparer un plan")}
        </button>
      </div>

      {error && items.length === 0 ? (
        <div className="tasks-empty">
          <p>{i18n("taskLoadError", "Tes tâches n'ont pas pu être chargées. Vérifie ta connexion.")}</p>
          <button type="button" className="tasks-plan" onClick={() => reload()}>
            {i18n("taskRetry", "Réessayer")}
          </button>
        </div>
      ) : groups.length === 0 && !loading ? (
        <p className="tasks-empty">{query ? i18n("taskNoMatch", "Aucune tâche ne porte ce nom.") : i18n("taskEmptyInvite", "Écris ta première tâche au-dessus.")}</p>
      ) : (
        <div className={board ? "tasks-board" : undefined}>
        {groups.map((group) => {
          const folded = group.id === "done" && !showDone && !query && !board;
          return (
            <section key={group.id} className="tasks-group" data-group={group.id}>
              <h2>
                {group.id === "done" && !board ? (
                  <button type="button" aria-expanded={!folded} onClick={() => setShowDone((value) => !value)}>
                    {names.done} <span>{group.tasks.length}</span>
                    <Icon name="chevronDown" className="h-5 w-5" />
                  </button>
                ) : (
                  <>
                    {names[group.id]} <span>{group.tasks.length}</span>
                  </>
                )}
              </h2>
              {!folded && (
                <ul>
                  <AnimatePresence initial={false} mode="popLayout">
                    {group.tasks.map((task) => (
                      <TaskLine key={task.id} task={task} onChange={change} onRemove={erase} />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </section>
          );
        })}
        </div>
      )}
      <AiTaskDrawer isOpen={planning} onClose={() => setPlanning(false)} onAddTasks={addPlan} />
    </div>
  );
}
