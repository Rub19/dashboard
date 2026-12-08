export const BOT_LANGS = ["fr", "en", "es", "de"] as const;
export type BotLang = (typeof BOT_LANGS)[number];

export interface BotFeatureItem {
  title: string;
  desc: string;
}

export interface BotCopy {
  meta: {
    title: string;
    description: string;
  };
  nav: {
    features: string;
    security: string;
    music: string;
    platforms: string;
    steps: string;
    commands: string;
    faq: string;
    support: string;
    invite: string;
    dashboard: string;
    openMenu: string;
    closeMenu: string;
    language: string;
  };
  hero: {
    badge: string;
    titlePart1: string;
    titleHighlight: string;
    subtitle: string;
    addBtn: string;
    dashboardBtn: string;
    onlineLabel: string;
    highlights: string[];
  };
  security: {
    badge: string;
    titlePart1: string;
    titleHighlight: string;
    subtitle: string;
    filters: {
      title: string;
      desc: string;
      chips: {
        links: string;
        mentions: string;
        spoilers: string;
        invites: string;
      };
    };
    permissions: {
      title: string;
      desc: string;
    };
    antiNuke: {
      title: string;
      desc: string;
      scanning: string;
    };
    antiRaid: {
      title: string;
      desc: string;
      verified: string;
    };
    moreBtn: string;
  };
  music: {
    badge: string;
    titlePart1: string;
    titleHighlight: string;
    subtitle: string;
    filters: {
      title: string;
      desc: string;
      label8D: string;
      status: string;
    };
    queue: {
      title: string;
      desc: string;
      nowPlaying: string;
    };
    spotify: {
      title: string;
      desc: string;
      status: string;
    };
    moreBtn: string;
  };
  platforms: {
    badge: string;
    titlePart1: string;
    titleHighlight: string;
    subtitle: string;
    cards: {
      spotify: { name: string; desc: string; tag: string };
      lastfm: { name: string; desc: string; tag: string };
      soundcloud: { name: string; desc: string; tag: string };
      tiktok: { name: string; desc: string; tag: string };
      pinterest: { name: string; desc: string; tag: string };
      youtube: { name: string; desc: string; tag: string };
      twitch: { name: string; desc: string; tag: string };
    };
  };
  features: {
    badge: string;
    titlePart1: string;
    titleHighlight: string;
    subtitle: string;
    commandsDivider: {
      before: string;
      count: string;
      after: string;
    };
    allCommandsBtn: string;
    hideCommandsBtn: string;
    items: {
      search: BotFeatureItem;
      tts: BotFeatureItem;
      levels: BotFeatureItem;
      snipe: BotFeatureItem;
      giveaways: BotFeatureItem;
      games: BotFeatureItem;
      autoResponders: BotFeatureItem;
      bumpReminder: BotFeatureItem;
      counters: BotFeatureItem;
      reactionTriggers: BotFeatureItem;
      imageManipulation: BotFeatureItem;
      translation: BotFeatureItem;
      reminders?: BotFeatureItem;
      reactionRoles?: BotFeatureItem;
      lyrics?: BotFeatureItem;
    };
  };
  steps: {
    eyebrow: string;
    titlePart1: string;
    titleHighlight: string;
    items: Array<{ step: string; title: string; desc: string }>;
  };
  commands: {
    eyebrow: string;
    title: string;
    subtitle: string;
    search: string;
    all: string;
    copy: string;
    copied: string;
    empty: string;
  };
  faq: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: Array<{ q: string; a: string }>;
  };
  cta: {
    title: string;
    subtitle: string;
    addBtn: string;
    dashboardBtn: string;
  };
  footer: {
    tagline: string;
    botColTitle: string;
    legalColTitle: string;
    rightsReserved: string;
    dashboard: string;
    support: string;
    terms: string;
    privacy: string;
    cookies: string;
    legal: string;
    cookieSettings: string;
  };
}

