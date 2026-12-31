# ETHONE — passation (2026-12-31, version 2.3.3)

État du projet, règles et reste à faire. Le « comment travailler » détaillé (commandes, pièges, vérifications) est dans `HANDOFF-TUTORIAL.md`.

## Le projet

| Dossier | Quoi | Où ça tourne |
|---|---|---|
| `ethone-next/` | Site Next.js 16 en export statique (dashboard, mail, tracker, console Discord, vitrine `/bot`, docs) | Cloudflare Pages, déployé automatiquement à chaque push sur `main` (ethone.dev) |
| `discord-bot/` | Bot Discord « Etho » (discord.js) + API Express | VPS `ssh vps`, pm2 `ethone-bot`, dossier `~/dashboard`, exposé par Caddy sur `bot.ethone.dev` |
| `worker/` | Cloudflare Worker `raspy-fog-bf5b` (API du site : stats, Riot/HenrikDev, IA, mail…) | Cloudflare, `npx wrangler deploy` depuis `worker/` |
| `ios/` | App iOS native SwiftUI (iOS 26, Liquid Glass), dont le tracker VALORANT « E:VAL » | Compilée uniquement par GitHub Actions (`build-ios.yml`), IPA non signée |
| `android/` | App Android native (Kotlin) | GitHub Actions (`build-android.yml`) |
| `extension/` | Extension navigateur | Fiche Web Store dans `extension/store/` |
| `supabase/` | Migrations SQL | Projet Supabase `bvgifyzhpzkbrwdjrqsg` |
| `godot-game/` | Mini-jeu Godot | — |

Musique du bot : Lavalink tourne sur le NAS (`ssh nas`), relié au VPS par des tunnels SSH inverses (ports 2333 et 8765 en local sur le VPS).

## Règles de l'utilisateur (à respecter partout)

- **Aucune fausse donnée** : pas de démo, pas de valeur inventée ou codée en dur. Sans donnée : vide, `0` ou `—`.
- **Honnêteté** : ne dire « fait » que ce qui est vérifié ; dire clairement ce qui n'a pas été testé.
- **Français**, simple, sans jargon.
- **Chaque lot = nouvelle version + deux changelogs** (`CHANGELOG.md` et `ethone-next/data/changelog.ts` en fr/en/es/de), puis push direct sur `main`.
- **Commits** : auteur `Rub19 <rub19.mailpro@gmail.com>`, message « Migration Next.js : vX.Y.Z - description », **sans ligne de co-auteur IA**.
- **Zéro commentaire** dans le code source créé ou modifié.
- **Secrets** : ne jamais en demander ni en utiliser un collé dans le chat ; le faire régénérer et donner une commande où l'utilisateur le tape lui-même (voir le tutoriel).
- Ne jamais committer `discord-bot/scripts/etho-avatar-animated.gif` ni `.mcp.json`.
- Déploiements autorisés (« je te laisse tout faire ») : les annoncer ; sauvegarder `discord-bot/data` avant toute opération risquée sur le VPS.

## Etho 2.x : refonte du bot (2.0.0 → 2.3.2, décembre 2026)

Objectif de l'utilisateur : tout ce que font Bleed et Keeper, plus les nouveautés de Discord, avec des panneaux propres et faciles à lire. Le détail fonction par fonction est dans `discord-bot/docs/PARITE.md`.

- **Modules génériques** : `discord-bot/src/modules/extras/`. Un module = un descripteur dans `catalog.ts` ; validation zod, panneau `/module nom:…`, API et page de la console en découlent. Types de champs dans `fields.ts` (dont `items`, une liste de lignes). Côté site : `ConsoleExtra.tsx`, `console/catalog.ts` (features et `EXTRA_IDS`), `app/discord/page.tsx` (`MODULE_CATEGORIES`).
- **2.3.0** : messages programmés, rôles par réaction, réactions automatiques, salons fermés la nuit, archive des épingles (`automation.ts`), `/antiraid bannir`, `/voice deplacer`, `/invitations bonus`, invitations minimum et rôle des gagnants pour les giveaways, stock en boutique, bilan de fin de live.
- **Panneaux** : `/module` et `/setup` partagent `guildSetupService.buildPanel` (blocs repliables Discord, type 24, `utils/components.ts`). `EXPERIMENTAL_COMPONENTS=0` revient à l'affichage classique.
- **Identité** : photo et bannière fabriquées par `node discord-bot/scripts/make-etho-profile.cjs`. Le bot les envoie à Discord au démarrage seulement si le fichier a changé (`data/bot_profile_sync.json`), pareil pour la bio (`BOT_BIO` dans `ready.ts`). L'icône de l'application, elle, se change à la main dans le portail développeur.
- **Commandes** : `/` uniquement, plus aucune en `!`. 98 sur 100 utilisées : une nouvelle fonction devient une sous-commande ou un module.
- **Règles du bot** : passif par défaut (tout module neuf est éteint), aucun MP non sollicité, tutoiement partout, textes via `trg()` et `src/locales`.
- **Serveur d'essai** : « Test Etho » (`1588155964819898501`), privé. N'essayer le bot que là.

### Vérifié sur le vrai Discord
Ajout du bot, `/module` et ses formulaires, `/setup`, `/help`, `/invitations voir`, `/stats croissance`, `/role`, `/snipe` éteint, `/todo voir`, `/voice hasard`, `/server`, `/antiraid status`, `/ticket` (ouverture et fermeture), un message programmé réellement envoyé, accueil du lecteur `/music player`. Le reste n'a que des tests automatiques.

