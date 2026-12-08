import botDocs from "./botDocs.json";

export type DocTopicId = "security" | "moderation" | "members" | "fun" | "music" | "tools" | "settings";

export interface DocStep {
  title: string;
  content: string;
  command?: string;
}

export interface DocGuide {
  id: string;
  title: string;
  description: string;
  topic: DocTopicId;
  readTime: string;
  urgent?: boolean;
  consoleHint?: string;
  steps?: DocStep[];
  content: string[];
}

export interface DocProtection {
  key: string;
  label: string;
  category: string;
  description: string;
  behaviour: string;
  aftermath: string | null;
  recommended: boolean;
  lockdownAdvised: boolean;
}

export interface DocCommand {
  name: string;
  syntax: string;
  category: string;
  description: string;
  permissions: string[];
  subcommands: { name: string; syntax: string; description: string }[];
}

export const DOC_COMMANDS: DocCommand[] = botDocs.commands;
export const DOC_PROTECTIONS: DocProtection[] = botDocs.protections;
export const PROTECTION_GROUPS = botDocs.protectionCategories
  .map((label) => ({ label, items: DOC_PROTECTIONS.filter((p) => p.category === label) }))
  .filter((g) => g.items.length > 0);
export const PROTECTION_COUNT = DOC_PROTECTIONS.length;

const TOPIC_BY_CATEGORY: Record<string, DocTopicId> = {
  "Sécurité": "security",
  "Modération": "moderation",
  Administration: "settings",
  "Communauté": "fun",
  "Économie": "fun",
  Jeux: "fun",
  Fun: "fun",
  Musique: "music",
  Vocal: "music",
  Utilitaires: "tools",
  "Général": "tools",
};

const TOPIC_BY_COMMAND: Record<string, DocTopicId> = {
  "automod-native": "security",
  logs: "moderation",
  bienvenue: "members",
  rank: "members",
  leaderboard: "members",
  xp: "members",
  statroles: "members",
  birthday: "members",
  streamer: "music",
  highlight: "fun",
  form: "fun",
  economy: "fun",
  pullverse: "fun",
  imagine: "fun",
  "pullverse-annonces": "fun",
  "ai-setup": "tools",
  sticky: "tools",
  stats: "tools",
};

export const commandTopic = (cmd: DocCommand): DocTopicId => TOPIC_BY_COMMAND[cmd.name] ?? TOPIC_BY_CATEGORY[cmd.category] ?? "tools";

export const COMMAND_NAMES = new Set(DOC_COMMANDS.map((c) => c.name));

