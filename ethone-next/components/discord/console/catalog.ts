import {
  Archive,
  Ban,
  BellRing,
  BookUser,
  Bot,
  Brain,
  CakeSlice,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Coins,
  Crown,
  Dices,
  FileText,
  Filter,
  Gamepad2,
  Gavel,
  Gift,
  Hand,
  Hash,
  Headphones,
  History,
  KeyRound,
  Link2,
  ListChecks,
  ListOrdered,
  LockKeyhole,
  MailOpen,
  MessageCircleReply,
  MessageSquareQuote,
  MessageSquareText,
  Mic,
  Music,
  Pin,
  ScanFace,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  SquareUserRound,
  Star,
  Tag,
  Ticket,
  Timer,
  Trophy,
  Tv,
  UserCheck,
  UserRoundCog,
  UsersRound,
  Vote,
  WandSparkles,
  Flag,
  Moon,
  Bug,
  Eraser,
  HeartHandshake,
  Images,
  Palette,
  type LucideIcon,
} from "lucide-react";
import type { ConsoleView } from "../HubSidebar";

export type CategoryId = "security" | "moderation" | "members" | "fun" | "music" | "tools" | "settings";
export type LogsTab = "incidents" | "journal" | "channels";

export type FeatureTarget =
  | { kind: "view"; view: ConsoleView; logsTab?: LogsTab }
  | { kind: "module"; id: string }
  | { kind: "scan" }
  | { kind: "setup" };

export interface Feature {
  id: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  target: FeatureTarget;
  toggle?: string;
}

export interface Category {
  id: CategoryId;
  title: string;
  goal: string;
  lead: string;
  icon: LucideIcon;
  features: Feature[];
}

const view = (v: ConsoleView, logsTab?: LogsTab): FeatureTarget => ({ kind: "view", view: v, logsTab });
const mod = (id: string): FeatureTarget => ({ kind: "module", id });

