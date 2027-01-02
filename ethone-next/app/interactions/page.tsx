"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Flame,
  Clock,
  Zap,
  BarChart3,
  Command,
  Sparkles,
  FileUp,
  Layers,
  ChevronRight,
  FileText,
  CheckSquare,
  CheckCircle2,
  Trash2,
  Calendar,
  RefreshCw,
  SlidersHorizontal,
  LayoutGrid,
  Heart,
  MessageCircle,
  Share2,
} from "@/components/icons/ph";
import { useI18n } from "@/lib/hooks/useI18n";
import { useSettings } from "@/components/SettingsProvider";
import { useUserData, type UserDataRecord } from "@/lib/hooks/useUserData";
import { useActivityJournal } from "@/lib/hooks/useActivityJournal";
import type { ActivityEntry } from "@/lib/activity-journal";
import { InteractionsHeatmap } from "@/lib/interactions-heatmap";
import Tooltip from "@/components/Tooltip";
import { fetchWorker } from "@/lib/api";

const INTERACTION_KINDS = [
  "like",
  "comment",
  "share",
  "noteCreate",
  "noteSave",
  "taskCreate",
  "taskComplete",
  "taskDelete",
  "eventCreate",
  "fileCreate",
  "spaceSwitch",
  "sync",
  "uiCustomize",
];

const WEEKDAY_KEYS = [
  "dayShortMon",
  "dayShortTue",
  "dayShortWed",
  "dayShortThu",
  "dayShortFri",
  "dayShortSat",
  "dayShortSun",
];

// Le journal d'activité du site (notes, tâches, fichiers, espaces, thème…) est la vraie source des
// interactions : plus rien n'écrit d'enregistrements « interaction » côté Worker, la heatmap restait
// donc vide. On traduit chaque entrée du journal vers les actions connues de cette page.
const JOURNAL_ACTION: Record<string, string> = {
  "v8.notes.new": "note_create",
  "v8.notes.save": "note_save",
  "v8.tasks.create": "task_create",
  "v8.tasks.complete": "task_complete",
  "v8.calendar.create": "event_create",
  "v8.files.create": "file_create",
  "v8.space.personal": "space_switch",
  "v8.space.focus": "space_switch",
  "v8.space.studio": "space_switch",
  "v8.sync.refresh": "sync",
  "v8.theme.toggle": "ui_customize",
  "v8.appearance.cycle": "ui_customize",
  "derived:note": "note_create",
  "derived:task": "task_create",
  "derived:event": "event_create",
  "derived:file": "file_create",
};

function journalToRecord(e: ActivityEntry): UserDataRecord {
  const eventType = e.eventType || "";
  const action = JOURNAL_ACTION[eventType] || (eventType.startsWith("route:") ? "space_switch" : "sync");
  return {
    id: `journal-${e.id}`,
    kind: "interaction",
    slug: eventType || e.id,
    label: e.title,
    data: { action },
    count: 1,
    created_at: e.timestamp,
    updated_at: e.timestamp,
  };
}

type CloudActivity = { id: string; fileId?: string; eventType: string; details?: Record<string, unknown>; createdAt: string };

/** Événement du journal enregistré dans Supabase (site et app iOS) → enregistrement d'interaction. */
function cloudToRecord(e: CloudActivity): UserDataRecord {
  const original = typeof e.details?.originalEventType === "string" ? e.details.originalEventType : e.eventType;
  const action = JOURNAL_ACTION[original] || (original.startsWith("route:") ? "space_switch" : "sync");
  return {
    id: `cloud-${e.id}`,
    kind: "interaction",
    slug: original,
    label: typeof e.details?.title === "string" ? e.details.title : original,
    data: { action },
    count: 1,
    created_at: e.createdAt,
    updated_at: e.createdAt,
  };
}

const sameEvent = (r: UserDataRecord) => new Date(r.created_at).getTime();

