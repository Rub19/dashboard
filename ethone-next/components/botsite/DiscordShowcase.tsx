"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bell, ChevronDown, CirclePlus, Gift, Hash, Headphones, Menu, Mic, Pin, Search, Settings, Smile, Sticker, Users, Volume2 } from "lucide-react";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import type { BotLang } from "./botLandingI18n";

type Channel = "general" | "moderation" | "music" | "welcome";

const T: Record<BotLang, Record<string, string>> = {
  fr: {
    general: "général",
    moderation: "modération",
    music: "musique",
    welcome: "bienvenue",
    voice: "Musique",
    textCat: "Salons textuels",
    voiceCat: "Salons vocaux",
    topicGeneral: "Discussion générale du serveur",
    topicModeration: "Sanctions et avertissements",
    topicMusic: "Demande tes sons avec /play",
    topicWelcome: "Les nouveaux membres arrivent ici",
    placeholder: "Envoyer un message dans #{channel}",
    search: "Rechercher",
    online: "En ligne",
    channels: "Salons",
    close: "Fermer",
    today: "Aujourd'hui à",
    joined: "{user} vient de se glisser dans le serveur.",
    used: "{user} a utilisé {cmd}",
    typing: "{user} est en train d'écrire…",
    raidAuthor: "Protection · Anti-raid",
    raidTitle: "Raid bloqué",
    raidDesc: "**12 comptes** ont rejoint en 8 secondes avec des liens frauduleux. Le serveur est verrouillé le temps que l'équipe vérifie.",
    raidAction: "Action",
    raidActionV: "Bannissement",
    raidRepaired: "Réparé",
    raidRepairedV: "37 messages supprimés",
    raidLock: "Verrouillage",
    raidLockV: "Actif",
    raidFooter: "Etho · Protection",
    unlock: "Déverrouiller",
    audit: "Voir le journal",
    warnTitle: "Avertissement · #128",
    member: "Membre",
    moderator: "Modérateur",
    reason: "Raison",
    reasonV: "Publicité en message privé",
    points: "2 points · expire dans 30 jours",
    total: "3 sanctions au total",
    history: "Historique",
    undo: "Annuler (10 s)",
    playing: "En cours de lecture",
    requested: "Demandé par",
    queue: "File d'attente",
    pause: "Pause",
    play: "Lecture",
    skip: "Suivant",
    loop: "Boucle",
    lyricsTitle: "Paroles",
    lyricsSource: "Paroles synchronisées · LRCLib",
    copy: "Copier",
    copied: "Copié !",
    welcomeLine: "Bienvenue {user} sur **ETHONE Community**, tu es notre **1 428e** membre !",
    welcomeCard: "BIENVENUE",
    welcomeSub: "Tu es notre 1 428e membre",
    rules: "Règlement",
    roles: "Choisir mes rôles",
  },
  en: {
    general: "general",
    moderation: "moderation",
    music: "music",
    welcome: "welcome",
    voice: "Music",
    textCat: "Text channels",
    voiceCat: "Voice channels",
    topicGeneral: "General chat for the server",
    topicModeration: "Sanctions and warnings",
    topicMusic: "Request songs with /play",
    topicWelcome: "New members land here",
    placeholder: "Message #{channel}",
    search: "Search",
    online: "Online",
    channels: "Channels",
    close: "Close",
    today: "Today at",
    joined: "{user} just slid into the server.",
    used: "{user} used {cmd}",
    typing: "{user} is typing…",
    raidAuthor: "Protection · Anti-raid",
    raidTitle: "Raid blocked",
    raidDesc: "**12 accounts** joined within 8 seconds with scam links. The server is locked while the team checks.",
    raidAction: "Action",
    raidActionV: "Ban",
    raidRepaired: "Repaired",
    raidRepairedV: "37 messages deleted",
    raidLock: "Lockdown",
    raidLockV: "Active",
    raidFooter: "Etho · Protection",
    unlock: "Unlock",
    audit: "View log",
    warnTitle: "Warning · #128",
    member: "Member",
    moderator: "Moderator",
    reason: "Reason",
    reasonV: "Advertising in DMs",
    points: "2 points · expires in 30 days",
    total: "3 sanctions in total",
    history: "History",
    undo: "Undo (10 s)",
    playing: "Now playing",
    requested: "Requested by",
    queue: "Queue",
    pause: "Pause",
    play: "Play",
    skip: "Skip",
    loop: "Loop",
    lyricsTitle: "Lyrics",
    lyricsSource: "Synced lyrics · LRCLib",
    copy: "Copy",
    copied: "Copied!",
    welcomeLine: "Welcome {user} to **ETHONE Community**, you are our **1,428th** member!",
    welcomeCard: "WELCOME",
    welcomeSub: "You are our 1,428th member",
    rules: "Rules",
    roles: "Pick my roles",
  },
  es: {
    general: "general",
    moderation: "moderación",
    music: "música",
    welcome: "bienvenida",
    voice: "Música",
    textCat: "Canales de texto",
    voiceCat: "Canales de voz",
    topicGeneral: "Charla general del servidor",
    topicModeration: "Sanciones y advertencias",
    topicMusic: "Pide tus canciones con /play",
    topicWelcome: "Aquí llegan los nuevos miembros",
    placeholder: "Enviar mensaje a #{channel}",
    search: "Buscar",
    online: "En línea",
    channels: "Canales",
    close: "Cerrar",
    today: "Hoy a las",
    joined: "{user} acaba de unirse al servidor.",
    used: "{user} usó {cmd}",
    typing: "{user} está escribiendo…",
    raidAuthor: "Protección · Anti-raid",
    raidTitle: "Raid bloqueado",
    raidDesc: "**12 cuentas** se unieron en 8 segundos con enlaces fraudulentos. El servidor queda bloqueado mientras el equipo revisa.",
    raidAction: "Acción",
    raidActionV: "Baneo",
    raidRepaired: "Reparado",
    raidRepairedV: "37 mensajes eliminados",
    raidLock: "Bloqueo",
    raidLockV: "Activo",
    raidFooter: "Etho · Protección",
    unlock: "Desbloquear",
    audit: "Ver el registro",
    warnTitle: "Advertencia · #128",
    member: "Miembro",
    moderator: "Moderador",
    reason: "Razón",
    reasonV: "Publicidad por mensaje privado",
    points: "2 puntos · caduca en 30 días",
    total: "3 sanciones en total",
    history: "Historial",
    undo: "Deshacer (10 s)",
    playing: "Reproduciendo",
    requested: "Pedido por",
    queue: "Cola",
    pause: "Pausa",
    play: "Reproducir",
    skip: "Siguiente",
    loop: "Repetir",
    lyricsTitle: "Letra",
    lyricsSource: "Letra sincronizada · LRCLib",
    copy: "Copiar",
    copied: "¡Copiado!",
    welcomeLine: "¡Bienvenido {user} a **ETHONE Community**, eres nuestro miembro **n.º 1428**!",
    welcomeCard: "BIENVENIDO",
    welcomeSub: "Eres nuestro miembro n.º 1428",
    rules: "Reglas",
    roles: "Elegir mis roles",
  },
  de: {
    general: "allgemein",
    moderation: "moderation",
    music: "musik",
    welcome: "willkommen",
    voice: "Musik",
    textCat: "Textkanäle",
    voiceCat: "Sprachkanäle",
    topicGeneral: "Allgemeiner Chat des Servers",
    topicModeration: "Sanktionen und Verwarnungen",
    topicMusic: "Wünsch dir Songs mit /play",
    topicWelcome: "Hier kommen neue Mitglieder an",
    placeholder: "Nachricht an #{channel}",
    search: "Suche",
    online: "Online",
    channels: "Kanäle",
    close: "Schließen",
    today: "Heute um",
    joined: "{user} ist gerade auf den Server gehüpft.",
    used: "{user} hat {cmd} verwendet",
    typing: "{user} schreibt …",
    raidAuthor: "Schutz · Anti-Raid",
    raidTitle: "Raid blockiert",
    raidDesc: "**12 Konten** sind in 8 Sekunden mit Betrugslinks beigetreten. Der Server ist gesperrt, bis das Team prüft.",
    raidAction: "Aktion",
    raidActionV: "Bann",
    raidRepaired: "Repariert",
    raidRepairedV: "37 Nachrichten gelöscht",
    raidLock: "Sperre",
    raidLockV: "Aktiv",
    raidFooter: "Etho · Schutz",
    unlock: "Entsperren",
    audit: "Protokoll ansehen",
    warnTitle: "Verwarnung · #128",
    member: "Mitglied",
    moderator: "Moderator",
    reason: "Grund",
    reasonV: "Werbung per Privatnachricht",
    points: "2 Punkte · läuft in 30 Tagen ab",
    total: "3 Sanktionen insgesamt",
    history: "Verlauf",
    undo: "Rückgängig (10 s)",
    playing: "Läuft gerade",
    requested: "Angefragt von",
    queue: "Warteschlange",
    pause: "Pause",
    play: "Abspielen",
    skip: "Weiter",
    loop: "Wiederholen",
    lyricsTitle: "Songtext",
    lyricsSource: "Synchronisierter Text · LRCLib",
    copy: "Kopieren",
    copied: "Kopiert!",
    welcomeLine: "Willkommen {user} auf **ETHONE Community**, du bist unser **1.428.** Mitglied!",
    welcomeCard: "WILLKOMMEN",
    welcomeSub: "Du bist unser 1.428. Mitglied",
    rules: "Regeln",
    roles: "Meine Rollen wählen",
  },
};

