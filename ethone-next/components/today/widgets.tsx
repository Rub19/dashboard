"use client";

import { useState, type FormEvent } from "react";
import ClientImage from "@/components/ClientImage";
import { formatCurrency } from "@/components/CalendarBillingPanel";
import WidgetFrame from "@/components/today/WidgetFrame";
import { useFocus } from "@/components/FocusProvider";
import { useToast } from "@/components/ToastProvider";
import { getNextDueDate, listBills } from "@/lib/bills-manager";
import { useCloudTasks } from "@/lib/hooks/useCloudTasks";
import { useI18n } from "@/lib/hooks/useI18n";
import type { Item } from "@/lib/hooks/useItems";
import type { useLiveData } from "@/lib/hooks/useLiveData";
import { useMail } from "@/lib/hooks/useMail";
import { Icon } from "@/lib/icons";
import { useSettings } from "@/components/SettingsProvider";
import { OAUTH_APP_CLIENT_IDS } from "@/lib/oauth";
import { sendSpotifyCommand } from "@/lib/spotify-client";
import { matchOutcome } from "@/lib/today";

type Live = ReturnType<typeof useLiveData>;
export type TasksApi = ReturnType<typeof useCloudTasks>;
type Toggle = { open: boolean; onToggle: () => void };
type Row = Record<string, unknown>;

