"use client";

import Link from "next/link";
import { useSettings } from "@/components/SettingsProvider";
import { t } from "@/lib/i18n";
import { LEGAL_LINKS, useDocTitle, useSiteLang } from "@/lib/siteLang";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/support";

export default function PrivacyContent() {
  const { settings } = useSettings();
  const lang = useSiteLang(settings.language);
  const i18n = (key: string, fallback: string) => t(lang, key, fallback);
  const links = LEGAL_LINKS[lang];
  useDocTitle(`${links.privacy} — ETHONE`);

  return (
    <div className="h-full w-full overflow-y-auto os-scroll bg-[var(--bg-main)] text-[var(--text-primary)]">
      <div className="mx-auto w-full max-w-3xl px-6 py-16">
        <Link href="/" className="text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
          {i18n("legalBackLink", "← Retour à ETHONE")}
        </Link>

        <h1 className="mt-6 text-3xl font-bold text-[var(--text-primary)]">{i18n("privacyPageTitle", "Politique de confidentialité")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{i18n("privacyUpdatedLine", "Dernière mise à jour : 2 octobre 2026")}</p>

        <div className="stagger-children mt-10 space-y-8 text-[15px] leading-relaxed text-[var(--text-primary)]/85">
          <section>
            <p>
              {i18n("privacyIntroPart1", "Cette politique explique quelles données sont collectées lors de l'utilisation du site")}{" "}
              <strong className="text-[var(--text-primary)]">ethone.dev</strong>{" "}
              {i18n("privacyIntroPart2", "et du bot Discord")}{" "}
              <strong className="text-[var(--text-primary)]">Etho</strong>{" "}
              {i18n("privacyIntroPart3", "(ensemble, le « Service »), pourquoi, et comment elles sont traitées. ETHONE est un projet personnel indépendant ; nous ne vendons aucune donnée et ne l'utilisons pas à des fins publicitaires.")}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS1Title", "1. Données collectées")}</h2>
            <p className="mt-2">{i18n("privacyS1Intro", "Selon les fonctionnalités que vous utilisez, nous pouvons traiter :")}</p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>
                <strong className="text-[var(--text-primary)]">{i18n("privacyS1Item1Label", "Compte Discord")}</strong>
                {i18n("privacyS1Item1Body", " : identifiant Discord, nom d'utilisateur, avatar, et liste des serveurs où vous avez les permissions de gestion — nécessaires pour afficher et configurer le Bot sur vos serveurs.")}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">{i18n("privacyS1Item2Label", "Données du Bot sur un serveur")}</strong>
                {i18n("privacyS1Item2Body", " : messages nécessaires à la modération (contenu signalé, sanctions, avertissements), tickets de support, sondages, statistiques de niveaux/XP, et configuration du serveur (préfixe, couleurs, langue, modules activés) — stockées pour faire fonctionner ces fonctionnalités.")}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">{i18n("privacyS1Item3Label", "Intégrations tierces (OAuth)")}</strong>
                {i18n("privacyS1Item3Body", " : si vous connectez Spotify, GitHub, Google Calendar, Notion, Todoist ou un autre service depuis la page Connexions, nous stockons un jeton d'accès (et de rafraîchissement le cas échéant) permettant d'afficher vos données depuis ce service (ex. le morceau en cours d'écoute sur Spotify) — jamais vos identifiants du service tiers lui-même, qui restent gérés directement par ce service via le protocole OAuth.")}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">{i18n("privacyS1Item4Label", "Préférences du Dashboard")}</strong>
                {i18n("privacyS1Item4Body", " : thème, langue, disposition, tâches, notes et autres contenus que vous créez dans le Dashboard.")}
              </li>
              <li>
                <strong className="text-[var(--text-primary)]">{i18n("privacyS1Item5Label", "Données techniques")}</strong>
                {i18n("privacyS1Item5Body", " : adresse IP et journaux de requêtes de base (via notre infrastructure Cloudflare), à des fins de sécurité et de diagnostic, conservés pour une durée limitée.")}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS2Title", "2. Où sont stockées les données")}</h2>
            <p className="mt-2">
              {i18n("privacyS2Part1", "Les données de compte et de configuration sont stockées via")}{" "}
              <strong className="text-[var(--text-primary)]">Supabase</strong>{" "}
              {i18n("privacyS2Part2", "(base de données et authentification). Le Dashboard est hébergé sur")}{" "}
              <strong className="text-[var(--text-primary)]">Cloudflare Pages</strong>{" "}
              {i18n("privacyS2Part3", "et les échanges avec les fournisseurs OAuth passent par un relais sécurisé")}{" "}
              <strong className="text-[var(--text-primary)]">Cloudflare Worker</strong>{" "}
              {i18n("privacyS2Part4", "qui ne partage vos jetons qu'avec le service concerné. Le Bot Discord tourne sur un serveur privé dédié.")}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS3Title", "3. Pourquoi nous traitons ces données")}</h2>
            <p className="mt-2">{i18n("privacyS3Body", "Uniquement pour faire fonctionner le Service que vous utilisez explicitement : afficher votre profil et vos serveurs, exécuter les commandes du Bot, afficher les intégrations connectées dans le Dock/Dynamic Island, synchroniser vos réglages entre le Bot et le Dashboard, et assurer la sécurité du Service (anti-spam, anti-raid).")}</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS4Title", "4. Partage des données")}</h2>
            <p className="mt-2">{i18n("privacyS4Intro", "Nous ne vendons ni ne louons vos données. Elles ne sont partagées qu'avec :")}</p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              <li>{i18n("privacyS4Item1", "les prestataires techniques nécessaires au fonctionnement du Service (Supabase, Cloudflare) ;")}</li>
              <li>{i18n("privacyS4Item2", "le service tiers concerné, lorsque vous utilisez une intégration OAuth que vous avez vous-même connectée (ex. Discord, Spotify) ;")}</li>
              <li>{i18n("privacyS4Item3", "les autorités compétentes, uniquement si la loi nous y oblige.")}</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS5Title", "5. Vos droits (RGPD)")}</h2>
            <p className="mt-2">
              {i18n("privacyS5Part1", "Conformément au Règlement Général sur la Protection des Données (RGPD - Règlement UE 2016/679), vous bénéficiez de droits d'accès (art. 15), de rectification (art. 16), d'effacement (art. 17), de limitation du traitement (art. 18), de portabilité (art. 20) et d'opposition (art. 21). Vous pouvez à tout moment déconnecter une intégration depuis la page Connexions, retirer le Bot d'un serveur ou demander l'effacement complet de votre compte et données en nous contactant à")}{" "}
              <a href={SUPPORT_MAILTO} className="underline underline-offset-2">
                {SUPPORT_EMAIL}
              </a>
              . {i18n("privacyS5Part2", "Nous traiterons toute demande de suppression dans un délai raisonnable. Vous disposez également du droit d'introduire une réclamation auprès d'une autorité de contrôle de l'Union européenne, telle que la CNIL en France (cnil.fr).")}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS6Title", "6. Cookies et stockage local")}</h2>
            <p className="mt-2">
              {i18n("privacyS6Body", "Le Dashboard utilise le stockage local du navigateur (localStorage) pour retenir vos préférences d'affichage et votre session, ainsi que des cookies techniques nécessaires à l'authentification Supabase. Nous n'utilisons pas de cookies publicitaires ou de traceurs tiers.")}{" "}
              <Link href="/cookies" className="underline underline-offset-2 text-[var(--accent-primary)]">
                {links.cookies}
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS7Title", "7. Mineurs")}</h2>
            <p className="mt-2">{i18n("privacyS7Body", "Le Service s'appuie sur Discord et suit ses conditions d'âge minimum. Il n'est pas destiné aux personnes n'ayant pas l'âge minimum requis par Discord dans leur pays de résidence.")}</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS8Title", "8. Modifications")}</h2>
            <p className="mt-2">{i18n("privacyS8Body", "Cette politique peut évoluer avec le Service. La date en haut de cette page indique la version en vigueur.")}</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS9Title", "9. Contact")}</h2>
            <p className="mt-2">
              {i18n("privacyS9BodyPrefix", "Pour toute question sur cette politique ou vos données :")}{" "}
              <a href={SUPPORT_MAILTO} className="underline underline-offset-2">
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </section>

          <section id="extension" className="scroll-mt-24">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{i18n("privacyS10Title", "10. Extension Chrome ETHONE")}</h2>
            <p className="mt-2">{i18n("privacyS10Body", "L'extension ne lit une page que lorsque vous l'utilisez (bouton, raccourci, clic droit ou barre d'adresse) : elle récupère alors le titre, l'adresse et le texte sélectionné de l'onglet actif, ou la note que vous tapez, et les transmet à ethone.dev, qui les enregistre dans vos notes ou tâches avec votre session déjà ouverte. Elle ne stocke aucun mot de passe ni jeton, n'injecte aucun script dans les sites visités, ne suit pas votre navigation et ne vend ni ne partage ces données. Sa seule requête automatique vérifie la disponibilité du service (ethone.dev/version.json).")}</p>
          </section>

          <div className="pt-4 text-sm text-[var(--text-muted)] flex flex-wrap gap-4 border-t border-[var(--panel-border)]/60">
            <span>{i18n("privacySeeAlsoPrefix", "Voir aussi :")}</span>
            <Link href="/terms" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
              {links.terms}
            </Link>
            <Link href="/cookies" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
              {links.cookies}
            </Link>
            <Link href="/legal" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
              {links.legal}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