export const CATEGORIES: Category[] = [
  {
    id: "security",
    title: "Sécurité",
    goal: "Protéger le serveur",
    lead: "Ce qui bloque les raids, les comptes suspects et les suppressions de salons ou de rôles.",
    icon: Shield,
    features: [
      { id: "protections", title: "Protections", desc: "Anti-raid et anti-nuke : bloque les vagues de comptes et annule les suppressions de salons ou de rôles.", icon: ShieldCheck, target: view("protections"), toggle: "security" },
      { id: "setup", title: "Configuration assistée", desc: "Quelques questions, et Etho règle la sécurité pour toi.", icon: WandSparkles, target: { kind: "setup" } },
      { id: "scan", title: "Scan de sécurité", desc: "Une note sur 100 et la liste de ce qu'il faut corriger sur le serveur.", icon: ScanFace, target: { kind: "scan" } },
      { id: "automod", title: "AutoMod de Discord", desc: "Règles intégrées à Discord contre le spam, les mots interdits et les mentions de masse.", icon: Filter, target: view("automod") },
      { id: "captcha", title: "Captcha à l'arrivée", desc: "Les nouveaux membres prouvent qu'ils sont humains avant de voir les salons.", icon: UserCheck, target: view("tools") },
      { id: "secureroles", title: "Rôles sécurisés", desc: "Les permissions sensibles de ton équipe ne s'activent qu'avec un code à usage unique.", icon: KeyRound, target: mod("secureroles"), toggle: "secureroles" },
      { id: "backups", title: "Sauvegardes", desc: "Une copie des salons et des rôles pour tout remettre en cas de problème.", icon: Archive, target: mod("backups"), toggle: "backups" },
      { id: "whitelist", title: "Membres de confiance", desc: "Les protections laissent passer ces membres et ces bots.", icon: UsersRound, target: view("whitelist") },
      { id: "blacklist", title: "Comptes bannis d'office", desc: "Ces comptes sont bannis dès qu'ils reviennent sur le serveur.", icon: Ban, target: view("blacklist") },
      { id: "incidents", title: "Historique de sécurité", desc: "Chaque attaque bloquée, qui l'a faite et ce qui a été réparé.", icon: History, target: view("logs", "incidents") },
      { id: "honeypot", title: "Salon piège", desc: "Un salon où personne ne doit écrire : les comptes robots qui y postent sont sanctionnés.", icon: Bug, target: mod("honeypot"), toggle: "honeypot" },
      { id: "quarantine", title: "Quarantaine", desc: "Isole un membre sans le bannir : ses rôles sont gardés et rendus à sa sortie.", icon: LockKeyhole, target: mod("quarantine"), toggle: "quarantine" },
      { id: "rolerestore", title: "Restauration de rôle", desc: "Retient les rôles supprimés pour les recréer avec leurs membres et leurs salons.", icon: History, target: mod("rolerestore"), toggle: "rolerestore" },
    ],
  },
  {
    id: "moderation",
    title: "Modération",
    goal: "Modérer",
    lead: "Les sanctions, les avertissements et tout ce qui aide ton équipe à garder le serveur sain.",
    icon: Gavel,
    features: [
      { id: "sanctions", title: "Sanctions", desc: "Bannissements, exclusions et mises en sourdine, avec leur historique.", icon: Gavel, target: view("sanctions"), toggle: "moderation" },
      { id: "warnings", title: "Avertissements et paliers", desc: "Une sanction automatique au bout d'un certain nombre d'avertissements.", icon: ShieldAlert, target: view("warnings") },
      { id: "reports", title: "Signalements", desc: "Les membres signalent un message, ton équipe le traite.", icon: Flag, target: view("reports"), toggle: "reports" },
      { id: "appeals", title: "Appels", desc: "Un membre sanctionné peut demander une révision de sa sanction.", icon: MailOpen, target: view("appeals") },
      { id: "presets", title: "Raisons prédéfinies", desc: "Des motifs prêts à l'emploi pour sanctionner plus vite.", icon: ListChecks, target: view("presets") },
      { id: "sanctionmessages", title: "Messages de sanction", desc: "Le message privé que reçoit un membre sanctionné.", icon: MessageSquareText, target: view("sanctionmessages") },
      { id: "commands", title: "Accès aux commandes", desc: "Qui peut utiliser chaque commande, et dans quels salons.", icon: LockKeyhole, target: view("commands") },
      { id: "logs", title: "Historique du serveur", desc: "Messages supprimés, arrivées, départs et changements de rôles, salon par salon.", icon: ScrollText, target: view("logs", "journal"), toggle: "logs" },
      { id: "modstats", title: "Statistiques de modération", desc: "Qui modère le plus et quelles sanctions tombent.", icon: ChartColumn, target: view("modstats") },
      { id: "nickclean", title: "Nettoyage des pseudos", desc: "Rend lisibles les pseudos en lettres spéciales et retire les symboles qui les font monter en haut de la liste.", icon: Eraser, target: mod("nickclean"), toggle: "nickclean" },
      { id: "nicklock", title: "Verrouillage de pseudos", desc: "Un pseudo fixé par l’équipe revient tout seul si le membre le change.", icon: Tag, target: mod("nicklock"), toggle: "nicklock" },
      { id: "rolecommand", title: "Commande de rôles", desc: "Donne ou retire un rôle à un membre, ou à tout le serveur d’un coup.", icon: SquareUserRound, target: mod("rolecommand"), toggle: "rolecommand" },
      { id: "snipe", title: "Messages supprimés", desc: "L’équipe relit les derniers messages supprimés d’un salon. Rien n’est enregistré sur le disque.", icon: History, target: mod("snipe"), toggle: "snipe" },
      { id: "automodsanction", title: "Sanction après l’AutoMod", desc: "Sanctionne l’auteur quand l’AutoMod de Discord bloque son message.", icon: ShieldAlert, target: mod("automodsanction"), toggle: "automodsanction" },
      { id: "nightclose", title: "Salons fermés la nuit", desc: "Ferme des salons à une heure et les rouvre à une autre, tous les jours.", icon: Moon, target: mod("nightclose"), toggle: "nightclose" },
      { id: "channeltools", title: "Outils de salon", desc: "Recrée un salon vide à l’identique ou copie ses permissions vers un autre.", icon: Hash, target: mod("channeltools"), toggle: "channeltools" },
    ],
  },
  {
    id: "members",
    title: "Membres",
    goal: "Accueillir les membres",
    lead: "Tout ce qui se passe quand quelqu'un arrive, reste ou part.",
    icon: UsersRound,
    features: [
      { id: "welcome", title: "Bienvenue et départs", desc: "Un message et une carte au nom du membre quand il arrive ou s'en va.", icon: Hand, target: view("welcome"), toggle: "welcome" },
      { id: "autoroles", title: "Rôles automatiques", desc: "Un rôle donné à chaque nouveau membre, ou après vérification.", icon: SquareUserRound, target: view("autoroles") },
      { id: "roles", title: "Rôles à choisir", desc: "Des boutons et des menus où chacun prend ses rôles.", icon: Tag, target: mod("roles"), toggle: "roles" },
      { id: "leveling", title: "Niveaux", desc: "Les membres gagnent de l'XP en parlant et débloquent des rôles.", icon: Trophy, target: mod("leveling"), toggle: "leveling" },
      { id: "statroles", title: "Rôles selon l'activité", desc: "Des rôles donnés et retirés selon les messages, le vocal ou l'ancienneté.", icon: Star, target: mod("statroles"), toggle: "statroles" },
      { id: "invites", title: "Invitations", desc: "Qui a invité qui, les faux comptes repérés et des récompenses.", icon: Link2, target: mod("invites"), toggle: "invites" },
      { id: "birthdays", title: "Anniversaires", desc: "Etho souhaite l'anniversaire des membres le jour J.", icon: CakeSlice, target: mod("birthdays"), toggle: "birthdays" },
      { id: "members", title: "Rôles et membres", desc: "Cherche un membre et gère ses rôles.", icon: BookUser, target: view("members") },
      { id: "stickyroles", title: "Rôles persistants", desc: "Un membre qui part puis revient retrouve ses rôles.", icon: Pin, target: mod("stickyroles"), toggle: "stickyroles" },
      { id: "supportrole", title: "Rôle de soutien", desc: "Donne un rôle aux membres qui portent le tag du serveur ou un texte dans leur statut.", icon: HeartHandshake, target: mod("supportrole"), toggle: "supportrole" },
      { id: "rolelinks", title: "Liaisons de rôles", desc: "Donne ou retire un rôle quand un membre en reçoit un autre.", icon: Link2, target: mod("rolelinks"), toggle: "rolelinks" },
      { id: "personalroles", title: "Rôles personnels", desc: "Chaque membre autorisé crée son rôle, choisit sa couleur et le partage.", icon: Palette, target: mod("personalroles"), toggle: "personalroles" },
    ],
  },
  {
    id: "fun",
    title: "Animation",
    goal: "Animer la communauté",
    lead: "Des jeux, des concours et des votes pour que le serveur reste vivant.",
    icon: Sparkles,
    features: [
      { id: "giveaways", title: "Giveaways", desc: "Des tirages au sort avec conditions et gagnants choisis au hasard.", icon: Gift, target: mod("giveaways"), toggle: "giveaways" },
      { id: "polls", title: "Sondages", desc: "Des votes rapides dans un salon, avec résultats en direct.", icon: Vote, target: mod("polls"), toggle: "polls" },
      { id: "suggestions", title: "Suggestions", desc: "Les membres proposent des idées, la communauté vote.", icon: MessageSquareQuote, target: mod("suggestions"), toggle: "suggestions" },
      { id: "starboard", title: "Starboard", desc: "Les messages les plus appréciés mis en avant dans un salon.", icon: Star, target: mod("starboard"), toggle: "starboard" },
      { id: "games", title: "Mini-jeux et casino", desc: "Blackjack, roulette et duels de dés avec la monnaie du serveur.", icon: Dices, target: mod("games"), toggle: "games" },
      { id: "economy", title: "Économie", desc: "Une monnaie, une récompense quotidienne et une boutique de rôles.", icon: Coins, target: mod("economy"), toggle: "economy" },
      { id: "counting", title: "Comptage", desc: "Les membres comptent 1, 2, 3 à tour de rôle sans se tromper.", icon: ListOrdered, target: mod("counting"), toggle: "counting" },
      { id: "events", title: "Événements", desc: "Des événements avec inscriptions et rappels automatiques.", icon: CalendarDays, target: mod("events"), toggle: "events" },
      { id: "calendar", title: "Calendrier", desc: "Le mois du serveur : événements, anniversaires et rappels.", icon: CalendarDays, target: mod("calendar") },
      { id: "highlights", title: "Mots surveillés", desc: "Chacun reçoit un message privé quand un mot choisi est écrit.", icon: BellRing, target: mod("highlights"), toggle: "highlights" },
      { id: "forms", title: "Formulaires", desc: "Candidatures et questionnaires remplis directement sur Discord.", icon: ClipboardList, target: mod("forms"), toggle: "forms" },
      { id: "fun", title: "Commandes fun", desc: "Paroles, films, jeux, images et réseaux sociaux.", icon: Gamepad2, target: mod("fun") },
      { id: "confessions", title: "Confessions", desc: "Les membres publient un message sans montrer leur nom.", icon: MessageSquareQuote, target: mod("confessions"), toggle: "confessions" },
      { id: "autoboards", title: "Classements automatiques", desc: "Publie le classement des membres les plus actifs et récompense le premier.", icon: Trophy, target: mod("autoboards"), toggle: "autoboards" },
      { id: "partygames", title: "Jeux entre membres", desc: "Morpion, puissance 4, pierre-feuille-ciseaux et « tu préfères ».", icon: Gamepad2, target: mod("partygames"), toggle: "partygames" },
      { id: "giveawayplus", title: "Giveaways étendus", desc: "Chances en plus, rôles exclus, conditions et rôle des gagnants pour tous les giveaways.", icon: Gift, target: mod("giveawayplus"), toggle: "giveawayplus" },
    ],
  },
  {
    id: "music",
    title: "Musique",
    goal: "Écouter de la musique",
    lead: "Le lecteur, Spotify, les salons vocaux et les alertes de live.",
    icon: Music,
    features: [
      { id: "music", title: "Lecteur de musique", desc: "Joue des titres et des playlists dans un salon vocal.", icon: Headphones, target: mod("music"), toggle: "music" },
      { id: "spotify", title: "Spotify", desc: "Contrôle ton Spotify depuis Discord et diffuse-le en vocal.", icon: Music, target: mod("spotify") },
      { id: "voice", title: "Salons vocaux temporaires", desc: "Rejoins un salon et Etho t'en crée un à ton nom.", icon: Mic, target: mod("voice"), toggle: "voice" },
      { id: "streamers", title: "Alertes de live", desc: "Un message quand tes streamers lancent un live sur Twitch, YouTube ou Kick.", icon: Tv, target: mod("streamers"), toggle: "streamers" },
    ],
  },
  {
    id: "tools",
    title: "Outils",
    goal: "Gagner du temps",
    lead: "Le support, les réponses toutes faites et les petites automatisations.",
    icon: Ticket,
    features: [
      { id: "tickets", title: "Tickets", desc: "Un salon privé entre un membre et ton équipe pour chaque demande.", icon: Ticket, target: mod("tickets"), toggle: "tickets" },
      { id: "customcommands", title: "Commandes perso", desc: "Tes propres commandes slash avec la réponse de ton choix.", icon: Bot, target: mod("commands"), toggle: "commands" },
      { id: "tags", title: "Tags", desc: "Des réponses toutes prêtes que l'équipe rappelle en une commande.", icon: Tag, target: mod("tags"), toggle: "tags" },
      { id: "reminders", title: "Rappels", desc: "Des rappels programmés, pour soi ou pour un salon.", icon: Timer, target: mod("reminders"), toggle: "reminders" },
      { id: "sticky", title: "Messages épinglés en bas", desc: "Un message qui reste toujours en bas d'un salon.", icon: Pin, target: mod("sticky"), toggle: "sticky" },
      { id: "afk", title: "AFK", desc: "Préviens les autres quand tu es absent.", icon: Moon, target: mod("afk"), toggle: "afk" },
      { id: "serverstats", title: "Salons compteurs", desc: "Un salon dont le nom affiche le nombre de membres ou de boosts.", icon: Hash, target: mod("serverstats"), toggle: "serverstats" },
      { id: "stats", title: "Statistiques", desc: "Messages, vocal et membres jour après jour.", icon: ChartColumn, target: mod("stats"), toggle: "stats" },
      { id: "ai", title: "Assistant IA", desc: "Etho répond aux questions dans un salon dédié.", icon: Brain, target: mod("ai"), toggle: "ai" },
      { id: "autochannels", title: "Salons automatiques", desc: "Images seulement, fils, réactions, publication et nettoyage, salon par salon.", icon: Images, target: mod("autochannels"), toggle: "autochannels" },
      { id: "modmail", title: "Messages à l’équipe", desc: "Un membre écrit à Etho en privé, ton équipe lui répond depuis un fil.", icon: MailOpen, target: mod("modmail"), toggle: "modmail" },
      { id: "autoreply", title: "Réponses automatiques", desc: "Etho répond quand un message contient un mot choisi, avec un délai par membre.", icon: MessageCircleReply, target: mod("autoreply"), toggle: "autoreply" },
      { id: "eventrules", title: "Actions sur événement", desc: "Quand un membre arrive, réagit, booste ou monte de niveau, Etho écrit un message ou change un rôle.", icon: Sparkles, target: mod("eventrules"), toggle: "eventrules" },
      { id: "schedules", title: "Messages programmés", desc: "Etho écrit tes messages à heure fixe : toutes les heures, chaque jour, chaque semaine ou chaque mois.", icon: Timer, target: mod("schedules"), toggle: "schedules" },
      { id: "autoreact", title: "Réactions automatiques", desc: "Etho ajoute un émoji quand un message contient un mot choisi.", icon: Sparkles, target: mod("autoreact"), toggle: "autoreact" },
      { id: "pinarchive", title: "Archive des épingles", desc: "Copie chaque message épinglé dans un salon, sans la limite d’épingles de Discord.", icon: Pin, target: mod("pinarchive"), toggle: "pinarchive" },
      { id: "reactionroles", title: "Rôles par réaction", desc: "Un membre réagit à un message de ton choix et reçoit un rôle. Il le perd en retirant sa réaction.", icon: Tag, target: mod("reactionroles"), toggle: "reactionroles" },
      { id: "bump", title: "Rappel de bump", desc: "Prévient deux heures après un bump réussi sur Disboard.", icon: BellRing, target: mod("bump"), toggle: "bump" },
      { id: "todo", title: "Liste de tâches", desc: "Chaque membre garde sa liste, visible par lui seul.", icon: ListChecks, target: mod("todo"), toggle: "todo" },
      { id: "ticketplus", title: "Tickets étendus", desc: "Horaires, note du membre, demande de fermeture, notes internes et fils privés.", icon: Ticket, target: mod("ticketplus"), toggle: "ticketplus" },
    ],
  },
  {
    id: "settings",
    title: "Réglages",
    goal: "Régler Etho",
    lead: "La langue, les personnes qui gèrent Etho et l'état du bot sur ce serveur.",
    icon: Settings,
    features: [
      { id: "settings", title: "Réglages généraux", desc: "Langue, couleur, sauvegarde et import de la configuration.", icon: Settings, target: view("settings") },
      { id: "access", title: "Owners Etho", desc: "Les personnes qui peuvent gérer Etho sur ce serveur.", icon: Crown, target: view("access") },
      { id: "server", title: "Serveur", desc: "Santé du serveur, salons, rôles, permissions et emojis.", icon: UserRoundCog, target: mod("server") },
      { id: "bot", title: "État du bot", desc: "Ce qui fonctionne, les commandes utilisées et les diagnostics.", icon: FileText, target: mod("bot") },
    ],
  },
];

