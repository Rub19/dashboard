"use client";

import { useEffect, useState } from "react";
import { AgendaWidget, BillsWidget, FocusWidget, MailWidget, MusicWidget, NotesWidget, PlayWidget, TasksWidget, WeatherWidget } from "@/components/today/widgets";
import WidgetChooser from "@/components/today/WidgetChooser";
import { useCloudTasks } from "@/lib/hooks/useCloudTasks";
import { useI18n } from "@/lib/hooks/useI18n";
import { useItems } from "@/lib/hooks/useItems";
import { useLiveData } from "@/lib/hooks/useLiveData";
import { useLocalStorage } from "@/lib/hooks/useLocalStorage";
import { useUserIdentity } from "@/lib/hooks/useUserIdentity";
import { Icon } from "@/lib/icons";
import { cleanWidgets, DEFAULT_TODAY_WIDGETS, greetingKey, sameDay, type TodayWidgetId } from "@/lib/today";

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export default function TodayHome() {
  const i18n = useI18n();
  const now = useNow();
  const { displayName, isGuest } = useUserIdentity();
  const live = useLiveData();
  const tasks = useCloudTasks();
  const { items: notes, loading: notesLoading } = useItems("notes");
  const { items: events, loading: eventsLoading } = useItems("events");
  const [stored, setStored] = useLocalStorage<TodayWidgetId[]>("ethone-today-widgets", DEFAULT_TODAY_WIDGETS);
  const chosen = cleanWidgets(stored);
  const [opened, setOpened] = useState<TodayWidgetId | null | undefined>(undefined);
  const [choosing, setChoosing] = useState(false);
  const current = opened === undefined ? chosen[0] : opened;

  useEffect(() => {
    const choose = () => setChoosing(true);
    window.addEventListener("v8:open-widget-picker", choose);
    window.addEventListener("v8:toggle-customize-home", choose);
    return () => {
      window.removeEventListener("v8:open-widget-picker", choose);
      window.removeEventListener("v8:toggle-customize-home", choose);
    };
  }, []);

  const today = events
    .filter((event) => sameDay(event.startAt, now))
    .sort((a, b) => new Date(a.startAt || 0).getTime() - new Date(b.startAt || 0).getTime());
  const ahead = today.filter((event) => new Date(event.endAt || event.startAt || 0) >= now).length;
  const left = tasks.items.filter((item) => !item.done).length;

  const count = (value: number, one: string, many: string) => i18n(value === 1 ? one : many).replace("{count}", String(value));
  const parts = [
    left > 0 && count(left, "deckSumTask", "deckSumTasks"),
    ahead > 0 && count(ahead, "deckSumEvent", "deckSumEvents"),
  ].filter(Boolean);
  const waiting = tasks.loading || eventsLoading;
  const summary = waiting ? i18n("loading") : parts.length ? `${parts.join(` ${i18n("deckAnd", "et")} `)}.` : i18n("deckSumNothing", "Rien de prévu, la journée est libre.");

  const draw = (id: TodayWidgetId) => {
    const toggle = { open: current === id, onToggle: () => setOpened(current === id ? null : id) };
    switch (id) {
      case "agenda":
        return <AgendaWidget key={id} events={today} loading={eventsLoading} now={now} {...toggle} />;
      case "tasks":
        return <TasksWidget key={id} api={tasks} {...toggle} />;
      case "play":
        return <PlayWidget key={id} live={live} {...toggle} />;
      case "music":
        return <MusicWidget key={id} live={live} {...toggle} />;
      case "mail":
        return <MailWidget key={id} {...toggle} />;
      case "notes":
        return <NotesWidget key={id} notes={notes} loading={notesLoading} {...toggle} />;
      case "weather":
        return <WeatherWidget key={id} live={live} {...toggle} />;
      case "focus":
        return <FocusWidget key={id} {...toggle} />;
      case "bills":
        return <BillsWidget key={id} {...toggle} />;
    }
  };

  return (
    <div className="today">
      <div className="today-hero">
        <p className="today-date">{now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1>
          {i18n(greetingKey(now.getHours()))}
          {!isGuest && displayName ? ` ${displayName}` : ""}
        </h1>
        <p className="today-summary" aria-live="polite">
          {summary}
        </p>
      </div>
      <div className="today-widgets">{chosen.map(draw)}</div>
      <button type="button" className="today-choose" onClick={() => setChoosing(true)}>
        <Icon name="sliders-horizontal" className="h-4 w-4" />
        {i18n("deckWidgets", "Widgets de l'accueil")}
      </button>
      <WidgetChooser open={choosing} onClose={() => setChoosing(false)} chosen={chosen} onChange={setStored} />
    </div>
  );
}