function getKind(record: UserDataRecord): string {
  const data = record.data || {};
  if (typeof data.action === "string") {
    const map: Record<string, string> = {
      note_create: "noteCreate",
      note_save: "noteSave",
      task_create: "taskCreate",
      task_complete: "taskComplete",
      task_delete: "taskDelete",
      event_create: "eventCreate",
      file_create: "fileCreate",
      space_switch: "spaceSwitch",
      sync: "sync",
      ui_customize: "uiCustomize",
    };
    if (map[data.action]) return map[data.action];
  }
  if (typeof data.kind === "string" && INTERACTION_KINDS.includes(data.kind)) return data.kind;
  return "sync";
}

function startOfDay(d: Date) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function dateKey(d: Date) {
  return startOfDay(d).toLocaleDateString("sv-SE");
}

function formatMonthLabel(date: Date, locale = "fr") {
  return date.toLocaleDateString(locale, { month: "short" });
}

function formatDateLong(date: Date, locale = "fr") {
  return date.toLocaleDateString(locale, { weekday: "long", month: "short", day: "numeric" });
}

function timeAgo(iso: string, locale = "fr"): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `Il y a ${minutes}m`;
  if (hours < 24) return `Il y a ${hours}h`;
  if (days < 7) return `Il y a ${days}j`;
  return new Date(iso).toLocaleDateString(locale, { month: "short", day: "numeric" });
}

function getHeatmapColor(level: number) {
  switch (level) {
    case 1:
      return "bg-[color-mix(in_srgb,var(--accent-primary)_28%,transparent)] border border-[color-mix(in_srgb,var(--accent-primary)_35%,transparent)]";
    case 2:
      return "bg-[color-mix(in_srgb,var(--accent-primary)_50%,transparent)] border border-[color-mix(in_srgb,var(--accent-primary)_55%,transparent)]";
    case 3:
      return "bg-[color-mix(in_srgb,var(--accent-primary)_75%,transparent)] border border-[color-mix(in_srgb,var(--accent-primary)_80%,transparent)]";
    case 4:
      return "bg-[var(--accent-primary)] shadow-[0_0_8px_var(--glow-color)] border border-[var(--input-border-hover)]";
    default:
      return "bg-[var(--text-primary)]/[0.03] border border-[var(--panel-border)]";
  }
}