export const BOT_COPY: Record<BotLang, BotCopy> = {
  fr: {
    meta: {
      title: "Etho — Le bot Discord tout-en-un pour ta communauté",
      description: "Modération chirurgicale, protection anti-raid, musique, pont vocal Spotify et catalogue complet de commandes fun. Tout pour ton serveur, sans superflu.",
    },
    nav: {
      features: "Fonctionnalités",
      security: "Sécurité",
      music: "Musique",
      platforms: "Plateformes",
      steps: "Prise en main",
      commands: "Commandes",
      faq: "FAQ",
      support: "Support",
      invite: "Ajouter Etho",
      dashboard: "Dashboard",
      openMenu: "Ouvrir le menu",
      closeMenu: "Fermer le menu",
      language: "Langue",
    },
    hero: {
      badge: "Le bot Discord tout-en-un",
      titlePart1: "Le bot Discord tout-en-un,",
      titleHighlight: "pensé pour ta communauté",
      subtitle: "Modération chirurgicale, protection anti-raid, musique haute fidélité, pont vocal Spotify et commandes fun interactives. Active ce dont tu as besoin et configure tout depuis un dashboard clair, sans superflu.",
      addBtn: "Ajouter le bot ↗",
      dashboardBtn: "Ouvrir le dashboard",
      onlineLabel: "En ligne 24/7",
      highlights: [
        "🛡️ Anti-Raid",
        "🎵 Pont vocal Spotify",
        "⚡ Commandes slash",
      ],
    },
    security: {
      badge: "SÉCURITÉ DU SERVEUR",
      titlePart1: "Modération et Sécurité",
      titleHighlight: "de premier ordre",
      subtitle: "Les meilleurs outils pour garder ta communauté saine, verrouillée et protégée.",
      filters: {
        title: "Filtres Automatisés",
        desc: "Garde tes salons textuels propres grâce au filtrage instantané.",
        chips: {
          links: "Liens",
          mentions: "Mass Mentions",
          spoilers: "Spoilers",
          invites: "Invitations",
        },
      },
      permissions: {
        title: "Sécurité des Permissions",
        desc: "Remet les permissions des rôles et salons modifiés et sanctionne l'auteur du changement.",
      },
      antiNuke: {
        title: "Anti-Nuke",
        desc: "Empêche les suppressions massives de salons ou de rôles avec des seuils d'alerte personnalisables.",
        scanning: "Analyse en direct",
      },
      antiRaid: {
        title: "Anti-Raid",
        desc: "Protège ton serveur contre les raids coordonnés avec le filtre d'âge de compte, le mode raid et le verrouillage d'urgence.",
        verified: "Identité vérifiée",
      },
      moreBtn: "20 commandes de sécurité",
    },
    music: {
      badge: "EXPÉRIENCE AUDIO",
      titlePart1: "Fonctionnalités musicales conçues",
      titleHighlight: "pour tous",
      subtitle: "Qualité audio supérieure et commandes complètes pour une expérience musicale incomparable.",
      filters: {
        title: "Paroles & Playlists",
        desc: "Affiche les paroles du titre en cours et sauvegarde tes playlists pour les relancer en une commande.",
        label8D: "Paroles",
        status: "ACTIF",
      },
      queue: {
        title: "File d'attente fluide",
        desc: "Écoutez titre après titre, sans interruption, toute la journée.",
        nowPlaying: "Lecture en cours",
      },
      spotify: {
        title: "Spotify",
        desc: "Entièrement intégré et pilotable directement avec Spotify.",
        status: "Synchronisé",
      },
      moreBtn: "45+ commandes musique",
    },
    platforms: {
      badge: "INTÉGRATIONS",
      titlePart1: "Intégrations avec tes",
      titleHighlight: "Plateformes préférées",
      subtitle: "Suis, écoute, recherche et diffuse tes médias depuis tes services préférés.",
      cards: {
        spotify: {
          name: "Spotify",
          desc: "Joue et contrôle ta musique en vocal, synchronise tes titres et diffuse en direct.",
          tag: "14+ commandes",
        },
        lastfm: {
          name: "Last.fm",
          desc: "Scrobbles en direct, morceaux récents, tops artistes, titres et albums, et comparaison de goûts.",
          tag: "10+ commandes",
        },
        soundcloud: {
          name: "SoundCloud",
          desc: "Colle un lien SoundCloud ou cherche un titre : Etho le joue en vocal.",
          tag: "Vocal direct",
        },
        tiktok: {
          name: "TikTok",
          desc: "Recherche des profils et affiche les vidéos directement dans Discord.",
          tag: "Profils & vidéos",
        },
        pinterest: {
          name: "Pinterest",
          desc: "Recherche d'épingles et de profils, avec un lien Google Lens.",
          tag: "Recherche Lens",
        },
        youtube: {
          name: "YouTube",
          desc: "Colle un lien ou une playlist YouTube : Etho retrouve les titres et les joue en vocal.",
          tag: "Liens & playlists",
        },
        twitch: {
          name: "Twitch",
          desc: "Alertes automatiques de streamers en direct et notifications personnalisées instantanées.",
          tag: "Alertes en direct",
        },
      },
    },
    features: {
      badge: "CATALOGUE",
      titlePart1: "D'innombrables fonctionnalités",
      titleHighlight: "en plus",
      subtitle: "Plus besoin d'empiler les bots : l'essentiel est déjà là.",
      commandsDivider: {
        before: "Plus de",
        count: "100",
        after: "commandes",
      },
      allCommandsBtn: "Toutes les commandes",
      hideCommandsBtn: "Masquer les commandes",
      items: {
        search: {
          title: "Recherche en ligne",
          desc: "Recherche d'images inversée, requêtes visuelles ou recherche en ligne pour n'importe quel résultat.",
        },
        tts: {
          title: "Assistant IA",
          desc: "Pose une question avec /ask ou fais résumer une discussion avec /summarize.",
        },
        levels: {
          title: "Système de niveaux",
          desc: "Système d'XP et de niveaux pour que tes membres montent en grade et suivent leur progression.",
        },
        snipe: {
          title: "Tickets d'assistance",
          desc: "Un système de tickets complet pour que ton staff réponde aux membres en privé.",
        },
        giveaways: {
          title: "Giveaways & Concours",
          desc: "Organise des tirages au sort rapides pour les membres de ton serveur.",
        },
        games: {
          title: "Casino & Mini-jeux",
          desc: "Blackjack, roulette, dés et jeu de comptage pour animer ton serveur.",
        },
        autoResponders: {
          title: "Tags",
          desc: "Des réponses réutilisables que ton équipe rappelle en une commande.",
        },
        bumpReminder: {
          title: "Rappels",
          desc: "Programme des rappels personnels avec /reminder.",
        },
        counters: {
          title: "Salons compteurs",
          desc: "Crée des salons compteurs qui affichent les statistiques du serveur en direct.",
        },
        reactionTriggers: {
          title: "Starboard",
          desc: "Les messages les plus appréciés mis en avant dans un salon dédié.",
        },
        imageManipulation: {
          title: "Images IA",
          desc: "Génère des images à partir d'une description avec /imagine.",
        },
        translation: {
          title: "Anniversaires & AFK",
          desc: "Souhaite les anniversaires automatiquement et signale ton absence avec /afk.",
        },
        reminders: {
          title: "Valorant",
          desc: "Lie ton Riot ID, publie tes récaps de parties et affiche ta carte avec /riot profil.",
        },
        reactionRoles: {
          title: "Sondages & suggestions",
          desc: "Lance des sondages avec /poll et recueille les idées des membres avec /suggest.",
        },
        lyrics: {
          title: "Économie",
          desc: "Monnaie du serveur, boutique, travail et paris avec /daily, /work et /shop.",
        },
      },
    },
    steps: {
      eyebrow: "PRISE EN MAIN",
      titlePart1: "Prêt en",
      titleHighlight: "trois étapes",
      items: [
        {
          step: "1",
          title: "Ajoute le bot",
          desc: "Invite Etho sur ton serveur en 1 clic avec les autorisations requises.",
        },
        {
          step: "2",
          title: "Configure depuis le Dashboard",
          desc: "Active uniquement les modules utiles à ta communauté sans toucher au code.",
        },
        {
          step: "3",
          title: "Profite",
          desc: "Ton serveur est surveillé, sécurisé et animé en continu 24h/24 sans interruption.",
        },
      ],
    },
    commands: {
      eyebrow: "COMMANDES",
      title: "Catalogue des Commandes",
      subtitle: "Explore toutes les commandes prêtes à l'emploi.",
      search: "Rechercher une commande...",
      all: "Toutes",
      copy: "Copier",
      copied: "Copié !",
      empty: "Aucune commande ne correspond à ta recherche.",
    },
    faq: {
      eyebrow: "QUESTIONS FRÉQUENTES",
      title: "Tout ce que tu dois savoir",
      subtitle: "Des réponses transparentes et directes sur le fonctionnement d'Etho.",
      items: [
        {
          q: "Etho est-il gratuit ?",
          a: "Oui. L'ensemble des fonctionnalités clés (modération, anti-raid, musique, spotify, commandes fun et dashboard complet) est totalement accessible sans abonnement obligatoire.",
        },
        {
          q: "Comment fonctionne la protection contre les raids ?",
          a: "Quand les protections sont activées, Etho surveille les arrivées, les mentions de masse et les modifications de salons ou de rôles. Au-delà du seuil que tu choisis, il sanctionne l'auteur et remet ce qui a été modifié. Le mode raid et le verrouillage du serveur restent à une commande.",
        },
        {
          q: "Comment fonctionne le pont vocal Spotify (/spotify vc) ?",
          a: "Rejoins un salon vocal Discord et lance ta musique dans ton application Spotify. La commande /spotify vc fait rejoindre Etho à ton salon et diffuse instantanément ta piste en direct.",
        },
        {
          q: "Qu'est-ce que le Bouclier Owner ?",
          a: "C'est une barrière exclusive réservée au propriétaire du serveur : même en cas de prise de contrôle d'un rôle d'administration par un attaquant, Etho annule toute révocation de tes permissions et te restaure immédiatement.",
        },
        {
          q: "Mes données sont-elles conservées en sécurité ?",
          a: "Absolument. Aucune conversation privée n'est enregistrée ni partagée. Seules les configurations nécessaires au bon fonctionnement de tes salons et modules sont stockées, et tout est supprimé quand Etho quitte ton serveur.",
        },
      ],
    },
    cta: {
      title: "Prêt à transformer ton serveur Discord ?",
      subtitle: "Ajoute Etho à ton serveur pour gérer sécurité, musique et animation au même endroit.",
      addBtn: "Ajouter le bot ↗",
      dashboardBtn: "Ouvrir le dashboard",
    },
    footer: {
      tagline: "Le bot Discord tout-en-un pour ta communauté",
      botColTitle: "Bot",
      legalColTitle: "Légal",
      rightsReserved: "Tous droits réservés.",
      dashboard: "Dashboard",
      support: "Support Discord",
      terms: "Conditions d'utilisation",
      privacy: "Confidentialité",
      cookies: "Cookies",
      legal: "Mentions légales",
      cookieSettings: "Gérer les cookies",
    },
  },

  en: {
    meta: {
      title: "Etho — The All-in-One Discord Bot for Your Community",
      description: "Surgical anti-raid protection, instant moderation, music, Spotify voice bridge, and fun interactive commands. Everything your server needs without fluff.",
    },
    nav: {
      features: "Features",
      security: "Security",
      music: "Music",
      platforms: "Platforms",
      steps: "Getting Started",
      commands: "Commands",
      faq: "FAQ",
      support: "Support",
      invite: "Add Etho",
      dashboard: "Dashboard",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      language: "Language",
    },
    hero: {
      badge: "The all-in-one Discord bot",
      titlePart1: "The all-in-one Discord bot,",
      titleHighlight: "built for your community",
      subtitle: "Surgical anti-raid defense, instant moderation, high-fidelity music, Spotify voice bridge, and fun interactive commands. Enable what you need and configure everything from a clean dashboard.",
      addBtn: "Add to Discord ↗",
      dashboardBtn: "Open Dashboard",
      onlineLabel: "Online 24/7",
      highlights: [
        "🛡️ Anti-Raid",
        "🎵 Spotify Voice Bridge",
        "⚡ Slash commands",
      ],
    },
    security: {
      badge: "SERVER DEFENSE",
      titlePart1: "Premium Moderation",
      titleHighlight: "and Security",
      subtitle: "We provide you with the best tools, to keep your community clean and secure.",
      filters: {
        title: "Automated Filters",
        desc: "Keep any chat clean with our many automated filtering options.",
        chips: {
          links: "Links",
          mentions: "Mass Mentions",
          spoilers: "Spoilers",
          invites: "Invites",
        },
      },
      permissions: {
        title: "Permission Security",
        desc: "Restores the permissions of edited roles and channels and punishes whoever changed them.",
      },
      antiNuke: {
        title: "Anti-Nuke",
        desc: "Easily prevent your server from malicious attacks and griefing, with a customizable threshold set by you.",
        scanning: "Real-time sweep",
      },
      antiRaid: {
        title: "Anti-Raid",
        desc: "Protect your server against coordinated raids with the account age filter, raid mode and emergency lockdown.",
        verified: "Identity verified",
      },
      moreBtn: "20 security commands",
    },
    music: {
      badge: "AUDIO EXPERIENCE",
      titlePart1: "Music features built",
      titleHighlight: "For Everyone",
      subtitle: "Premium audio quality and commands for a superior music experience.",
      filters: {
        title: "Lyrics & Playlists",
        desc: "Show the lyrics of the current track and save playlists to replay them with one command.",
        label8D: "Lyrics",
        status: "ACTIVE",
      },
      queue: {
        title: "Queue",
        desc: "Listen to music after music, uninterrupted, all day.",
        nowPlaying: "Now Playing",
      },
      spotify: {
        title: "Spotify",
        desc: "Fully integrated and capable, with Spotify.",
        status: "Synced",
      },
      moreBtn: "45+ music commands",
    },
    platforms: {
      badge: "PLATFORMS",
      titlePart1: "Integrations with your",
      titleHighlight: "favorite Platforms",
      subtitle: "Effortlessly track, view, search, play, notify updates and more from many platforms.",
      cards: {
        spotify: {
          name: "Spotify",
          desc: "Play, Queue, Control your Music, Listen in any Voice Channel, and 14+ more.",
          tag: "14+ commands",
        },
        lastfm: {
          name: "Last.fm",
          desc: "Live scrobbles, recent tracks, top artists, tracks and albums, and taste comparison.",
          tag: "10+ commands",
        },
        soundcloud: {
          name: "SoundCloud",
          desc: "Paste a SoundCloud link or search a track: Etho plays it in voice.",
          tag: "Voice playback",
        },
        tiktok: {
          name: "TikTok",
          desc: "Search profiles and show videos right inside Discord.",
          tag: "Profiles & videos",
        },
        pinterest: {
          name: "Pinterest",
          desc: "Search pins and profiles, with a Google Lens link.",
          tag: "Lens Search",
        },
        youtube: {
          name: "YouTube",
          desc: "Paste a YouTube link or playlist: Etho finds the tracks and plays them in voice.",
          tag: "Links & playlists",
        },
        twitch: {
          name: "Twitch",
          desc: "Real-time streamer alerts, notifications and live broadcast tracking.",
          tag: "Live Alerts",
        },
      },
    },
    features: {
      badge: "FEATURES",
      titlePart1: "Countless more",
      titleHighlight: "Features",
      subtitle: "Never worry about needing another bot for anything else, we've got all your needs covered.",
      commandsDivider: {
        before: "Over",
        count: "100",
        after: "commands",
      },
      allCommandsBtn: "All Commands",
      hideCommandsBtn: "Hide Commands",
      items: {
        search: {
          title: "Browser Searching",
          desc: "Reverse search images, query images or search online for any website result.",
        },
        tts: {
          title: "AI Assistant",
          desc: "Ask anything with /ask or summarize a conversation with /summarize.",
        },
        levels: {
          title: "Levels",
          desc: "Leveling system for the users in your server to level up and track experience.",
        },
        snipe: {
          title: "Support Tickets",
          desc: "A full ticket system so your staff can help members privately.",
        },
        giveaways: {
          title: "Giveaways",
          desc: "Host giveaways fast and easily for your server's members.",
        },
        games: {
          title: "Casino & Mini-games",
          desc: "Blackjack, roulette, dice and a counting game to keep your server lively.",
        },
        autoResponders: {
          title: "Tags",
          desc: "Reusable replies your team can recall with one command.",
        },
        bumpReminder: {
          title: "Reminders",
          desc: "Schedule personal reminders with /reminder.",
        },
        counters: {
          title: "Counters",
          desc: "Create counter channels for simple server statistics.",
        },
        reactionTriggers: {
          title: "Starboard",
          desc: "Highlight the most loved messages in a dedicated channel.",
        },
        imageManipulation: {
          title: "AI Images",
          desc: "Generate images from a description with /imagine.",
        },
        translation: {
          title: "Birthdays & AFK",
          desc: "Celebrate birthdays automatically and set your away status with /afk.",
        },
        reminders: {
          title: "Valorant",
          desc: "Link your Riot ID, post your match recaps and show your card with /riot profil.",
        },
        reactionRoles: {
          title: "Polls & suggestions",
          desc: "Run polls with /poll and collect member ideas with /suggest.",
        },
        lyrics: {
          title: "Economy",
          desc: "Server currency, shop, jobs and bets with /daily, /work and /shop.",
        },
      },
    },
    steps: {
      eyebrow: "GETTING STARTED",
      titlePart1: "Ready in",
      titleHighlight: "three steps",
      items: [
        {
          step: "1",
          title: "Add the bot",
          desc: "Invite Etho to your server in 1 click with recommended permissions.",
        },
        {
          step: "2",
          title: "Configure via Dashboard",
          desc: "Select only the features and protections your community needs from the dashboard.",
        },
        {
          step: "3",
          title: "Enjoy",
          desc: "Your server is monitored, protected, and animated around the clock.",
        },
      ],
    },
    commands: {
      eyebrow: "COMMANDS",
      title: "Complete Command Catalog",
      subtitle: "Browse every interactive slash command available on Etho.",
      search: "Search commands...",
      all: "All",
      copy: "Copy",
      copied: "Copied!",
      empty: "No command matches your search.",
    },
    faq: {
      eyebrow: "FREQUENTLY ASKED QUESTIONS",
      title: "Everything you need to know",
      subtitle: "Clear and straightforward answers about how Etho works.",
      items: [
        {
          q: "Is Etho free to use?",
          a: "Yes. Core functionalities including anti-raid protection, moderation, music, Spotify bridge, fun commands, and the dashboard are 100% free.",
        },
        {
          q: "How does the anti-raid system work?",
          a: "When protections are enabled, Etho watches joins, mass mentions and changes to channels or roles. Past the threshold you choose, it punishes the author and restores what was changed. Raid mode and server lockdown are one command away.",
        },
        {
          q: "How does the Spotify voice bridge work (/spotify vc)?",
          a: "Join any Discord voice channel and play music in your Spotify app. Typing /spotify vc summons Etho to your channel to stream your track live.",
        },
        {
          q: "What is the Owner Shield?",
          a: "It is an exclusive safeguard for server owners: if a rogue administrator attempts to strip your permissions or kick you, Etho blocks the attack and restores your roles immediately.",
        },
        {
          q: "Is my server data safe?",
          a: "Yes. Private messages are never stored. Only the configuration needed for your modules is stored, and it is wiped when Etho leaves your server.",
        },
      ],
    },
    cta: {
      title: "Ready to elevate your Discord server?",
      subtitle: "Add Etho to your server to handle security, music, and fun in one place.",
      addBtn: "Add to Discord ↗",
      dashboardBtn: "Open Dashboard",
    },
    footer: {
      tagline: "The all-in-one Discord bot for your community",
      botColTitle: "Bot",
      legalColTitle: "Legal",
      rightsReserved: "All rights reserved.",
      dashboard: "Dashboard",
      support: "Support Server",
      terms: "Terms of Service",
      privacy: "Privacy Policy",
      cookies: "Cookies",
      legal: "Legal Notice",
      cookieSettings: "Cookie Settings",
    },
  },

  es: {
    meta: {
      title: "Etho — El bot de Discord todo en uno para tu comunidad",
      description: "Protección anti-raid quirúrgica, moderación instantánea, música, puente de voz de Spotify y comandos divertidos e interactivos. Todo lo que tu servidor necesita.",
    },
    nav: {
      features: "Funcionalidades",
      security: "Seguridad",
      music: "Música",
      platforms: "Plataformas",
      steps: "Primeros Pasos",
      commands: "Comandos",
      faq: "Preguntas",
      support: "Soporte",
      invite: "Añadir Etho",
      dashboard: "Panel",
      openMenu: "Abrir menú",
      closeMenu: "Cerrar menú",
      language: "Idioma",
    },
    hero: {
      badge: "El bot de Discord todo en uno",
      titlePart1: "El bot de Discord todo en uno,",
      titleHighlight: "pensado para tu comunidad",
      subtitle: "Defensa anti-raid quirúrgica, moderación inmediata, música, puente de voz de Spotify y comandos divertidos e interactivos. Activa lo que necesites desde un panel claro y sin complicaciones.",
      addBtn: "Añadir el bot ↗",
      dashboardBtn: "Abrir el panel",
      onlineLabel: "En línea 24/7",
      highlights: [
        "🛡️ Anti-Raid",
        "🎵 Puente de voz Spotify",
        "⚡ Comandos slash",
      ],
    },
    security: {
      badge: "DEFENSA DEL SERVIDOR",
      titlePart1: "Moderación y Seguridad",
      titleHighlight: "de primer nivel",
      subtitle: "Las mejores herramientas para mantener tu comunidad limpia, protegida y segura.",
      filters: {
        title: "Filtros Automáticos",
        desc: "Mantén limpio cualquier chat con nuestras opciones de filtrado automatizado.",
        chips: {
          links: "Enlaces",
          mentions: "Menciones",
          spoilers: "Spoilers",
          invites: "Invitaciones",
        },
      },
      permissions: {
        title: "Seguridad de Permisos",
        desc: "Restaura los permisos de los roles y canales modificados y sanciona al autor del cambio.",
      },
      antiNuke: {
        title: "Anti-Nuke",
        desc: "Evita ataques destructivos en tu servidor con umbrales de alerta totalmente personalizables.",
        scanning: "Escaneo en vivo",
      },
      antiRaid: {
        title: "Anti-Raid",
        desc: "Protege tu servidor contra raids coordinados con el filtro de antigüedad de cuenta, el modo raid y el bloqueo de emergencia.",
        verified: "Identidad verificada",
      },
      moreBtn: "20 comandos de seguridad",
    },
    music: {
      badge: "EXPERIENCIA DE AUDIO",
      titlePart1: "Funciones musicales creadas",
      titleHighlight: "para todos",
      subtitle: "Calidad de audio premium y comandos completos para una experiencia musical superior.",
      filters: {
        title: "Letras y playlists",
        desc: "Muestra la letra de la canción actual y guarda playlists para volver a lanzarlas con un comando.",
        label8D: "Letras",
        status: "ACTIVO",
      },
      queue: {
        title: "Cola de reproducción",
        desc: "Escucha canción tras canción, sin interrupciones, todo el día.",
        nowPlaying: "Reproduciendo",
      },
      spotify: {
        title: "Spotify",
        desc: "Totalmente integrado y capaz con Spotify.",
        status: "Sincronizado",
      },
      moreBtn: "45+ comandos de música",
    },
    platforms: {
      badge: "PLATAFORMAS",
      titlePart1: "Integraciones con tus",
      titleHighlight: "Plataformas favoritas",
      subtitle: "Sigue, escucha, busca y transmite en vivo desde tus servicios favoritos con total facilidad.",
      cards: {
        spotify: {
          name: "Spotify",
          desc: "Reproduce, gestiona la cola, transmite en canales de voz y comparte tus canciones favoritas.",
          tag: "14+ comandos",
        },
        lastfm: {
          name: "Last.fm",
          desc: "Scrobbles en directo, canciones recientes, top de artistas, canciones y álbumes, y comparación de gustos.",
          tag: "10+ comandos",
        },
        soundcloud: {
          name: "SoundCloud",
          desc: "Pega un enlace de SoundCloud o busca una canción: Etho la reproduce en voz.",
          tag: "Voz directa",
        },
        tiktok: {
          name: "TikTok",
          desc: "Busca perfiles y muestra los vídeos directamente en Discord.",
          tag: "Perfiles y vídeos",
        },
        pinterest: {
          name: "Pinterest",
          desc: "Busca pines y perfiles, con un enlace de Google Lens.",
          tag: "Búsqueda Lens",
        },
        youtube: {
          name: "YouTube",
          desc: "Pega un enlace o una playlist de YouTube: Etho encuentra las canciones y las reproduce en voz.",
          tag: "Enlaces y playlists",
        },
        twitch: {
          name: "Twitch",
          desc: "Alertas en tiempo real de directos de streamers y notificaciones automáticas.",
          tag: "Directos 0s",
        },
      },
    },
    features: {
      badge: "CATÁLOGO",
      titlePart1: "Innumerables funciones",
      titleHighlight: "adicionales",
      subtitle: "No te preocupes por necesitar otro bot para nada más, cubrimos todas tus necesidades.",
      commandsDivider: {
        before: "Más de",
        count: "100",
        after: "comandos",
      },
      allCommandsBtn: "Todos los comandos",
      hideCommandsBtn: "Ocultar comandos",
      items: {
        search: {
          title: "Búsqueda web",
          desc: "Búsqueda inversa de imágenes, consultas visuales o búsqueda en la web para cualquier resultado.",
        },
        tts: {
          title: "Asistente IA",
          desc: "Pregunta lo que quieras con /ask o resume una conversación con /summarize.",
        },
        levels: {
          title: "Niveles y XP",
          desc: "Sistema de niveles para que los miembros de tu servidor suban de nivel y sigan su experiencia.",
        },
        snipe: {
          title: "Tickets de soporte",
          desc: "Un sistema de tickets completo para que tu staff ayude a los miembros en privado.",
        },
        giveaways: {
          title: "Sorteos",
          desc: "Organiza sorteos rápidos y fáciles para los miembros de tu servidor.",
        },
        games: {
          title: "Casino y minijuegos",
          desc: "Blackjack, ruleta, dados y juego de conteo para animar tu servidor.",
        },
        autoResponders: {
          title: "Tags",
          desc: "Respuestas reutilizables que tu equipo recupera con un comando.",
        },
        bumpReminder: {
          title: "Recordatorios",
          desc: "Programa recordatorios personales con /reminder.",
        },
        counters: {
          title: "Canales contadores",
          desc: "Crea canales contadores para estadísticas simples de tu servidor.",
        },
        reactionTriggers: {
          title: "Starboard",
          desc: "Destaca los mensajes más populares en un canal dedicado.",
        },
        imageManipulation: {
          title: "Imágenes IA",
          desc: "Genera imágenes a partir de una descripción con /imagine.",
        },
        translation: {
          title: "Cumpleaños y AFK",
          desc: "Felicita cumpleaños automáticamente e indica tu ausencia con /afk.",
        },
        reminders: {
          title: "Valorant",
          desc: "Vincula tu Riot ID, publica los resúmenes de tus partidas y muestra tu tarjeta con /riot profil.",
        },
        reactionRoles: {
          title: "Encuestas y sugerencias",
          desc: "Lanza encuestas con /poll y recoge las ideas de los miembros con /suggest.",
        },
        lyrics: {
          title: "Economía",
          desc: "Moneda del servidor, tienda, trabajos y apuestas con /daily, /work y /shop.",
        },
      },
    },
    steps: {
      eyebrow: "PRIMEROS PASOS",
      titlePart1: "Listo en",
      titleHighlight: "tres pasos",
      items: [
        {
          step: "1",
          title: "Añade el bot",
          desc: "Invita a Etho a tu servidor en un clic con los permisos necesarios.",
        },
        {
          step: "2",
          title: "Configura desde el Panel",
          desc: "Activa únicamente los módulos que tu comunidad realmente necesita.",
        },
        {
          step: "3",
          title: "Disfruta",
          desc: "Tu servidor está protegido, moderado y animado las 24 horas del día.",
        },
      ],
    },
    commands: {
      eyebrow: "COMANDOS",
      title: "Catálogo de Comandos",
      subtitle: "Explora la lista completa de comandos interactivos disponibles.",
      search: "Buscar comando...",
      all: "Todos",
      copy: "Copiar",
      copied: "¡Copiado!",
      empty: "Ningún comando coincide con tu búsqueda.",
    },
    faq: {
      eyebrow: "PREGUNTAS FRECUENTES",
      title: "Todo lo que necesitas saber",
      subtitle: "Respuestas claras sobre el funcionamiento de Etho.",
      items: [
        {
          q: "¿Etho es gratuito?",
          a: "Sí. Las funciones esenciales como anti-raid, moderación, música, Spotify y comandos divertidos son 100% gratuitas.",
        },
        {
          q: "¿Cómo funciona la protección anti-raid?",
          a: "Cuando las protecciones están activadas, Etho vigila las llegadas, las menciones masivas y los cambios en canales o roles. Al superar el umbral que elijas, sanciona al autor y restaura lo modificado. El modo raid y el bloqueo del servidor están a un comando.",
        },
        {
          q: "¿Cómo funciona el puente de voz de Spotify (/spotify vc)?",
          a: "Únete a un canal de voz y pon tu música en Spotify. Al escribir /spotify vc, Etho entra en la llamada y transmite tu música sincronizada.",
        },
        {
          q: "¿Qué es el Escudo Owner?",
          a: "Es una defensa exclusiva para el dueño del servidor: si un administrador intenta quitarte permisos, Etho bloquea el ataque y te restaura.",
        },
        {
          q: "¿Están seguros los datos de mi servidor?",
          a: "Totalmente. No se registran mensajes privados y solo se guardan las configuraciones necesarias, que se borran cuando Etho sale de tu servidor.",
        },
      ],
    },
    cta: {
      title: "¿Listo para transformar tu servidor de Discord?",
      subtitle: "Añade Etho a tu servidor para gestionar seguridad, música y entretenimiento en un solo lugar.",
      addBtn: "Añadir el bot ↗",
      dashboardBtn: "Abrir el panel",
    },
    footer: {
      tagline: "El bot de Discord todo en uno para tu comunidad",
      botColTitle: "Bot",
      legalColTitle: "Legal",
      rightsReserved: "Todos los derechos reservados.",
      dashboard: "Panel",
      support: "Servidor de Soporte",
      terms: "Términos de Servicio",
      privacy: "Política de Privacidad",
      cookies: "Cookies",
      legal: "Aviso Legal",
      cookieSettings: "Configuración de cookies",
    },
  },

  de: {
    meta: {
      title: "Etho — Der All-in-One Discord-Bot für deine Community",
      description: "Präziser Anti-Raid-Schutz, sofortige Moderation, Musik, Spotify-Voice-Bridge und interaktive Fun-Befehle. Alles, was dein Server braucht.",
    },
    nav: {
      features: "Funktionen",
      security: "Sicherheit",
      music: "Musik",
      platforms: "Plattformen",
      steps: "Erste Schritte",
      commands: "Befehle",
      faq: "FAQ",
      support: "Support",
      invite: "Etho hinzufügen",
      dashboard: "Dashboard",
      openMenu: "Menü öffnen",
      closeMenu: "Menü schließen",
      language: "Sprache",
    },
    hero: {
      badge: "Der All-in-One Discord-Bot",
      titlePart1: "Der All-in-One Discord-Bot,",
      titleHighlight: "gebaut für deine Community",
      subtitle: "Chirurgischer Anti-Raid-Schutz, blitzschnelle Moderation, Musik, Spotify-Voice-Bridge und interaktive Fun-Befehle. Aktiviere, was du brauchst, und passe alles im Dashboard an.",
      addBtn: "Bot hinzufügen ↗",
      dashboardBtn: "Dashboard öffnen",
      onlineLabel: "Online 24/7",
      highlights: [
        "🛡️ Anti-Raid",
        "🎵 Spotify Voice-Bridge",
        "⚡ Slash-Befehle",
      ],
    },
    security: {
      badge: "SERVER-SCHUTZ",
      titlePart1: "Erstklassige Moderation",
      titleHighlight: "und Sicherheit",
      subtitle: "Die besten Werkzeuge, um deine Community sauber, verriegelt und geschützt zu halten.",
      filters: {
        title: "Automatisierte Filter",
        desc: "Halte jeden Textkanal mit flexiblen Filteroptionen sauber.",
        chips: {
          links: "Links",
          mentions: "Mass-Mentions",
          spoilers: "Spoiler",
          invites: "Einladungen",
        },
      },
      permissions: {
        title: "Rechte-Sicherheit",
        desc: "Stellt die Berechtigungen geänderter Rollen und Kanäle wieder her und bestraft den Verursacher.",
      },
      antiNuke: {
        title: "Anti-Nuke",
        desc: "Verhindere Server-Zerstörungen mit anpassbaren Schwellenwerten für Rollen und Kanäle.",
        scanning: "Echtzeit-Scan",
      },
      antiRaid: {
        title: "Anti-Raid",
        desc: "Schützt deinen Server vor koordinierten Raids mit Kontoalter-Filter, Raid-Modus und Notfall-Sperre.",
        verified: "Verifiziert",
      },
      moreBtn: "20 Sicherheitsbefehle",
    },
    music: {
      badge: "AUDIO-ERLEBNIS",
      titlePart1: "Musikfunktionen gebaut",
      titleHighlight: "für jeden",
      subtitle: "Erstklassige Audioqualität und Befehle für ein herausragendes Musikerlebnis.",
      filters: {
        title: "Songtexte & Playlists",
        desc: "Zeigt den Songtext des aktuellen Titels und speichert Playlists, die du mit einem Befehl startest.",
        label8D: "Songtext",
        status: "AKTIV",
      },
      queue: {
        title: "Warteschlange",
        desc: "Höre Track für Track, ohne Unterbrechung, den ganzen Tag.",
        nowPlaying: "Aktuelle Wiedergabe",
      },
      spotify: {
        title: "Spotify",
        desc: "Vollständig integriert und steuerbar mit Spotify.",
        status: "Synchronisiert",
      },
      moreBtn: "45+ Musikbefehle",
    },
    platforms: {
      badge: "PLATTFORMEN",
      titlePart1: "Integrationen mit deinen",
      titleHighlight: "Lieblingsplattformen",
      subtitle: "Tracke, höre, suche und streame Live-Medien von all deinen bevorzugten Diensten.",
      cards: {
        spotify: {
          name: "Spotify",
          desc: "Spiele, steuere deine Musik im Sprachkanal, verwalte die Queue und teile Songs.",
          tag: "14+ Befehle",
        },
        lastfm: {
          name: "Last.fm",
          desc: "Live-Scrobbles, letzte Titel, Top-Künstler, -Titel und -Alben sowie Geschmacksvergleich.",
          tag: "10+ Befehle",
        },
        soundcloud: {
          name: "SoundCloud",
          desc: "Füge einen SoundCloud-Link ein oder suche einen Titel: Etho spielt ihn im Sprachkanal.",
          tag: "Direkt im Voice",
        },
        tiktok: {
          name: "TikTok",
          desc: "Profile suchen und Videos direkt in Discord anzeigen.",
          tag: "Profile & Videos",
        },
        pinterest: {
          name: "Pinterest",
          desc: "Pins und Profile suchen, mit einem Google-Lens-Link.",
          tag: "Lens-Suche",
        },
        youtube: {
          name: "YouTube",
          desc: "Füge einen YouTube-Link oder eine Playlist ein: Etho findet die Titel und spielt sie im Sprachkanal.",
          tag: "Links & Playlists",
        },
        twitch: {
          name: "Twitch",
          desc: "Echtzeit-Streamer-Benachrichtigungen und automatische Live-Meldungen.",
          tag: "Live-Alerts",
        },
      },
    },
    features: {
      badge: "FUNKTIONEN",
      titlePart1: "Zahllose weitere",
      titleHighlight: "Funktionen",
      subtitle: "Keine Sorge mehr, jemals einen anderen Bot zu benötigen – wir decken alle deine Bedürfnisse ab.",
      commandsDivider: {
        before: "Über",
        count: "100",
        after: "Befehle",
      },
      allCommandsBtn: "Alle Befehle",
      hideCommandsBtn: "Befehle ausblenden",
      items: {
        search: {
          title: "Browser-Suche",
          desc: "Rückwärtssuche von Bildern, Bildabfragen oder Online-Suche nach jedem Website-Ergebnis.",
        },
        tts: {
          title: "KI-Assistent",
          desc: "Stelle Fragen mit /ask oder fasse Unterhaltungen mit /summarize zusammen.",
        },
        levels: {
          title: "Level-System",
          desc: "Levelsystem für Servermitglieder zum Aufsteigen und Verfolgen von Erfahrung.",
        },
        snipe: {
          title: "Support-Tickets",
          desc: "Ein vollständiges Ticketsystem, damit dein Team Mitgliedern privat hilft.",
        },
        giveaways: {
          title: "Giveaways",
          desc: "Veranstalte Giveaways schnell und einfach für deine Servermitglieder.",
        },
        games: {
          title: "Casino & Minispiele",
          desc: "Blackjack, Roulette, Würfel und ein Zählspiel für deinen Server.",
        },
        autoResponders: {
          title: "Tags",
          desc: "Wiederverwendbare Antworten, die dein Team mit einem Befehl abruft.",
        },
        bumpReminder: {
          title: "Erinnerungen",
          desc: "Plane persönliche Erinnerungen mit /reminder.",
        },
        counters: {
          title: "Zähler-Kanäle",
          desc: "Erstelle Zähler-Kanäle für einfache Serverstatistiken.",
        },
        reactionTriggers: {
          title: "Starboard",
          desc: "Die beliebtesten Nachrichten in einem eigenen Kanal hervorheben.",
        },
        imageManipulation: {
          title: "KI-Bilder",
          desc: "Erzeuge Bilder aus einer Beschreibung mit /imagine.",
        },
        translation: {
          title: "Geburtstage & AFK",
          desc: "Gratuliere automatisch zum Geburtstag und melde dich mit /afk ab.",
        },
        reminders: {
          title: "Valorant",
          desc: "Verknüpfe deine Riot ID, poste Match-Zusammenfassungen und zeige deine Karte mit /riot profil.",
        },
        reactionRoles: {
          title: "Umfragen & Vorschläge",
          desc: "Starte Umfragen mit /poll und sammle Ideen der Mitglieder mit /suggest.",
        },
        lyrics: {
          title: "Wirtschaft",
          desc: "Server-Währung, Shop, Jobs und Wetten mit /daily, /work und /shop.",
        },
      },
    },
    steps: {
      eyebrow: "ERSTE SCHRITTE",
      titlePart1: "In drei Schritten",
      titleHighlight: "startklar",
      items: [
        {
          step: "1",
          title: "Bot hinzufügen",
          desc: "Lade Etho mit einem Klick und den erforderlichen Berechtigungen auf deinen Server ein.",
        },
        {
          step: "2",
          title: "Im Dashboard konfigurieren",
          desc: "Wähle im Dashboard genau die Module aus, die deine Community wirklich braucht.",
        },
        {
          step: "3",
          title: "Genießen",
          desc: "Dein Server ist rund um die Uhr geschützt, moderiert und belebt.",
        },
      ],
    },
    commands: {
      eyebrow: "BEFEHLE",
      title: "Befehlskatalog",
      subtitle: "Erkunde alle interaktiven Slash-Befehle, die auf Etho bereitstehen.",
      search: "Befehl suchen...",
      all: "Alle",
      copy: "Kopieren",
      copied: "Kopiert!",
      empty: "Kein Befehl passt zu deiner Suche.",
    },
    faq: {
      eyebrow: "HÄUFIG GESTELLTE FRAGEN",
      title: "Alles, was du wissen musst",
      subtitle: "Klare und transparente Antworten zu Etho.",
      items: [
        {
          q: "Ist Etho kostenlos?",
          a: "Ja. Alle Kernfunktionen wie Anti-Raid-Schutz, Moderation, Musik, Spotify-Bridge und Fun-Befehle sind 100% kostenlos.",
        },
        {
          q: "Wie funktioniert der Anti-Raid-Schutz?",
          a: "Wenn die Schutzfunktionen aktiv sind, überwacht Etho Beitritte, Massenerwähnungen und Änderungen an Kanälen oder Rollen. Ab dem gewählten Schwellenwert bestraft er den Verursacher und stellt das Geänderte wieder her. Raid-Modus und Serversperre sind nur einen Befehl entfernt.",
        },
        {
          q: "Wie funktioniert die Spotify-Voice-Bridge (/spotify vc)?",
          a: "Gehe in einen Sprachkanal und starte Musik auf Spotify. /spotify vc lässt Etho beitreten und überträgt deinen Track synchron.",
        },
        {
          q: "Was ist das Owner-Schild?",
          a: "Ein exklusiver Schutz für den Serverbesitzer: Selbst wenn Administrator-Rechte missbraucht werden, stellt Etho deine Rechte sofort wieder her.",
        },
        {
          q: "Sind meine Serverdaten sicher?",
          a: "Ja. Private Nachrichten werden niemals gespeichert. Nur die nötigen Modulkonfigurationen werden gespeichert und beim Verlassen deines Servers gelöscht.",
        },
      ],
    },
    cta: {
      title: "Bereit, deinen Discord-Server aufzuwerten?",
      subtitle: "Füge Etho deinem Server hinzu, um Sicherheit, Musik und Animation an einem Ort zu verwalten.",
      addBtn: "Bot hinzufügen ↗",
      dashboardBtn: "Dashboard öffnen",
    },
    footer: {
      tagline: "Der All-in-One Discord-Bot für deine Community",
      botColTitle: "Bot",
      legalColTitle: "Legal",
      rightsReserved: "Alle Rechte vorbehalten.",
      dashboard: "Dashboard",
      support: "Support-Server",
      terms: "Nutzungsbedingungen",
      privacy: "Datenschutzerklärung",
      cookies: "Cookies",
      legal: "Impressum",
      cookieSettings: "Cookie-Einstellungen",
    },
  },
};

export const BOT_LANG_KEY = "ethone-bot-lang";

export function detectBotLang(): BotLang {
  try {
    const saved = localStorage.getItem(BOT_LANG_KEY);
    if (saved && (BOT_LANGS as readonly string[]).includes(saved)) return saved as BotLang;
  } catch {}
  const nav = (typeof navigator !== "undefined" ? navigator.languages?.[0] || navigator.language : "") || "";
  const short = nav.slice(0, 2).toLowerCase();
  return (BOT_LANGS as readonly string[]).includes(short) ? (short as BotLang) : "fr";
}
