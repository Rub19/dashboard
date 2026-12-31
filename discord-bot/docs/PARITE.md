# Parité Bleed, Keeper et nouveautés Discord

Relevé du 31 décembre 2026. Sources lues en entier : changelog Bleed (31 octobre au 30 décembre 2026) et changelog de ses tickets, documentation Bleed (tous les onglets), Nouveautés Keeper (v1.0 à v5.1) et ses guides, changelog développeur Discord.

Statuts : **existait** (déjà dans Etho), **ajouté** (codé dans cette refonte), **reste** (pas encore fait), **écarté** (avec la raison).

## Discord

| Nouveauté | Statut |
| --- | --- |
| Menus « ⋯ », blocs repliables, tailles de vignette (17 décembre) | ajouté |
| Sélecteur de couleur dans les formulaires (17 décembre) | ajouté |
| Boutons radio et cases dans les formulaires (12 février) | ajouté |
| Aperçu de lien en Components V2 (`discord:component-embed`, 5 octobre) | ajouté : visible seulement une fois le site en ligne |
| Profil du bot par serveur : avatar, bannière, bio | ajouté (`/apparence`) |
| Style du nom du bot : police, effet, couleurs (champs non documentés par Discord) | ajouté, jamais essayé sur Discord |
| Plaque de nom, décoration d'avatar | écarté : réservé aux comptes Nitro, l'astuce qui circulait a été retirée |
| Statut du salon vocal (20 avril) | ajouté |
| Salons masqués aux bots sans permission (16 novembre) | ajouté : jamais listés, nommés ni recréés |
| Journal des déplacements de salons et de rôles (29 octobre) | ajouté : catégorie, ordre des salons et ordre des rôles |
| Envoi de fichiers jusqu'à 20 Mio (3 septembre) | ajouté : fichiers du lecteur musique |
| Activité intégrée | ajouté, à activer dans le portail développeur |

## Musique

| Fonction | Bleed | Keeper | Statut |
| --- | --- | --- | --- |
| Lecteur complet dans Discord (accueil, paroles, file, bibliothèque, duel) | oui | non | ajouté |
| Filtres vitesse, espace, son, basses et aigus | oui | non | ajouté |
| `/music jam`, `/music search`, `/music playlists`, lecture d'un fichier | oui | non | ajouté : recherche et playlists dans le lecteur, `/music fichier` ; `/music jam` avec Last.fm, sinon favoris et historique |
| 24h/24 et file gardée après redémarrage | oui | non | existait |
| Statut du salon, débit maximal | oui | non | ajouté |
| Fondu enchaîné, réverbération | oui | non | écarté : Lavalink ne le fait pas sans module payant ou tiers |
| Plusieurs bots musique | oui | non | écarté : demande d'autres applications Discord |

## Protection et modération

| Fonction | Bleed | Keeper | Statut |
| --- | --- | --- | --- |
| Salon piège | oui | oui | ajouté |
| Quarantaine avec rôles gardés et sortie par l'équipe | cellules | oui | ajouté |
| Rôle supprimé restauré avec ses membres | non | oui | ajouté |
| Nettoyage des pseudos | oui | oui | ajouté |
| Pseudo verrouillé | non | oui | ajouté |
| `/renew`, copie des permissions d'un salon | oui | oui | ajouté |
| Anti-nuke, anti-raid, AutoMod natif, captcha, sauvegardes | oui | oui | existait |
| Appels de sanction sur un site | non | oui | existait dans Discord ; page web ajoutée sur /bot/appel |
| Sanction après un blocage de l'AutoMod Discord | non | oui | ajouté |
| `/role` pour un membre ou en masse | oui | oui | ajouté |
| `/snipe` | oui | oui | ajouté : mémoire seule, dix messages par salon |
| Bannissement en masse | oui | oui | ajouté : `/antiraid bannir`, 200 comptes par fois |
| Salons fermés la nuit | non | oui | ajouté |
| Déplacer tout un vocal | oui | non | ajouté : `/voice deplacer` |