const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : "");
const clock = (value?: string) => (value ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");

function Empty({ children }: { children: string }) {
  return <p className="today-empty">{children}</p>;
}

export function AgendaWidget({ events, loading, now, ...toggle }: Toggle & { events: Item[]; loading: boolean; now: Date }) {
  const i18n = useI18n();
  const next = events.find((event) => new Date(event.endAt || event.startAt || 0) >= now);
  const hint = loading ? i18n("loading") : next ? next.title : events.length ? i18n("deckAgendaDone", "La journée est finie") : i18n("deckAgendaEmpty", "Rien de prévu aujourd'hui");
  return (
    <WidgetFrame title={i18n("calendar")} icon="calendar" href="/calendar/" value={next ? clock(next.startAt) : "—"} hint={hint} {...toggle}>
      {events.length ? (
        <ul className="today-list">
          {events.slice(0, 5).map((event) => (
            <li key={event.id}>
              <span className="today-list__key">{clock(event.startAt)}</span>
              <span className="today-list__main">{event.title}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{i18n("deckAgendaInvite", "Ajoute un rendez-vous dans le calendrier, il s'affichera ici.")}</Empty>
      )}
    </WidgetFrame>
  );
}

export function TasksWidget({ api, ...toggle }: Toggle & { api: TasksApi }) {
  const i18n = useI18n();
  const toast = useToast();
  const [draft, setDraft] = useState("");
  const left = api.items.filter((item) => !item.done);
  const add = async (event: FormEvent) => {
    event.preventDefault();
    const title = draft.trim();
    if (!title) return;
    setDraft("");
    try {
      await api.create({ title, body: "", done: false });
    } catch (error) {
      setDraft(title);
      toast.error(String(error));
    }
  };
  const finish = (id: string) => Promise.resolve(api.update(id, { done: true })).catch((error) => toast.error(String(error)));
  return (
    <WidgetFrame
      title={i18n("tasks")}
      icon="tasks"
      href="/tasks/"
      value={api.loading ? "—" : left.length}
      hint={left.length ? i18n("deckTasksLeft", "à faire") : i18n("deckTasksEmpty", "Tout est fait")}
      {...toggle}
    >
      <ul className="today-list">
        {left.slice(0, 4).map((task) => (
          <li key={task.id}>
            <button type="button" className="today-check" onClick={() => finish(task.id)} aria-label={`${i18n("deckFinish", "Terminer")} : ${task.title}`} />
            <span className="today-list__main">{task.title}</span>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="today-add">
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={i18n("deckNewTask", "Nouvelle tâche")} aria-label={i18n("deckNewTask", "Nouvelle tâche")} />
        <button type="submit" disabled={!draft.trim()} aria-label={i18n("add", "Ajouter")}>
          <Icon name="plus" className="h-5 w-5" />
        </button>
      </form>
    </WidgetFrame>
  );
}

export function PlayWidget({ live, ...toggle }: Toggle & { live: Live }) {
  const i18n = useI18n();
  const matches = [...((live.valorant as Row[] | null) ?? []), ...((live.lol as Row[] | null) ?? [])]
    .sort((a, b) => new Date(text(b.started) || 0).getTime() - new Date(text(a.started) || 0).getTime())
    .slice(0, 4);
  const games = ((live.steamRecentGames as Row[] | null) ?? []).filter((game) => text(game.name)).slice(0, 4);
  const outcome = (match: Row) => {
    const result = matchOutcome(match.result);
    return result === "win" ? i18n("deckWin", "Victoire") : result === "loss" ? i18n("deckLoss", "Défaite") : text(match.result) || "—";
  };
  const score = (match: Row) => [match.kills, match.deaths, match.assists].map((value) => text(value) || "0").join(" / ");
  const last = matches[0];
  return (
    <WidgetFrame
      title={i18n("games")}
      icon="gamepad-2"
      href={last ? "/matches/" : "/games/"}
      value={last ? outcome(last) : games[0] ? text(games[0].name) : "—"}
      hint={last ? score(last) : games[0] ? i18n("deckLastPlayed", "Dernier jeu lancé") : i18n("deckPlayEmpty", "Aucune partie récente")}
      {...toggle}
    >
      {matches.length ? (
        <ul className="today-list">
          {matches.map((match, index) => (
            <li key={text(match.id) || index}>
              <span className="today-dot" data-outcome={matchOutcome(match.result)} />
              <span className="today-list__main">{text(match.map) || text(match.champion) || text(match.agent) || text(match.mode) || "—"}</span>
              <span className="today-list__key">{score(match)}</span>
            </li>
          ))}
        </ul>
      ) : games.length ? (
        <ul className="today-list">
          {games.map((game, index) => (
            <li key={index}>
              <span className="today-list__main">{text(game.name)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{i18n("deckPlayInvite", "Relie ton compte Riot ou Steam dans les connexions pour voir tes parties.")}</Empty>
      )}
    </WidgetFrame>
  );
}

export function MusicWidget({ live, ...toggle }: Toggle & { live: Live }) {
  const i18n = useI18n();
  const toast = useToast();
  const { settings } = useSettings();
  const [playing, setPlaying] = useState<boolean | null>(null);
  const track = live.nowPlaying;
  const cover = track?.cover || track?.artworkUrl;
  const isPlaying = playing ?? Boolean(track?.isPlaying);
  const send = async (action: "play" | "pause" | "next" | "previous") => {
    const clientId = settings.liveSpotifyClientId || OAUTH_APP_CLIENT_IDS.spotify;
    try {
      await sendSpotifyCommand(action, { clientId });
      if (action === "play" || action === "pause") setPlaying(action === "play");
    } catch {
      toast.error(i18n("playbackControlFailed"));
    }
  };
  return (
    <WidgetFrame
      title={i18n("deckMusic", "Musique")}
      icon="music"
      href="/soundscape/"
      value={track?.title || "—"}
      hint={track?.title ? track.artist : i18n("deckMusicEmpty", "Rien en lecture")}
      cover={track?.title ? cover : undefined}
      {...toggle}
    >
      {track?.title ? (
        <div className="today-player">
          {cover && <ClientImage src={cover} alt="" width={120} height={120} className="today-player__cover" />}
          <div className="today-player__keys">
            <button type="button" onClick={() => send("previous")} aria-label={i18n("previous")}>
              <Icon name="skipBack" className="h-5 w-5" />
            </button>
            <button type="button" data-main onClick={() => send(isPlaying ? "pause" : "play")} aria-label={isPlaying ? i18n("pause") : i18n("play")}>
              <Icon name={isPlaying ? "pause" : "play"} className="h-6 w-6" />
            </button>
            <button type="button" onClick={() => send("next")} aria-label={i18n("next")}>
              <Icon name="skipForward" className="h-5 w-5" />
            </button>
          </div>
        </div>
      ) : (
        <Empty>{i18n("deckMusicInvite", "Lance un titre sur Spotify, ou ouvre les ambiances sonores.")}</Empty>
      )}
    </WidgetFrame>
  );
}

export function MailWidget(toggle: Toggle) {
  const i18n = useI18n();
  const { messages, unread, loading } = useMail();
  return (
    <WidgetFrame title={i18n("mail")} icon="mail" href="/mail/" value={loading ? "—" : unread} hint={i18n("deckUnread", "non lus")} {...toggle}>
      {messages.length ? (
        <ul className="today-list">
          {messages.slice(0, 5).map((message) => (
            <li key={message.id}>
              <span className="today-list__main">{message.subject || message.from_name || message.from_address}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{i18n("deckMailEmpty", "Aucun message dans la boîte.")}</Empty>
      )}
    </WidgetFrame>
  );
}

export function NotesWidget({ notes, loading, ...toggle }: Toggle & { notes: Item[]; loading: boolean }) {
  const i18n = useI18n();
  const recent = [...notes].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).slice(0, 5);
  return (
    <WidgetFrame title={i18n("notes")} icon="notes" href="/notes/" value={loading ? "—" : notes.length} hint={recent[0]?.title || i18n("deckNotesEmpty", "Aucune note")} {...toggle}>
      {recent.length ? (
        <ul className="today-list">
          {recent.map((note) => (
            <li key={note.id}>
              <span className="today-list__main">{note.title || "—"}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{i18n("deckNotesInvite", "Ta première note apparaîtra ici.")}</Empty>
      )}
    </WidgetFrame>
  );
}

export function WeatherWidget({ live, ...toggle }: Toggle & { live: Live }) {
  const i18n = useI18n();
  const weather = live.weather as Row | null;
  const degrees = weather?.temperature ?? weather?.temperatureC;
  const days = ((weather?.forecast as Row[] | undefined) ?? []).filter((day) => day?.date).slice(0, 5);
  return (
    <WidgetFrame
      title={i18n("weather")}
      icon="cloudSun"
      href="/weather/"
      value={typeof degrees === "number" ? `${Math.round(degrees)}°` : "—"}
      hint={text(weather?.description) || text(weather?.condition) || i18n("deckWeatherEmpty", "Choisis ta ville")}
      {...toggle}
    >
      {days.length ? (
        <ul className="today-list">
          {days.map((day) => (
            <li key={text(day.date)}>
              <span className="today-list__main">{new Date(text(day.date)).toLocaleDateString([], { weekday: "long" })}</span>
              <span className="today-list__key">
                {text(day.min) || "—"}° / {text(day.max) || "—"}°
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{i18n("deckWeatherInvite", "Ajoute ta ville dans la page météo pour voir les prochains jours.")}</Empty>
      )}
    </WidgetFrame>
  );
}

const PRESETS = [
  { id: "pomodoro", minutes: 25 },
  { id: "deep-work", minutes: 50 },
];

export function FocusWidget(toggle: Toggle) {
  const i18n = useI18n();
  const focus = useFocus();
  const running = focus.state.phase !== "idle";
  return (
    <WidgetFrame title={i18n("focus")} icon="focus" href="/focus/" value={running ? focus.format() : "—"} hint={running ? undefined : i18n("deckFocusIdle", "Aucune session en cours")} {...toggle}>
      <div className="today-actions">
        {running ? (
          <>
            <button type="button" onClick={focus.state.paused ? focus.resume : focus.pause}>
              {focus.state.paused ? i18n("resume") : i18n("pause")}
            </button>
            <button type="button" onClick={focus.stop}>
              {i18n("stop")}
            </button>
          </>
        ) : (
          PRESETS.map((preset) => (
            <button key={preset.id} type="button" onClick={() => focus.start(preset.id)}>
              {preset.minutes} min
            </button>
          ))
        )}
      </div>
    </WidgetFrame>
  );
}

export function BillsWidget(toggle: Toggle) {
  const i18n = useI18n();
  const bills = listBills()
    .flatMap((bill) => {
      const next = bill.paid && bill.recurrence === "none" ? null : getNextDueDate(bill);
      return next ? [{ bill, due: new Date(`${next.slice(0, 10)}T12:00`) }] : [];
    })
    .sort((a, b) => a.due.getTime() - b.due.getTime())
    .slice(0, 5);
  const { settings } = useSettings();
  const money = (amount: number, currency: string) => formatCurrency(amount, currency || "€", settings.language);
  const next = bills[0];
  return (
    <WidgetFrame title={i18n("bills")} icon="bills" href="/calendar/" value={next ? money(next.bill.amount, next.bill.currency) : "—"} hint={next ? next.bill.label : i18n("deckBillsEmpty", "Aucune facture")} {...toggle}>
      {bills.length ? (
        <ul className="today-list">
          {bills.map(({ bill, due }) => (
            <li key={bill.id}>
              <span className="today-list__main">{bill.label}</span>
              <span className="today-list__key">{due.toLocaleDateString([], { day: "numeric", month: "short" })}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{i18n("deckBillsInvite", "Ajoute une facture dans le calendrier pour voir la prochaine échéance.")}</Empty>
      )}
    </WidgetFrame>
  );
}