const CHANNELS: Channel[] = ["general", "moderation", "music", "welcome"];
const TOPIC: Record<Channel, string> = { general: "topicGeneral", moderation: "topicModeration", music: "topicMusic", welcome: "topicWelcome" };
const RAIDERS = ["FreeNitro_Bot", "nitro.gift22", "claim_steam"];
const DISCORD_PATH =
  "M20.317 4.37a19.8 19.8 0 0 0-4.885-1.515.07.07 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.3 18.3 0 0 0-5.487 0 12.6 12.6 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.7 19.7 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.08.08 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.292a.074.074 0 0 1 .078-.01c3.927 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .079.009c.12.1.245.198.372.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.8 19.8 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z";

const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);

function Glyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d={DISCORD_PATH} />
    </svg>
  );
}

function Mention({ children }: { children: ReactNode }) {
  return <span className="rounded-[3px] bg-[#5865F2]/30 px-0.5 font-medium text-[#C9CDFB]">{children}</span>;
}

function Md({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\{user\})/g).map((p, i) =>
        p === "{user}" ? (
          <Mention key={i}>@Alex</Mention>
        ) : p.startsWith("**") ? (
          <strong key={i} className="font-semibold text-[#F2F3F5]">
            {p.slice(2, -2)}
          </strong>
        ) : (
          p
        )
      )}
    </>
  );
}