export const GUIDES: DocGuide[] = [
  {
    id: "raid-en-cours",
    title: "Un raid est en cours",
    description: "Des dizaines de comptes arrivent et spamment : ce qu'il faut faire tout de suite.",
    topic: "security",
    readTime: "2 min",
    urgent: true,
    consoleHint: "Sécurité › Protections : le mode raid se bascule d'un clic.",
    steps: [
      { title: "Passer en mode raid", content: "Etho bloque les nouvelles arrivées. Selon ta configuration, il verrouille aussi les salons.", command: "/antiraid raidmode activer:True" },
      { title: "Fermer l'écriture dans les salons", content: "Si ce n'est pas déjà fait, personne ne peut plus écrire dans les salons textuels.", command: "/antiraid lockdown activer:True" },
      { title: "Suivre l'attaque", content: "Affiche l'état du serveur et son score de risque.", command: "/antiraid status" },
    ],
    content: [
      "Une fois le calme revenu, relance /antiraid raidmode puis /antiraid lockdown avec activer:False pour rouvrir le serveur.",
      "Pour la suite : active la vérification des nouveaux membres (/verification toggle) et l'anti-alt, qui refuse les comptes Discord trop récents.",
    ],
  },
  {
    id: "moderateur-pirate",
    title: "Un modérateur supprime tout",
    description: "Un compte de l'équipe, piraté ou malveillant, bannit ou supprime des salons et des rôles.",
    topic: "security",
    readTime: "3 min",
    urgent: true,
    consoleHint: "Sécurité › Protections, catégories Sanctions en série, Salons et Rôles.",
    content: [
      "Les protections Sanctions en série, Salons et Rôles et permissions détectent ces rafales : par défaut, Etho retire tous les rôles de l'auteur, puis répare ce qui peut l'être (débannit, recrée les salons et rôles supprimés avec leurs permissions).",
      "Pour l'anti-suppression de salon, de rôle et l'anti-modification du serveur, Etho conseille de verrouiller le serveur : il retire alors les permissions sensibles à tous les rôles. /protection deverrouiller les rend une fois le danger passé.",
      "Pour l'éviter : garde peu de membres avec des permissions d'administration, et utilise les rôles sécurisés (/elevate) pour n'activer les permissions sensibles que pour une durée limitée.",
    ],
  },
  {
    id: "faux-nitro-phishing",
    title: "Liens d'arnaque et faux Nitro",
    description: "Des messages promettent du Nitro gratuit ou demandent de se connecter.",
    topic: "security",
    readTime: "2 min",
    urgent: true,
    steps: [
      { title: "Allumer l'anti-token grab", content: "Il détecte les messages d'arnaque (faux Nitro, faux Steam, vol de compte) et les supprime.", command: "/protection activer protection:antiScam" },
      { title: "Ajouter les règles de Discord", content: "Les règles AutoMod de Discord contre le spam s'appliquent même si Etho est hors ligne.", command: "/automod-native preset" },
    ],
    content: [
      "Par défaut, l'auteur n'est pas sanctionné, car son compte est souvent lui-même piraté. Tu peux choisir une sanction avec /protection punition.",
      "L'anti-lien bloque tous les liens qui ne sont pas dans ta liste de domaines autorisés.",
    ],
  },
  {
    id: "configurer-les-protections",
    title: "Configurer les protections",
    description: `Allumer les ${PROTECTION_COUNT} protections, choisir la sanction et le seuil de chacune.`,
    topic: "security",
    readTime: "4 min",
    consoleHint: "Sécurité › Protections : tout s'allume par catégorie.",
    steps: [
      { title: "Voir l'état", content: "La liste montre chaque protection et si elle est allumée. /protection voir explique ce qu'elle fait avec tes réglages.", command: "/protection liste" },
      { title: "Allumer", content: "Allume une protection précise. La console permet aussi de tout allumer par catégorie.", command: "/protection activer protection:antiBan" },
      { title: "Choisir la sanction et le seuil", content: "/protection punition choisit la sanction (aucune, timeout, retrait des rôles, expulsion, bannissement). /protection seuil règle combien d'actions sont tolérées et en combien de temps." },
      { title: "Choisir le salon d'alerte", content: "Etho prévient l'équipe dans ce salon quand une protection se déclenche.", command: "/protection salon" },
    ],
    content: [
      "Quand tu allumes le module Protections sans rien de configuré, Etho allume une base recommandée : anti-ban, anti-kick, anti-suppression de salon et de rôle, anti-ajout de rôle, anti-bot, anti-webhook, anti-spam, anti-mention @everyone et anti-token grab.",
      "Toutes les protections sont gratuites : Etho n'a ni abonnement ni option payante.",
    ],
  },
  {
    id: "whitelist-et-exceptions",
    title: "Whitelist et exceptions",
    description: "Qui est ignoré par les protections, et comment faire confiance à un bot.",
    topic: "security",
    readTime: "2 min",
    consoleHint: "Sécurité › Membres de confiance.",
    content: [
      "Le propriétaire du serveur n'est jamais sanctionné par Etho.",
      "Les membres et rôles ajoutés à la whitelist sont ignorés. Pour une protection donnée, tu peux leur fixer une limite de whitelist : un seuil plus haut au lieu d'une exemption totale.",
      "Certaines protections acceptent aussi des salons ou catégories exemptés.",
      "Pour qu'un bot de confiance ne déclenche pas l'anti-bot, ajoute-le avec /antiraid trustbot.",
    ],
  },
  {
    id: "bot-malveillant",
    title: "Un bot inconnu a été ajouté",
    description: "Un bot ajouté sans ton accord peut tout casser.",
    topic: "security",
    readTime: "1 min",
    content: [
      "L'anti-bot bannit le bot ajouté et retire les rôles de la personne qui l'a invité (sanction par défaut).",
      "Ajoute tes bots de confiance avec /antiraid trustbot pour qu'ils ne soient pas bloqués.",
    ],
  },
  {
    id: "automod",
    title: "AutoMod d'Etho et AutoMod de Discord",
    description: "Deux couches complémentaires contre le spam et les messages interdits.",
    topic: "security",
    readTime: "3 min",
    consoleHint: "Sécurité › AutoMod de Discord.",
    content: [
      "/automod-native preset crée sur ton serveur les règles AutoMod de Discord recommandées (langage, spam, mentions). Elles sont appliquées par Discord lui-même, même si Etho est hors ligne. /automod-native list les affiche.",
      "/automod status montre l'AutoMod d'Etho, /automod toggle l'allume ou coupe un détecteur précis, et /automod test vérifie un message sans sanctionner personne.",
      "Les protections de la catégorie Messages (anti-lien, anti-spam, anti-mention, anti-toxicité…) se règlent avec /protection.",
    ],
  },
  {
    id: "sauvegarder-restaurer",
    title: "Sauvegarder et restaurer le serveur",
    description: "Revenir à un état sain après un incident.",
    topic: "security",
    readTime: "2 min",
    consoleHint: "Sécurité › Sauvegardes.",
    content: [
      "La protection Rollback & Backups prend régulièrement une photo complète du serveur : salons, rôles et permissions.",
      "Les sauvegardes se consultent et se restaurent depuis la console.",
    ],
  },
  {
    id: "arreter-le-spam",
    title: "Arrêter le spam et le flood",
    description: "Messages en rafale, mentions de masse, pavés de texte.",
    topic: "moderation",
    readTime: "2 min",
    steps: [
      { title: "Ralentir le salon", content: "Impose un délai entre deux messages, le temps que ça se calme.", command: "/slowmode secondes:10" },
      { title: "Fermer le salon si besoin", content: "/lock ferme le salon, /unlock le rouvre.", command: "/lock" },
    ],
    content: [
      "Durablement : allume l'anti-spam, l'anti-mention membres, l'anti-mention rôles, l'anti-mention @everyone, l'anti-TextWall et l'anti-DuplicateMessage. Par défaut, ils suppriment les messages en cause et mettent l'auteur en timeout 10 minutes.",
      "Les sanctions manuelles passent par /warn, /mod et /untimeout. /warnings affiche l'historique d'un membre.",
    ],
  },
  {
    id: "configurer-les-logs",
    title: "Configurer les logs",
    description: "Envoyer les journaux du serveur dans un ou plusieurs salons.",
    topic: "moderation",
    readTime: "2 min",
    consoleHint: "Modération › Logs du serveur.",
    steps: [
      { title: "Tout dans un salon", content: "La mise en route rapide : tous les logs partent dans un seul salon.", command: "/logs channel" },
      { title: "Un salon par catégorie", content: "/logs route sépare une catégorie (modération, messages, membres…) dans son propre salon.", command: "/logs route" },
      { title: "Régler le niveau de détail", content: "Pour chaque catégorie : tout, important, critique seulement, ou rien.", command: "/logs verbosite" },
    ],
    content: [
      "/logs setup ouvre un panneau guidé, /logs status affiche la configuration actuelle et /logs retention choisit combien de temps l'historique est gardé.",
      "/logs disable coupe les journaux sans perdre ta configuration.",
    ],
  },
  {
    id: "sanctionner-un-membre",
    title: "Sanctionner un membre",
    description: "Avertir, rendre muet, expulser ou bannir, et garder une trace.",
    topic: "moderation",
    readTime: "2 min",
    consoleHint: "Modération › Sanctions et Avertissements et paliers.",
    content: [
      "/warn avertit, /timeout rend muet pour un temps, /kick expulse et /ban bannit. Un ban peut être temporaire : indique une durée comme 1h ou 7d.",
      "/mod applique une raison prédéfinie, préparée dans la console, pour sanctionner plus vite et toujours de la même façon.",
      "/warnings affiche l'historique d'un membre. Dans la console, les paliers donnent une sanction automatique au bout d'un certain nombre d'avertissements.",
    ],
  },
  {
    id: "accueillir-les-nouveaux",
    title: "Souhaiter la bienvenue",
    description: "Un message et une carte au nom de chaque nouveau membre.",
    topic: "members",
    readTime: "2 min",
    consoleHint: "Membres › Bienvenue et départs, avec un aperçu en direct.",
    steps: [
      { title: "Choisir le salon", content: "Le salon où Etho accueille les nouveaux membres.", command: "/bienvenue salon salon:#bienvenue" },
      { title: "Écrire le message", content: "Les variables {user}, {server} et {membercount} sont remplacées par le nom du membre, du serveur et le nombre de membres.", command: "/bienvenue message titre:Bienvenue !" },
      { title: "Personnaliser la carte", content: "Couleur, police, fond et forme de l'avatar, avec un aperçu.", command: "/bienvenue carte" },
      { title: "Tester", content: "Envoie un vrai message de test dans le salon choisi.", command: "/bienvenue test" },
    ],
    content: ["Les mêmes commandes avec type:Départ règlent le message envoyé quand quelqu'un s'en va."],
  },
  {
    id: "niveaux-et-roles",
    title: "Niveaux et rôles d'activité",
    description: "Les membres gagnent de l'XP en parlant et débloquent des rôles.",
    topic: "members",
    readTime: "2 min",
    consoleHint: "Membres › Niveaux et Rôles selon l'activité.",
    content: [
      "/rank affiche le niveau et la progression d'un membre, /leaderboard le classement du serveur. /xp carte personnalise la carte de /rank.",
      "Avec la permission Gérer le serveur, /xp add, /xp remove, /xp set et /xp reset ajustent l'XP d'un membre.",
      "Les rôles selon l'activité (messages, vocal, ancienneté) se règlent dans la console. /statroles list affiche les règles, /statroles check vérifie un membre et /statroles run les applique tout de suite.",
    ],
  },
  {
    id: "lancer-un-giveaway",
    title: "Lancer un giveaway",
    description: "Un tirage au sort avec un ou plusieurs gagnants.",
    topic: "fun",
    readTime: "1 min",
    consoleHint: "Animation › Giveaways.",
    steps: [
      { title: "Lancer le tirage", content: "La durée est en minutes : 1440 pour une journée.", command: "/giveaway start lot:Nitro duree:1440 gagnants:1" },
      { title: "Gérer en cours de route", content: "/giveaway extend prolonge, /giveaway end tire au sort tout de suite, /giveaway cancel annule sans gagnant.", command: "/giveaway list" },
    ],
    content: ["/giveaway reroll choisit de nouveaux gagnants pour un giveaway terminé."],
  },
  {
    id: "sondages-et-suggestions",
    title: "Sondages et suggestions",
    description: "Faire voter le serveur et recueillir des idées.",
    topic: "fun",
    readTime: "2 min",
    consoleHint: "Animation › Sondages et Suggestions.",
    steps: [
      { title: "Créer un sondage", content: "Les réponses sont séparées par « ; », de 2 à 10, avec un emoji facultatif devant chacune.", command: "/poll create question:Pizza ou burger ? answers:🍕 Pizza; 🍔 Burger" },
      { title: "Voir les résultats", content: "Les résultats en cours ou finaux d'un sondage.", command: "/poll results" },
    ],
    content: [
      "/poll end clôt un sondage tout de suite, /poll list affiche ceux qui sont en cours.",
      "Chaque membre peut proposer une idée avec /suggest. La communauté vote dessus.",
    ],
  },
  {
    id: "ecouter-de-la-musique",
    title: "Écouter de la musique",
    description: "Faire jouer Etho dans un salon vocal.",
    topic: "music",
    readTime: "2 min",
    steps: [
      { title: "Rejoindre un salon vocal", content: "Connecte-toi d'abord à un salon vocal : Etho vient t'y rejoindre." },
      { title: "Lancer un titre", content: "Le titre est ajouté à la file d'attente s'il y a déjà de la musique.", command: "/play recherche:daft punk one more time" },
      { title: "Ouvrir le lecteur", content: "Pause, titre suivant, volume, boucle et file d'attente avec des boutons.", command: "/player" },
    ],
    content: [
      "/skip passe au titre suivant, /queue affiche la file et /stop arrête tout et quitte le salon.",
      "/join garde Etho dans le salon 24h/24, /disconnect le fait partir.",
    ],
  },
  {
    id: "spotify",
    title: "Spotify sur Discord",
    description: "Contrôler ton Spotify et le diffuser en vocal.",
    topic: "music",
    readTime: "1 min",
    steps: [
      { title: "Relier ton compte", content: "Associe ton compte Spotify à Etho.", command: "/spotify login" },
      { title: "Diffuser en vocal", content: "Etho joue dans ton salon vocal ce que tu écoutes sur Spotify.", command: "/spotify vc" },
    ],
    content: ["/spotify play, pause, next et volume contrôlent ta lecture sans quitter Discord. /spotify logout délie ton compte."],
  },
  {
    id: "tickets-de-support",
    title: "Tickets de support",
    description: "Un salon privé entre un membre et ton équipe pour chaque demande.",
    topic: "tools",
    readTime: "1 min",
    consoleHint: "Outils › Tickets : salon, catégorie, rôle de l'équipe et panneau d'ouverture.",
    steps: [{ title: "Ouvrir un ticket", content: "Un membre ouvre un salon privé visible par lui et ton équipe.", command: "/ticket sujet:Problème de rôle" }],
    content: ["Le panneau de tickets et les réglages se font dans la console."],
  },
  {
    id: "reponses-et-rappels",
    title: "Réponses toutes prêtes et rappels",
    description: "Des tags pour répondre en une commande, des rappels pour ne rien oublier.",
    topic: "tools",
    readTime: "1 min",
    steps: [
      { title: "Créer un tag", content: "Il faut la permission Gérer les messages.", command: "/tag add nom:regles contenu:Lis le salon #règles avant de poster." },
      { title: "L'utiliser", content: "N'importe qui l'affiche ensuite en une commande.", command: "/tag get nom:regles" },
      { title: "Programmer un rappel", content: "Le délai se combine : 10m, 2h, 1d, 1h30m.", command: "/reminder add dans:2h message:Relancer le sondage" },
    ],
    content: ["/reminder list affiche tes rappels en attente, /reminder cancel en annule un."],
  },
  {
    id: "bien-demarrer",
    title: "Bien démarrer",
    description: "Inviter Etho, placer son rôle au bon endroit et choisir ce qu'il fait.",
    topic: "settings",
    readTime: "3 min",
    consoleHint: "L'accueil de la console liste les premières étapes et les coche toute seule.",
    steps: [
      { title: "Inviter Etho", content: "Seule la personne qui l'invite reçoit un message de bienvenue en privé. Personne d'autre n'est contacté." },
      { title: "Placer le rôle d'Etho", content: "Dans Paramètres du serveur, Rôles : monte le rôle d'Etho au-dessus des rôles de ton équipe. Etho ne peut agir que sur les rôles placés sous le sien." },
      { title: "Allumer ce qui te sert", content: "Dans la console, ou avec la configuration rapide sur Discord.", command: "/setup modules" },
    ],
    content: [
      "Sur un nouveau serveur, tout est éteint : Etho ne fait rien tant que tu n'as rien allumé.",
      "Si Etho est retiré du serveur, sa configuration pour ce serveur est effacée.",
      "La langue du bot se règle avec /language : français, anglais, espagnol ou allemand.",
    ],
  },
  {
    id: "la-console",
    title: "La console sur le site",
    description: "Tout régler depuis ethone.dev/discord, sans taper de commande.",
    topic: "settings",
    readTime: "2 min",
    content: [
      "Connecte-toi avec Discord sur ethone.dev/discord, puis choisis ton serveur : seuls les serveurs que tu gères apparaissent.",
      "Le menu suit les mêmes thèmes que cette documentation : Sécurité, Modération, Membres, Animation, Musique, Outils et Réglages. Chaque fonction s'allume d'un interrupteur.",
      "Les réglages faits dans la console et ceux faits par commande sont les mêmes : changer l'un met l'autre à jour.",
    ],
  },
];

export const START_STEPS = GUIDES.find((g) => g.id === "bien-demarrer")!.steps!;