function buildYearData(year: number, records: UserDataRecord[]) {
  const inYear = records.filter((r) => new Date(r.created_at).getFullYear() === year);
  const byDate: Record<string, { count: number; byHour: number[] }> = {};

  inYear.forEach((r) => {
    const d = new Date(r.created_at);
    const key = dateKey(d);
    if (!byDate[key]) byDate[key] = { count: 0, byHour: Array(24).fill(0) };
    byDate[key].count += 1;
    byDate[key].byHour[d.getHours()] += 1;
  });

  // First Monday of the week containing Jan 1
  const jan1 = new Date(year, 0, 1);
  const dow = jan1.getDay(); // 0 = Sun, 1 = Mon
  const diff = (dow === 0 ? -6 : 1) - dow;
  const start = new Date(jan1);
  start.setDate(jan1.getDate() + diff);

  const end = new Date(year, 11, 31);

  const weeks: { days: { date: Date; count: number; level: number; isOutOfMonth: boolean }[] }[] = [];
  const current = new Date(start);

  while (current <= end || weeks.length < 52) {
    const days: { date: Date; count: number; level: number; isOutOfMonth: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(current);
      d.setDate(current.getDate() + i);
      const key = dateKey(d);
      const count = byDate[key]?.count || 0;
      const level = count > 0 ? InteractionsHeatmap.intensity(count, 15) : 0;
      days.push({ date: d, count, level, isOutOfMonth: d.getFullYear() !== year });
    }
    weeks.push({ days });
    current.setDate(current.getDate() + 7);
    if (weeks.length > 54) break;
  }

  const allCounts = Object.values(byDate).map((d) => d.count);
  const total = allCounts.reduce((a, b) => a + b, 0);
  const activeDays = allCounts.filter((c) => c > 0).length;
  const average = Math.round(total / 365) || 0;
  const consistency = Math.round((activeDays / 365) * 100) || 0;

  // streak (consecutive days with > 0 from latest day backwards)
  const today = new Date();
  const cursor = new Date(today.getFullYear() === year ? today : end);
  cursor.setHours(0, 0, 0, 0);
  let streak = 0;
  while (cursor >= start && cursor.getFullYear() === year) {
    const key = dateKey(cursor);
    if ((byDate[key]?.count || 0) > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  // record day
  const maxCount = allCounts.length ? Math.max(...allCounts) : 0;
  const recordEntry = Object.entries(byDate).find(([, v]) => v.count === maxCount) || ["", { count: 0, byHour: [] }];
  const recordDate = recordEntry[0] ? new Date(recordEntry[0]) : null;

  // peak 2h window
  const hourly = Array(24).fill(0);
  Object.values(byDate).forEach((d) => d.byHour.forEach((c, h) => (hourly[h] += c)));
  let bestStart = -1;
  let bestSum = -1;
  for (let h = 0; h < 23; h++) {
    const sum = hourly[h] + hourly[h + 1];
    if (sum > bestSum) {
      bestSum = sum;
      bestStart = h;
    }
  }
  const peakHour = bestStart >= 0 ? `${bestStart}h - ${bestStart + 2}h` : "—";

  return {
    weeks,
    stats: {
      total,
      activeDays,
      average,
      consistency,
      streak,
      maxCount,
      recordDate,
      peakHour,
    },
  };
}

const CATEGORY_MAP: Record<string, string> = {
  noteCreate: "Raccourcis & Commandes",
  noteSave: "Raccourcis & Commandes",
  taskCreate: "Raccourcis & Commandes",
  taskComplete: "Raccourcis & Commandes",
  taskDelete: "Raccourcis & Commandes",
  eventCreate: "Raccourcis & Commandes",
  fileCreate: "Fichiers & Upload",
  spaceSwitch: "Interface & Navigation",
  uiCustomize: "Interface & Navigation",
  sync: "Actions IA / Hélio",
  like: "Actions IA / Hélio",
  comment: "Actions IA / Hélio",
  share: "Actions IA / Hélio",
};

const CATEGORY_META: Record<string, { color: string; icon: React.ElementType }> = {
  "Interface & Navigation": { color: "bg-[var(--accent-primary)]", icon: LayoutGrid },
  "Actions IA / Hélio": { color: "bg-[var(--info)]", icon: Sparkles },
  "Raccourcis & Commandes": { color: "bg-[var(--accent-primary)]", icon: Command },
  "Fichiers & Upload": { color: "bg-amber-400", icon: FileUp },
};

function iconForKind(kind: string): { icon: React.ElementType; color: string; label: string } {
  switch (kind) {
    case "like":
      return { icon: Heart, color: "text-rose-400", label: "J'aime" };
    case "comment":
      return { icon: MessageCircle, color: "text-[var(--info)]", label: "Commentaire" };
    case "share":
      return { icon: Share2, color: "text-[var(--accent-primary)]", label: "Partage" };
    case "noteCreate":
      return { icon: FileText, color: "text-[var(--accent-primary)]", label: "Note créée" };
    case "noteSave":
      return { icon: FileText, color: "text-[var(--accent-primary)]", label: "Note enregistrée" };
    case "taskCreate":
      return { icon: CheckSquare, color: "text-[var(--info)]", label: "Tâche créée" };
    case "taskComplete":
      return { icon: CheckCircle2, color: "text-[var(--info)]", label: "Tâche terminée" };
    case "taskDelete":
      return { icon: Trash2, color: "text-rose-400", label: "Tâche supprimée" };
    case "eventCreate":
      return { icon: Calendar, color: "text-amber-400", label: "Événement créé" };
    case "fileCreate":
      return { icon: FileUp, color: "text-[var(--accent-primary)]", label: "Fichier ajouté" };
    case "spaceSwitch":
      return { icon: LayoutGrid, color: "text-[var(--text-primary)]/85", label: "Espace changé" };
    case "sync":
      return { icon: RefreshCw, color: "text-[var(--accent-primary)]", label: "Synchronisation" };
    case "uiCustomize":
      return { icon: SlidersHorizontal, color: "text-[var(--text-primary)]/85", label: "Personnalisation UI" };
    default:
      return { icon: Activity, color: "text-[var(--text-muted)]", label: "Interaction" };
  }
}

export default function InteractionsPage() {
  const i18n = useI18n();
  const { settings } = useSettings();
  const { items: storedReactions, loading, error } = useUserData("interaction");
  const { entries: journalEntries } = useActivityJournal();
  const [cloud, setCloud] = useState<UserDataRecord[]>([]);
  useEffect(() => {
    let alive = true;
    fetchWorker("/api/cloud/activity?limit=2000")
      .then((res) => {
        const events = ((res as { data?: { events?: CloudActivity[] } })?.data?.events ?? []).filter((e) => !e.fileId);
        if (alive) setCloud(events.map(cloudToRecord));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const reactions = useMemo<UserDataRecord[]>(() => {
    const seen = new Set(storedReactions.map((r) => r.id));
    const fromJournal = journalEntries.map(journalToRecord).filter((r) => !seen.has(r.id));
    const local = [...storedReactions, ...fromJournal];
    const known = new Set(local.map(sameEvent));
    return [...local, ...cloud.filter((r) => !known.has(sameEvent(r)))];
  }, [storedReactions, journalEntries, cloud]);
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const language = settings.language || "fr";
  const years = useMemo(() => [currentYear, currentYear + 1], [currentYear]);

  const { weeks, stats } = useMemo(() => buildYearData(selectedYear, reactions), [selectedYear, reactions]);

  const categories = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    reactions.forEach((r) => {
      const kind = getKind(r);
      if (new Date(r.created_at).getFullYear() !== selectedYear) return;
      const cat = CATEGORY_MAP[kind] || "Actions IA / Hélio";
      counts[cat] = (counts[cat] || 0) + 1;
      total += 1;
    });
    const result = Object.entries(CATEGORY_META).map(([label, meta]) => {
      const count = counts[label] || 0;
      const percent = total ? Math.round((count / total) * 100) : 0;
      return { label, count, percent, ...meta };
    });
    return { rows: result, total };
  }, [reactions, selectedYear]);

  const recent = useMemo(() => {
    return [...reactions]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 8);
  }, [reactions]);

  const weekdays = WEEKDAY_KEYS.map((k) => i18n(k));

  const monthLabels = useMemo(() => {
    const labels: { index: number; label: string }[] = [];
    weeks.forEach((w, i) => {
      const firstDay = w.days[0];
      if (!firstDay || firstDay.isOutOfMonth) return;
      const d = firstDay.date;
      if (d.getDate() <= 7 || i === 0) {
        const label = formatMonthLabel(d, language);
        if (!labels.length || labels[labels.length - 1].label !== label) {
          labels.push({ index: i, label });
        }
      }
    });
    return labels;
  }, [weeks, language]);

  const topCategory = categories.rows.reduce((a, b) => (b.count > a.count ? b : a), categories.rows[0]);

  return (
    <div className="h-full min-h-0 w-full flex flex-col overflow-hidden p-4 sm:p-6">
      {/* Header */}
      <div className="shrink-0 mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            <Activity className="h-6 w-6 text-[var(--accent-primary)]" />
            <span>{i18n("interactionsTitle")}</span>
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Télémétrie complète de votre utilisation du système</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-[var(--inset-radius)] border border-[var(--panel-border)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]/85">
            <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)] shadow-[0_0_5px_var(--glow-color)]" />
            <span>Télémétrie en direct</span>
          </div>
        </div>
      </div>

      <div id="interactions-scroll" className="stagger-children min-h-0 w-full flex-1 overflow-y-auto os-scroll space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: "Volume Total",
            value: loading ? "—" : stats.total.toLocaleString(language),
            sub: "Depuis le début",
            icon: Activity,
            color: "text-[var(--accent-primary)]",
            subColor: "text-[var(--accent-primary)]",
          },
          {
            label: "Moyenne Quotidienne",
            value: loading ? "—" : `${stats.average} / j`,
            sub: `Régularité de ${stats.consistency}%`,
            icon: BarChart3,
            color: "text-[var(--info)]",
            subColor: "text-[var(--text-muted)]",
          },
          {
            label: "Heure de Pointe",
            value: loading || !stats.total ? "—" : stats.peakHour,
            sub: stats.total ? "Le moment où tu es le plus actif" : "Pas encore de données",
            icon: Clock,
            color: "text-amber-400",
            subColor: "text-amber-400",
          },
          {
            label: "Série Active",
            value: loading ? "—" : `${stats.streak} Jours`,
            sub: stats.recordDate
              ? `Record : ${stats.maxCount} le ${stats.recordDate.toLocaleDateString(language, { month: "short", day: "numeric" })}`
              : "Aucun record pour l'instant",
            icon: Flame,
            color: "text-rose-400",
            subColor: "text-rose-400",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="flex flex-col gap-1 rounded-2xl v8-panel p-4 shadow-lg transition-[border-color,box-shadow] duration-200 hover:border-[var(--accent-primary)]/20"
          >
            <div className="flex items-center justify-between text-[var(--text-muted)]">
              <span className="text-[11px] font-semibold uppercase tracking-wider">{kpi.label}</span>
              <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">{kpi.value}</div>
            <span className={`text-[10px] font-medium ${kpi.subColor}`}>{kpi.sub}</span>
          </div>
        ))}
      </div>

      {/* Heatmap */}
      <div className="flex w-full flex-col gap-4 rounded-2xl v8-panel p-5 shadow-xl">
        <div className="flex flex-col justify-between gap-3 border-b border-[var(--panel-border)] pb-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Flame className="h-4 w-4 text-[var(--accent-primary)]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Heatmap des interactions ({selectedYear})</h3>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <span>Moins</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <div key={level} className={`h-2.5 w-2.5 rounded-sm ${getHeatmapColor(level)}`} />
              ))}
              <span>Plus</span>
            </div>

            <div className="flex items-center rounded-[var(--inset-radius)] border border-[var(--panel-border)] bg-[var(--text-primary)]/[0.03] p-0.5">
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setSelectedYear(y)}
                  aria-pressed={selectedYear === y}
                  className={`relative isolate rounded-lg px-2.5 py-1 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/50 active:scale-[0.97] ${
                    selectedYear === y ? "text-[var(--accent-contrast)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {selectedYear === y && <motion.span layoutId="interactions-year" transition={{ type: "spring", stiffness: 450, damping: 43 }} className="absolute inset-0 -z-10 rounded-[inherit] bg-[var(--accent-primary)] shadow-sm" />}
                  {y}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="h-48 w-full animate-pulse rounded-xl bg-[var(--text-primary)]/[0.03]" />
        ) : (
          <div className="overflow-x-auto pb-2 scrollbar-none">
            <div
              key={selectedYear}
              className="pop-in grid w-full min-w-[760px] gap-1 sm:gap-1.5"
              style={{ gridTemplateColumns: `36px repeat(${weeks.length}, minmax(0, 1fr))` }}
            >
              {monthLabels.map((m, i) => (
                <div
                  key={`m${i}`}
                  className="h-4 whitespace-nowrap text-[10px] leading-4 text-[var(--text-muted)]/80"
                  style={{ gridRow: 1, gridColumn: m.index + 2 }}
                >
                  {m.label}
                </div>
              ))}
              {weekdays.map((d, i) => (
                <div
                  key={`d${i}`}
                  className="flex items-center justify-end whitespace-nowrap pr-1 text-[10px] leading-none text-[var(--text-muted)]/80"
                  style={{ gridRow: i + 2, gridColumn: 1 }}
                >
                  {i % 2 === 0 ? d : ""}
                </div>
              ))}
              {weeks.map((week, wi) =>
                week.days.map((day, di) => (
                  <div key={`${wi}-${di}`} className="h-3.5 w-full sm:h-5 xl:h-6" style={{ gridRow: di + 2, gridColumn: wi + 2 }}>
                    {day.isOutOfMonth ? null : (
                      <Tooltip label={`${day.count} interactions le ${formatDateLong(day.date, language)}`} position="top">
                        <button
                          type="button"
                          className={`h-full w-full rounded-sm sm:rounded-md transition-transform hover:z-10 hover:scale-110 ${getHeatmapColor(day.level)}`}
                          aria-label={`${day.count} interactions le ${formatDateLong(day.date, language)}`}
                        />
                      </Tooltip>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[var(--panel-border)] pt-3 text-[11px] text-[var(--text-muted)]/80">
          <span>{loading ? "Chargement…" : `${stats.total.toLocaleString(language)} interactions enregistrées`}</span>
          <span>Données calculées en temps réel</span>
        </div>
      </div>

      {/* Bottom Bento row */}
      <div className="grid grid-cols-12 items-stretch gap-4">
        {/* Category breakdown */}
        <div className="col-span-12 flex flex-col justify-between gap-4 rounded-2xl v8-panel p-5 shadow-xl transition-[border-color,box-shadow] duration-200 hover:border-[var(--accent-primary)]/20 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--info)]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">Répartition par source</h3>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">Année {selectedYear}</span>
          </div>

          <div className="stagger-children flex flex-col gap-3">
            {categories.rows.map((item) => (
              <div key={item.label} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]/85">
                    <item.icon className="h-3.5 w-3.5 text-[var(--text-muted)]/80" />
                    {item.label}
                    </span>
                  <span className="font-mono text-[var(--text-muted)]">
                    {item.count} ({item.percent}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-xl bg-[var(--text-primary)]/[0.04]">
                  <motion.div
                    key={`${selectedYear}-${item.label}`}
                    className={`h-full rounded-xl ${item.color}`}
                    style={{ width: `${item.percent}%`, originX: 0 }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-[var(--inset-radius)] border border-[var(--panel-border)] bg-[var(--text-primary)]/[0.02] p-3 text-[11px] text-[var(--text-muted)]">
            <span>
              Module le plus sollicité : <strong className="text-[var(--text-primary)]">{topCategory?.label || "—"}</strong>
            </span>
            <span className="font-medium text-[var(--accent-primary)]">Performances optimales</span>
          </div>
        </div>

        {/* Live feed */}
        <div className="col-span-12 flex h-full flex-col justify-between gap-3 v8-panel p-5 shadow-xl lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">Journal en direct</h3>
            </div>
            <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)] shadow-[0_0_5px_var(--glow-color)]" />
          </div>

          <div className="flex flex-col gap-2">
            {loading ? (
              <div className="h-48 w-full animate-pulse rounded-xl bg-[var(--text-primary)]/[0.03]" />
            ) : recent.length === 0 ? (
              <div className="pop-in flex flex-col items-center justify-center gap-2 rounded-[var(--inset-radius)] border border-[var(--panel-border)] bg-[var(--text-primary)]/[0.02] p-6 text-center text-[var(--text-muted)]">
                <Command className="h-5 w-5 text-[var(--text-muted)]/80" />
                <p className="text-sm font-medium text-[var(--text-primary)]/85">Aucune interaction récente</p>
                <p className="text-[11px]">Déclenchez une action pour alimenter le flux.</p>
              </div>
            ) : (
              recent.map((r, i) => {
                const kind = getKind(r);
                const { icon: IconComp, color, label } = iconForKind(kind);
                return (
                  <div
                    key={r.id || i}
                    className="flex items-center justify-between gap-2 rounded-[var(--inset-radius)] border border-[var(--panel-border)] bg-[var(--text-primary)]/[0.02] p-2.5 transition-colors hover:bg-[var(--text-primary)]/[0.04]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <IconComp className={`h-3.5 w-3.5 shrink-0 ${color}`} />
                      <span className="truncate text-xs text-[var(--text-primary)]/85">{label}</span>
                    </div>
                    <span className="shrink-0 text-[10px] font-mono text-[var(--text-muted)]/80">
                      {timeAgo(r.created_at, language)}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => document.getElementById("interactions-scroll")?.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex w-full items-center justify-center gap-1.5 rounded-[var(--inset-radius)] border border-[var(--text-primary)]/[0.08] bg-[var(--text-primary)]/[0.03] py-2 text-xs font-medium text-[var(--text-primary)]/[0.8] transition-all hover:bg-[var(--text-primary)]/[0.06] hover:text-[var(--text-primary)]"
          >
            <span>Voir tout l&apos;historique</span>
            <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-[var(--panel-radius)] border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          {error.message}
        </div>
      )}
      </div>
    </div>
  );
}