type Who = "etho" | "alex" | "rub" | "raider";

function Avatar({ who, size = 40 }: { who: Who; size?: number }) {
  if (who === "etho") return <Image src="/branding/etho-mark.png" alt="" width={size} height={size} unoptimized className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  const look = { alex: ["#5865F2", "A"], rub: ["#F0B232", "R"], raider: ["#ED4245", ""] }[who];
  return (
    <span className="grid shrink-0 place-items-center rounded-full text-white" style={{ width: size, height: size, background: look[0], fontSize: size * 0.42, fontWeight: 600 }}>
      {look[1] || <Glyph className="h-[55%] w-[55%]" />}
    </span>
  );
}

const NAME_COLOR: Record<Who, string> = { etho: "#92C8D2", alex: "#F2F3F5", rub: "#F0B232", raider: "#F2F3F5" };
const AUTHOR: Record<Who, string> = { etho: "Etho", alex: "Alex", rub: "Rub", raider: "FreeNitro_Bot" };

function Message({ who, time, t, used, highlight, children }: { who: Who; time: string; t: Record<string, string>; used?: { user: Who; cmd: string }; highlight?: boolean; children: ReactNode }) {
  return (
    <div className={`relative py-0.5 pl-[60px] pr-3 sm:pl-[72px] sm:pr-4 ${highlight ? "bg-[#F0B232]/[0.08] before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-[#F0B232]" : ""}`}>
      {used && (
        <div className="relative mb-1 flex min-w-0 items-center gap-1 text-[13px] leading-[18px] text-[#949BA4]">
          <span className="absolute -left-[28px] top-[9px] h-2.5 w-[23px] sm:-left-[38px] sm:w-[33px] rounded-tl-md border-l-2 border-t-2 border-[#4E5058]" />
          <Avatar who={used.user} size={16} />
          <span className="truncate">
            {fill(t.used, { user: "\u0000", cmd: "\u0001" })
              .split(/(\u0000|\u0001)/)
              .map((p, i) =>
                p === "\u0000" ? (
                  <span key={i} className="font-medium text-[#F2F3F5]">
                    {AUTHOR[used.user]}
                  </span>
                ) : p === "\u0001" ? (
                  <span key={i} className="font-medium text-[#00A8FC]">
                    {used.cmd}
                  </span>
                ) : (
                  <span key={i}>{p}</span>
                )
              )}
          </span>
        </div>
      )}
      <span className="absolute left-3 mt-0.5 sm:left-4">
        <Avatar who={who} />
      </span>
      <div className="flex flex-wrap items-baseline gap-x-1.5 leading-[22px]">
        <span className="text-[16px] font-medium" style={{ color: NAME_COLOR[who] }}>
          {AUTHOR[who]}
        </span>
        {who === "etho" && (
          <span className="relative top-[-1px] flex h-[15px] items-center gap-0.5 self-center rounded-[3px] bg-[#5865F2] px-1 text-[10px] font-semibold leading-none text-white">
            <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="currentColor" aria-hidden="true">
              <path d="M6.2 11.6 2.6 8l1.1-1.1 2.5 2.5 6.1-6.1L13.4 4.4z" />
            </svg>
            APP
          </span>
        )}
        <span className="text-xs text-[#949BA4]">
          {t.today} {time}
        </span>
      </div>
      <div className="text-[15px] leading-[22px] text-[#DBDEE1]">{children}</div>
    </div>
  );
}