### À faire côté bot
1. Essayer sur « Test Etho » : lecture d'un titre et paroles (demande un compte en vocal), quarantaine, confession, niveaux, rôles par réaction, salons fermés la nuit, console en ligne.
2. Fonctions de Bleed et Keeper pas encore reprises : liste « Reste à faire » de `PARITE.md`.
3. 19 alertes Dependabot sur `main` (12 hautes), pas encore examinées.
4. Remplacer l'icône de l'application dans le portail développeur Discord par `discord-bot/assets/etho-avatar.png` (l'ancien bouclier, plus petit, y est encore).
5. Sur « Test Etho », éteindre le module « Messages programmés » ou supprimer son message de test : il part chaque jour à 13 h.
6. Revoir sur Discord les retouches de la 2.3.2 : familles plus courtes dans `/setup`, émojis en double retirés de `/ticket` et du classement.

## Changements précédents (v1.75.109 → v1.78.3)

### App iOS — tracker E:VAL (v1.76 → v1.78)
- E:VAL s'ouvre comme une app à part, en plein écran, avec sa propre barre d'onglets Liquid Glass (Jeu, Profil, Hub, Paramètres) ; retour à Ethone depuis Paramètres ou en glissant depuis le bord gauche.
- Données réelles uniquement : matchs, rang et carrière via HenrikDev **à travers le Worker** (throttle par compte, matchs stockés une fois dans Supabase `ethone_valorant_matches`), images et catalogues via valorant-api.com, rang en direct et contenus perso via le compte Riot de l'utilisateur (connexion sur la page officielle Riot, jetons dans le Keychain).
- Onglet Jeu : boutique, portefeuille, équipement modifiable, groupe (prêt, public/privé, file, recherche, code, serveurs avec ping, invitation par Riot ID), contrats (missions, passe de combat avec projection, XP du compte, contrats d'agents), historique des achats lu sur la page support de Riot.
- Le rang actuel vient des serveurs Riot (HenrikDev s'arrête à la dernière partie) ; place au classement affichée.
- Thème Système/Sombre/Clair et couleur d'accentuation appliqués à tout E:VAL.
- Refusé volontairement : liste d'amis Riot en direct, présence et chat (protocole de chat Riot).

### Site
- 0 avertissement au lint (images `<img>` acceptées dans la config car l'export statique n'optimise pas les images), réglages synchronisés enregistrés dans le bon profil, notes de version manquantes rétablies.
- Mail : le contenu, l'objet et l'expéditeur se sélectionnent de nouveau.

### Documentation du bot (/docs, /documentation)
- Commandes et protections générées depuis le code du bot : `cd discord-bot && DISCORD_TOKEN=ci-placeholder-token CLIENT_ID=000000000000000000 npm run export:docs` écrit `ethone-next/data/botDocs.json` (98 commandes slash, 50 protections). À relancer après chaque ajout ou changement de commande ou de protection. Les guides sont écrits à la main dans `ethone-next/data/documentationData.ts` et ne citent que des commandes réelles.

### Sécurité (2026-10-21)
- Pas de PHP dans le projet ni sur le serveur.
- VPS : pare-feu ufw actif (seuls 22, 80, 443 ouverts), fail2ban sur SSH, mises à jour installées, redémarrage effectué. Cockpit (9090) et le bureau à distance (3389) ne sont plus joignables depuis Internet : passer par un tunnel SSH. Le bot redémarre seul au boot (`pm2-ubuntu`).
- Workflows GitHub en lecture seule. Ancien dashboard Vite du bot (`discord-bot/web`) et son Dockerfile supprimés : 0 alerte Dependabot.

## Qualité au 2026-12-31

- Bot : 98 fichiers de test sur 102 passent. Les 4 autres (`disaster_recovery_resilience`, `native_polls_v1`, `polls_create_route_v1`, `presence_v2`) réussissent leurs vérifications puis Node plante à la fermeture, sous Windows seulement.
- Site : TypeScript 0 erreur, lint 0 erreur (1 avertissement), 391/391 tests, build OK.

### Au 2026-10-21

- Site : TypeScript 0 erreur, lint 0 avertissement, 387/387 tests unitaires, build OK.
- Worker : 317/317 tests.
- iOS : compile sur la CI ; **jamais testé automatiquement sur un appareil** (les retours viennent des captures de l'utilisateur).

## Reste à faire

1. **E:VAL sur iPhone** : l'utilisateur teste et envoie des captures (souvent comparées à l'app VALPAW). Points jamais vérifiés sur appareil : actions du groupe (le nom du champ « code de groupe » dans la réponse Riot est supposé), XP du compte, contrats d'agents, cadrage des portraits d'agents autres que Jett, mode clair.
2. **SSH du VPS** : il accepte encore les mots de passe. À couper (`PasswordAuthentication no`) seulement avec l'accord de l'utilisateur.
3. **Supabase** : activer la protection contre les mots de passe divulgués (tableau de bord, Auth → Password security) ; l'utilisateur doit le faire.
4. **Commentaires** : du code Swift/TypeScript récent contient des commentaires, contraire à la règle zéro commentaire ; à retirer au fil des modifications.