export const EXTRA_IDS = ["honeypot", "quarantine", "stickyroles", "rolelinks", "personalroles", "rolerestore", "nicklock", "nickclean", "supportrole", "channeltools", "autochannels", "modmail", "confessions", "autoreply", "bump", "autoboards", "partygames", "todo", "ticketplus", "giveawayplus", "eventrules", "schedules", "reactionroles", "autoreact", "nightclose", "pinarchive", "rolecommand", "snipe", "automodsanction"];
export const EXTRA_FEATURES = CATEGORIES.flatMap((c) => c.features).filter((f) => EXTRA_IDS.includes(f.id));

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, Category>;

export function findFeature(where: { view?: string | null; module?: string | null; logsTab?: LogsTab; scan?: boolean; setup?: boolean }): { category: Category; feature: Feature } | null {
  for (const category of CATEGORIES) {
    for (const feature of category.features) {
      const t = feature.target;
      if (where.scan && t.kind === "scan") return { category, feature };
      if (where.setup && t.kind === "setup") return { category, feature };
      if (where.module && t.kind === "module" && t.id === where.module) return { category, feature };
      if (where.view && t.kind === "view" && t.view === where.view) {
        if (t.view !== "logs" || (where.logsTab === "incidents") === (t.logsTab === "incidents")) return { category, feature };
      }
    }
  }
  return null;
}

export function categoryCount(category: Category, status: Record<string, boolean>): { on: number; total: number } {
  const toggles = category.features.filter((f) => f.toggle && typeof status[f.toggle] === "boolean");
  return { on: toggles.filter((f) => status[f.toggle!]).length, total: toggles.length };
}