function Joined({ user, time, t }: { user: string; time: string; t: Record<string, string> }) {
  const [before, after] = t.joined.split("{user}");
  return (
    <div className="relative flex items-center py-0.5 pl-[60px] pr-3 text-[15px] sm:pl-[72px] sm:pr-4 leading-[22px] text-[#949BA4]">
      <ArrowRight className="absolute left-6 h-4 w-4 text-[#23A55A] sm:left-7" strokeWidth={2.5} />
      <span>
        {before}
        <span className="font-medium text-[#F2F3F5]">{user}</span>
        {after}
        <span className="ml-1.5 text-xs">
          {t.today} {time}
        </span>
      </span>
    </div>
  );
}

function Embed({ color, author, title, titleColor, thumb, footer, children }: { color: string; author?: ReactNode; title?: ReactNode; titleColor?: string; thumb?: ReactNode; footer?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mt-1 max-w-[440px] overflow-hidden rounded-[4px] border-l-4 bg-[#2B2D31]" style={{ borderColor: color }}>
      <div className="flex gap-4 px-3 pb-3 pt-2 sm:pl-3 sm:pr-4">
        <div className="min-w-0 flex-1">
          {author && <div className="mt-2 flex items-center gap-2 text-[13.5px] font-semibold text-[#F2F3F5]">{author}</div>}
          {title && (
            <p className="mt-2 text-[15.5px] font-semibold leading-[22px]" style={{ color: titleColor ?? "#F2F3F5" }}>
              {title}
            </p>
          )}
          {children}
          {footer && <div className="mt-2 flex items-center gap-2 text-[12px] text-[#B5BAC1]">{footer}</div>}
        </div>
        {thumb && <div className="mt-2 shrink-0">{thumb}</div>}
      </div>
    </div>
  );
}

function Fields({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(96px,1fr))] gap-x-3 gap-y-2">
      {items.map(([name, value]) => (
        <div key={name} className="min-w-0 text-[13.5px] leading-[18px]">
          <p className="font-semibold text-[#F2F3F5]">{name}</p>
          <p className="mt-0.5 text-[#DBDEE1]">{value}</p>
        </div>
      ))}
    </div>
  );
}

function Btn({ children, tone = "secondary", onClick }: { children: ReactNode; tone?: "primary" | "secondary" | "success" | "danger"; onClick?: () => void }) {
  const bg = { primary: "bg-[#5865F2] hover:bg-[#4752C4]", secondary: "bg-[#4E5058] hover:bg-[#6D6F78]", success: "bg-[#248046] hover:bg-[#1A6334]", danger: "bg-[#DA373C] hover:bg-[#A12828]" }[tone];
  return (
    <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={onClick} className={`flex h-8 min-w-[60px] items-center justify-center gap-1.5 rounded-[8px] px-3.5 text-[14px] font-medium text-white transition-colors ${bg}`}>
      {children}
    </motion.button>
  );
}

const Buttons = ({ children }: { children: ReactNode }) => <div className="mt-2 flex flex-wrap gap-2">{children}</div>;

