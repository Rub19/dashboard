export type Release = { version: string; date: string; title: string; items: string[] };

export const NEWS: Release[] = [
  {
    version: "2.1.0",
    date: "2026-12-31",
    title: "Formulaires, réponses automatiques et appels sur le site",
    items: [
      "Formulaires : couleur, choix unique, cases, liste déroulante et oui ou non, à régler dans la console.",
      "Nouveau module Réponses automatiques, éteint par défaut, avec un délai par membre.",
      "Page web pour faire appel d'une sanction, avec la connexion Discord.",
      "`/music jam` lance une soirée d'écoute avec tes titres : Last.fm, favoris et historique du serveur.",
      "Le journal note l'ordre des salons et des rôles.",
      "Les salons que le bot ne peut pas voir ne sont plus listés ni recréés par les sauvegardes.",
      "Les fichiers musique vont jusqu'à 20 Mo.",
      "Les rôles requis d'un formulaire sont maintenant bien reconnus.",
    ],
  },
  {
    version: "2.0.0",
    date: "2026-12-31",
    title: "Etho refait de fond en comble",
    items: [
      "Un lecteur musique complet s’ouvre dans le salon vocal : recherche, file, paroles mot par mot, filtres et duels.",
      "Les paroles défilent aussi en direct dans le salon, sous le lecteur.",
      "Un éditeur de messages public : clique pour modifier, copie le script ou partage le lien, sans compte.",
      "`/message` envoie, modifie ou copie un message créé dans l’éditeur.",
      "`/apparence` change l’avatar, la bannière et la bio du bot sur ton serveur.",
      "19 nouveaux modules, tous éteints par défaut : salon piège, quarantaine, confessions, jeux, liste de tâches et d’autres.",
      "Site, console et messages du bot partagent le même style.",
    ],
  },
  {
    version: "1.99.0",
    date: "2026-12-09",
    title: "Documentation en quatre langues",
    items: ["Guides, commandes, protections et recherche existent en français, anglais, espagnol et allemand.", "Le bot connaît la traduction de ses 50 protections et des permissions Discord."],
  },
  {
    version: "1.98.0",
    date: "2026-12-09",
    title: "Nouvelle documentation",
    items: ["Les guides sont rangés par thème et commencent par les gestes d’urgence en cas d’attaque.", "Une seule recherche trouve un guide, une commande ou une protection."],
  },
  {
    version: "1.97.0",
    date: "2026-12-09",
    title: "Console plus simple",
    items: ["Les réglages sont regroupés en catégories, avec un interrupteur par fonction.", "L’accueil coche tout seul les étapes de démarrage déjà faites."],
  },
  {
    version: "1.96.0",
    date: "2026-12-08",
    title: "Carte Valorant",
    items: ["`/riot profil` affiche le rang, l’agent principal et les statistiques d’un joueur qui a lié son compte."],
  },
  {
    version: "1.95.0",
    date: "2026-12-07",
    title: "Réponses au nouveau format Discord",
    items: ["Titre, texte, images et boutons tiennent dans un seul bloc."],
  },
  {
    version: "1.93.0",
    date: "2026-12-07",
    title: "Tout en commandes slash",
    items: ["Les commandes à préfixe disparaissent.", "Les commandes personnalisées deviennent de vraies commandes, avec leurs options."],
  },
];