## Communauté

| Fonction | Bleed | Keeper | Statut |
| --- | --- | --- | --- |
| Éditeur de messages public avec modèles et lien de partage | oui | dashboard | ajouté |
| Copier le script d'un message | oui | non | ajouté |
| Confessions | oui | non | ajouté |
| Messages privés à l'équipe | non | oui | ajouté |
| Rappel de bump | oui | non | ajouté |
| Salons automatiques (images seulement, réactions, fils, publication, nettoyage) | oui | oui | ajouté |
| Liaisons de rôles | non | oui | ajouté |
| Rôle personnel partagé | booster | oui | ajouté |
| Rôle pour le tag du serveur ou un statut | oui | soutiens | ajouté |
| Puissance 4, morpion, pierre-feuille-ciseaux, tu préfères | oui | activité | ajouté |
| Liste de tâches personnelle | oui | non | ajouté |
| Classements publiés automatiquement avec rôle du gagnant | oui | non | ajouté |
| Délai entre deux réponses automatiques | oui | non | ajouté : module Réponses automatiques |
| Rôles perdus rendus au retour d'un membre | oui | partiel | ajouté |
| Tickets : horaires, note, demande de fermeture, notes, fils privés | oui | oui | ajouté |
| Niveaux, statistiques, giveaways, suggestions, invitations, sondages, rappels, anniversaires | oui | oui | existait |
| Actions sur événement (arrivée, départ, boost, niveau, vocal, réaction) | non | oui | ajouté |
| `/invitations` : voir, classement, qui, lien | oui | oui | ajouté |
| Compte à rebours et prochain événement dans les salons compteurs | non | oui | ajouté |
| Croissance, duos, séries, ratios, confidentialité des statistiques | oui | non | ajouté |
| Comptage : nombres seulement | oui | non | ajouté |
| `/voice hasard`, salons vides réutilisés | oui | non | ajouté |
| Messages programmés | oui | oui | ajouté |
| Rôles par réaction sur un message existant | oui | oui | ajouté |
| Réactions automatiques sur un mot | oui | non | ajouté |
| Archive des messages épinglés | oui | non | ajouté |
| Remerciement pour le rôle de soutien | oui | oui | ajouté |
| Invitations bonus | oui | oui | ajouté : `/invitations bonus` |
| Giveaways : invitations minimum, rôle des gagnants | oui | oui | ajouté |
| Boutique : stock limité | non | oui | ajouté |
| Fin de live : durée, pic de spectateurs, jeu | non | oui | ajouté |

## Reste à faire

- Giveaways : départ programmé, délai pour réclamer, preuve du tirage.
- Suggestions : relecture avant publication, étiquettes, classement.
- Boutique : article à durée limitée, limite par membre, codes promo.
- Messages à l'équipe : contacter un membre en premier, réponses toutes faites.
- Liste noire vocale, cacher un salon, second tableau de réactions.
- Lives : filtre sur le titre.
- Captcha contre les doubles comptes.

## Non repris volontairement

Commandes par préfixe et leurs alias : Etho n'utilise que les commandes `/`.


Animaux, maison et autocollants virtuels de Bleed, casino supplémentaire, suivi de portefeuilles crypto, téléchargement de vidéos TikTok ou Instagram, installation payante, offres Premium. Ce sont des produits à part ou des fonctions qui dépendent de services non officiels.

## Modules ajoutés

Les 29 modules sont éteints par défaut et décrits dans `src/modules/extras/catalog.ts`. Un descripteur de champ donne la validation, le panneau `/module nom:…`, l’API et la page de la console.

« Ajouté » veut dire codé et couvert par des tests ou un aperçu local. Sur le vrai Discord, seuls l’ajout du bot, `/module`, `/help`, `/setup`, `/invitations voir`, `/stats croissance`, `/role` et `/snipe` éteint ont été essayés.