function ChannelList({ t, active, unread, playing, onPick }: { t: Record<string, string>; active: Channel; unread: Set<Channel>; playing: boolean; onPick: (c: Channel) => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-3 pt-4 [scrollbar-width:none]">
      <p className="mb-1 flex items-center gap-0.5 px-0.5 text-[12px] font-semibold uppercase tracking-[0.02em] text-[#949BA4]">
        <ChevronDown className="h-3 w-3" strokeWidth={2.5} />
        {t.textCat}
      </p>
      {CHANNELS.map((c) => {
        const on = c === active;
        const fresh = !on && unread.has(c);
        return (
          <button key={c} type="button" onClick={() => onPick(c)} aria-current={on ? "page" : undefined} className={`relative mb-0.5 flex h-8 items-center gap-1.5 rounded-[4px] px-2 text-left text-[15px] transition-colors ${on ? "bg-[#404249] text-white" : fresh ? "font-semibold text-[#F2F3F5] hover:bg-[#35373C]" : "font-medium text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]"}`}>
            {fresh && <span className="absolute -left-2 h-2 w-1 rounded-r-full bg-white" />}
            <Hash className="h-5 w-5 shrink-0 text-[#80848E]" strokeWidth={2} />
            <span className="truncate">{t[c]}</span>
          </button>
        );
      })}
      <p className="mb-1 mt-4 flex items-center gap-0.5 px-0.5 text-[12px] font-semibold uppercase tracking-[0.02em] text-[#949BA4]">
        <ChevronDown className="h-3 w-3" strokeWidth={2.5} />
        {t.voiceCat}
      </p>
      <button type="button" onClick={() => onPick("music")} className="flex h-8 items-center gap-1.5 rounded-[4px] px-2 text-left text-[15px] font-medium text-[#949BA4] transition-colors hover:bg-[#35373C] hover:text-[#DBDEE1]">
        <Volume2 className="h-5 w-5 shrink-0 text-[#80848E]" />
        {t.voice}
      </button>
      {(["etho", "alex"] as const).map((who) => (
        <div key={who} className="ml-8 flex h-7 items-center gap-2 text-[14px] text-[#949BA4]">
          <span className={`rounded-full ${who === "etho" && playing ? "ring-2 ring-[#23A55A]" : ""}`}>
            <Avatar who={who} size={22} />
          </span>
          {AUTHOR[who]}
        </div>
      ))}
    </div>
  );
}

export default function DiscordShowcase({ lang }: { lang: BotLang }) {
  const t = T[lang];
  const { reduced } = useMotionPref();
  const [channel, setChannel] = useState<Channel>("general");
  const [unread, setUnread] = useState<Set<Channel>>(() => new Set(CHANNELS.filter((c) => c !== "general")));
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const pick = (c: Channel) => {
    setDrawer(false);
    setUnread((u) => {
      const next = new Set(u);
      next.delete(c);
      return next;
    });
    if (c === channel && c !== "general") return;
    setChannel(c);
    if (c === "general") setRun((r) => r + 1);
  };

  useEffect(() => {
    if (channel !== "general") return;
    if (reduced) {
      setStage(3);
      return;
    }
    setStage(0);
    const timers = [900, 2000, 3100].map((ms, i) => window.setTimeout(() => setStage(i + 1), ms));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [channel, run, reduced]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduced ? "auto" : "smooth" });
  }, [channel, stage, reduced]);

  const enter = reduced ? false : { opacity: 0, y: 8 };
  const shown = { opacity: 1, y: 0, transition: { duration: 0.28 } };
  const typingWho = channel === "general" && stage === 2 ? "Etho" : null;

  return (
    <div className="relative mx-auto w-full overflow-hidden rounded-xl border border-black/50 bg-[#313338] text-left shadow-[0_40px_100px_-30px_rgba(0,0,0,0.95)]" style={{ fontFamily: "'gg sans', 'Noto Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif" }}>
      <div className="flex h-[560px] sm:h-[600px]">
        <nav className="hidden w-[72px] shrink-0 flex-col items-center gap-2 bg-[#1E1F22] py-3 lg:flex" aria-hidden="true">
          <span className="grid h-12 w-12 place-items-center rounded-[16px] bg-[#5865F2] text-white">
            <Glyph className="h-7 w-7" />
          </span>
          <span className="h-0.5 w-8 rounded-full bg-[#35363C]" />
          <span className="relative">
            <span className="absolute -left-3 top-1/2 h-10 w-1 -translate-y-1/2 rounded-r-full bg-white" />
            <Image src="/branding/etho-mark.png" alt="" width={48} height={48} unoptimized className="h-12 w-12 rounded-[16px] object-cover" />
          </span>
          {[
            ["#23A55A", "GG"],
            ["#EB459E", "LP"],
            ["#F0B232", "VC"],
          ].map(([bg, label]) => (
            <span key={label} className="grid h-12 w-12 place-items-center rounded-full bg-[#313338] text-[15px] font-medium text-[#DBDEE1]">
              <span className="grid h-12 w-12 place-items-center rounded-full" style={{ background: `${bg}33` }}>
                {label}
              </span>
            </span>
          ))}
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#313338] text-2xl font-light text-[#23A55A]">+</span>
        </nav>

        <aside className="hidden w-[232px] shrink-0 flex-col bg-[#2B2D31] md:flex">
          <div className="flex h-12 items-center justify-between px-4 text-[15px] font-semibold text-[#F2F3F5] shadow-[0_1px_0_rgba(0,0,0,0.25)]">
            ETHONE Community
            <ChevronDown className="h-4 w-4" />
          </div>
          <ChannelList t={t} active={channel} unread={unread} playing={playing} onPick={pick} />
          <div className="flex h-[52px] items-center gap-2 bg-[#232428] px-2">
            <span className="relative">
              <Avatar who="alex" size={32} />
              <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-[3px] border-[#232428] bg-[#23A55A]" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14px] font-semibold text-[#F2F3F5]">Alex</span>
              <span className="block truncate text-[12px] text-[#B5BAC1]">{t.online}</span>
            </span>
            <Mic className="h-[18px] w-[18px] text-[#B5BAC1]" />
            <Headphones className="h-[18px] w-[18px] text-[#B5BAC1]" />
            <Settings className="h-[18px] w-[18px] text-[#B5BAC1]" />
          </div>
        </aside>

        <section className="relative flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center gap-2 px-3 shadow-[0_1px_0_rgba(0,0,0,0.25)] sm:px-4">
            <button type="button" onClick={() => setDrawer(true)} className="-ml-1 flex min-w-0 items-center gap-1.5 rounded-md px-1 py-1 text-[#F2F3F5] md:pointer-events-none md:ml-0 md:px-0" aria-label={t.channels}>
              <Menu className="h-5 w-5 shrink-0 text-[#B5BAC1] md:hidden" />
              <Hash className="h-6 w-6 shrink-0 text-[#80848E]" strokeWidth={2} />
              <span className="truncate text-[16px] font-semibold">{t[channel]}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#B5BAC1] md:hidden" />
            </button>
            <span className="mx-2 hidden h-6 w-px shrink-0 bg-[#3F4147] sm:block" />
            <span className="hidden min-w-0 flex-1 truncate text-[14px] text-[#B5BAC1] sm:block">{t[TOPIC[channel]]}</span>
            <span className="ml-auto hidden shrink-0 items-center gap-4 text-[#B5BAC1] xl:flex">
              <Bell className="h-5 w-5" />
              <Pin className="h-5 w-5" />
              <Users className="h-5 w-5" />
              <span className="flex h-6 w-36 items-center justify-between rounded-[4px] bg-[#1E1F22] px-1.5 text-[13px] text-[#949BA4]">
                {t.search}
                <Search className="h-3.5 w-3.5" />
              </span>
            </span>
          </header>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:#1A1B1E_transparent] [scrollbar-width:thin]">
            <div className="flex min-h-full flex-col justify-end gap-4 pb-3 pt-6">
              <AnimatePresence mode="wait" initial={false}>
                {channel === "general" && (
                  <motion.div key={`general-${run}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.15 }} className="flex flex-col gap-1">
                    {RAIDERS.map((name, i) => (
                      <motion.div key={name} initial={enter} animate={shown} transition={{ delay: reduced ? 0 : i * 0.22 }}>
                        <Joined user={name} time="21:04" t={t} />
                      </motion.div>
                    ))}
                    <AnimatePresence initial={false}>
                      {stage >= 1 && stage < 3 && (
                        <motion.div key="spam" initial={enter} animate={shown} exit={{ opacity: 0, height: 0, transition: { duration: 0.35 } }} className="mt-3 overflow-hidden">
                          <Message who="raider" time="21:04" t={t} highlight>
                            <Mention>@everyone</Mention> FREE NITRO 🎁 <span className="text-[#00A8FC] underline-offset-2 hover:underline">discord-gift.ru/claim</span>
                          </Message>
                        </motion.div>
                      )}
                      {stage >= 3 && (
                        <motion.div key="alert" initial={enter} animate={shown} className="mt-3">
                          <Message who="etho" time="21:04" t={t}>
                            <Embed
                              color="#ED4245"
                              author={
                                <>
                                  <Avatar who="etho" size={22} />
                                  {t.raidAuthor}
                                </>
                              }
                              title={t.raidTitle}
                              footer={
                                <>
                                  <Avatar who="etho" size={18} />
                                  {t.raidFooter} • {t.today} 21:04
                                </>
                              }
                            >
                              <p className="mt-1.5 text-[14px] leading-[19px] text-[#DBDEE1]">
                                <Md text={t.raidDesc} />
                              </p>
                              <Fields
                                items={[
                                  [t.raidAction, t.raidActionV],
                                  [t.raidRepaired, t.raidRepairedV],
                                  [t.raidLock, t.raidLockV],
                                ]}
                              />
                            </Embed>
                            <Buttons>
                              <Btn tone="success">🔓 {t.unlock}</Btn>
                              <Btn>📋 {t.audit}</Btn>
                            </Buttons>
                          </Message>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}

                {channel === "moderation" && (
                  <motion.div key="moderation" initial={enter} animate={shown} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                    <Message who="etho" time="18:32" t={t} used={{ user: "rub", cmd: "/warn" }}>
                      <Embed
                        color="#F0B232"
                        title={`⚠️ ${t.warnTitle}`}
                        thumb={<Avatar who="raider" size={72} />}
                        footer={
                          <>
                            {t.total} • {t.points}
                          </>
                        }
                      >
                        <Fields
                          items={[
                            [t.member, <Mention key="m">@Max</Mention>],
                            [t.moderator, <Mention key="r">@Rub</Mention>],
                          ]}
                        />
                        <Fields items={[[t.reason, t.reasonV]]} />
                      </Embed>
                      <Buttons>
                        <Btn>📋 {t.history}</Btn>
                        <Btn tone="danger">{t.undo}</Btn>
                      </Buttons>
                    </Message>
                  </motion.div>
                )}

                {channel === "music" && (
                  <motion.div key="music" initial={enter} animate={shown} exit={{ opacity: 0, transition: { duration: 0.1 } }} className="flex flex-col gap-4">
                    <Message who="etho" time="22:15" t={t} used={{ user: "alex", cmd: "/play" }}>
                      <Embed
                        color="#92C8D2"
                        author={<>🎵 {t.playing}</>}
                        title="Starboy"
                        titleColor="#00A8FC"
                        thumb={
                          <div className="relative h-20 w-20 overflow-hidden rounded-[4px] bg-gradient-to-br from-[#8E2DE2] via-[#ED4245] to-[#F0B232]">
                            <motion.div className="absolute inset-3 rounded-full border-4 border-black/40" animate={{ rotate: playing && !reduced ? 360 : 0 }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }} />
                          </div>
                        }
                      >
                        <p className="text-[14px] text-[#DBDEE1]">The Weeknd, Daft Punk</p>
                        <div className="mt-2 flex items-center gap-2 text-xs tabular-nums text-[#B5BAC1]">
                          1:42
                          <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                            <motion.span className="block h-full rounded-full bg-[#92C8D2]" animate={{ width: playing && !reduced ? ["44%", "52%"] : "44%" }} transition={{ duration: 8, repeat: Infinity, ease: "linear" }} />
                          </span>
                          3:50
                        </div>
                        <Fields
                          items={[
                            [t.requested, <Mention key="a">@Alex</Mention>],
                            [t.queue, "4"],
                          ]}
                        />
                      </Embed>
                      <Buttons>
                        <Btn tone="primary" onClick={() => setPlaying((p) => !p)}>
                          {playing ? `⏸ ${t.pause}` : `▶ ${t.play}`}
                        </Btn>
                        <Btn>⏭ {t.skip}</Btn>
                        <Btn>🔁 {t.loop}</Btn>
                      </Buttons>
                    </Message>
                    <Message who="etho" time="22:16" t={t} used={{ user: "alex", cmd: "/lyrics" }}>
                      <Embed color="#A78BFA" title={`${t.lyricsTitle} · Au clair de la lune`} footer={t.lyricsSource}>
                        <div className="mt-1.5 space-y-0.5 text-[14px]">
                          <p className="text-[#949BA4]">Au clair de la lune, mon ami Pierrot</p>
                          <p className="font-semibold text-[#F2F3F5]">Prête-moi ta plume pour écrire un mot</p>
                          <p className="text-[#949BA4]">Ma chandelle est morte, je n&apos;ai plus de feu</p>
                        </div>
                      </Embed>
                      <Buttons>
                        <Btn
                          onClick={() => {
                            setCopied(true);
                            window.setTimeout(() => setCopied(false), 1800);
                          }}
                        >
                          {copied ? `✓ ${t.copied}` : `📋 ${t.copy}`}
                        </Btn>
                      </Buttons>
                    </Message>
                  </motion.div>
                )}

                {channel === "welcome" && (
                  <motion.div key="welcome" initial={enter} animate={shown} exit={{ opacity: 0, transition: { duration: 0.1 } }} className="flex flex-col gap-3">
                    <Joined user="Alex" time="19:47" t={t} />
                    <Message who="etho" time="19:47" t={t}>
                      <p>
                        <Md text={t.welcomeLine} />
                      </p>
                      <div className="mt-1 max-w-[440px] overflow-hidden rounded-lg">
                        <div className="relative flex aspect-[1024/450] flex-col items-center justify-center overflow-hidden bg-[#1E1F22] text-white">
                          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#5865F2_0%,transparent_55%),radial-gradient(circle_at_80%_90%,#92C8D2_0%,transparent_45%)] opacity-70" />
                          <span className="relative rounded-full ring-[3px] ring-white">
                            <Avatar who="alex" size={56} />
                          </span>
                          <p className="relative mt-2 text-[clamp(18px,5vw,28px)] font-extrabold leading-none tracking-wide">{t.welcomeCard}</p>
                          <p className="relative mt-1 text-sm font-bold">Alex</p>
                          <p className="relative text-[11px] text-white/80">{t.welcomeSub}</p>
                        </div>
                      </div>
                      <Buttons>
                        <Btn>📜 {t.rules}</Btn>
                        <Btn tone="primary">🎭 {t.roles}</Btn>
                      </Buttons>
                    </Message>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="relative shrink-0 px-3 pb-6 sm:px-4">
            <div className="flex h-11 items-center gap-3 rounded-lg bg-[#383A40] px-3 sm:px-4">
              <CirclePlus className="h-6 w-6 shrink-0 fill-[#B5BAC1] text-[#383A40]" />
              <span className="min-w-0 flex-1 truncate text-[15px] text-[#6D6F78]">{fill(t.placeholder, { channel: t[channel] })}</span>
              <Gift className="hidden h-6 w-6 shrink-0 text-[#B5BAC1] sm:block" />
              <Sticker className="hidden h-6 w-6 shrink-0 text-[#B5BAC1] sm:block" />
              <Smile className="h-6 w-6 shrink-0 text-[#B5BAC1]" />
            </div>
            <AnimatePresence>
              {typingWho && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} className="absolute bottom-1 left-4 flex items-center gap-1.5 text-[12.5px] text-[#DBDEE1]">
                  <span className="flex gap-[3px]">
                    {[0, 1, 2].map((i) => (
                      <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-[#DBDEE1]" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }} />
                    ))}
                  </span>
                  {fill(t.typing, { user: typingWho })}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {drawer && (
              <motion.div className="absolute inset-0 z-20 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                <button type="button" aria-label={t.close} className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
                <motion.div className="absolute inset-y-0 left-0 flex w-[78%] max-w-[280px] flex-col bg-[#2B2D31] shadow-2xl" initial={reduced ? false : { x: "-100%" }} animate={{ x: 0 }} exit={reduced ? undefined : { x: "-100%" }} transition={{ type: "spring", stiffness: 420, damping: 40 }}>
                  <div className="flex h-12 items-center px-4 text-[15px] font-semibold text-[#F2F3F5] shadow-[0_1px_0_rgba(0,0,0,0.25)]">ETHONE Community</div>
                  <ChannelList t={t} active={channel} unread={unread} playing={playing} onPick={pick} />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
