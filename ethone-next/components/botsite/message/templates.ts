import type { T } from "../i18n";
import type { InnerNode, Script } from "./script";

const text = (content: string): InnerNode => ({ type: 10, content });
const rule: InnerNode = { type: 14, divider: true, spacing: 1 };
const link = (label: string, url = "https://discord.com") => ({ type: 2 as const, style: 5 as const, label, url });
const AMBER = 0xffc53d;

export const BLANK: Script = { v2: true, components: [] };

export const templates = (t: T): { name: string; script: Script }[] => [
  {
    name: t("Bienvenue"),
    script: {
      v2: true,
      components: [
        {
          type: 17,
          accent_color: AMBER,
          components: [
            { type: 9, components: [{ type: 10, content: `## ${t("Bienvenue sur {server}")}` }, { type: 10, content: t("Salut {user}, tu es le membre n° {count}.") }], accessory: { type: 11, media: { url: "{user.avatar}" } } },
            rule,
            text(t("**Pour commencer**\n1. Lis le règlement\n2. Choisis tes rôles\n3. Présente-toi dans {channel}")),
          ],
        },
      ],
    },
  },
  {
    name: t("Règlement"),
    script: {
      v2: true,
      components: [
        {
          type: 17,
          accent_color: 0xf4f4f6,
          components: [
            text(`# ${t("Règlement")}\n${t("Rester ici, c’est accepter ces règles.")}`),
            rule,
            text(`**1. ${t("Respect")}**\n${t("Pas d’insulte, de harcèlement ni de propos haineux.")}`),
            text(`**2. ${t("Publicité")}**\n${t("Aucun lien promotionnel sans l’accord de l’équipe.")}`),
            text(`**3. ${t("Bon salon")}**\n${t("Lis le sujet du salon avant d’écrire.")}`),
            rule,
            text(`-# ${t("L’équipe peut sanctionner sans avertissement en cas d’abus.")}`),
          ],
        },
      ],
    },
  },
  {
    name: t("Annonce"),
    script: {
      v2: true,
      components: [
        { type: 17, accent_color: AMBER, components: [text(`# ${t("Titre de l’annonce")}\n${t("Explique ce qui change, pour qui, et à partir de quand.")}`), { type: 12, items: [{ media: { url: "{server.icon}" } }] }, { type: 1, components: [link(t("En savoir plus"))] }] },
      ],
    },
  },
  {
    name: t("Questions fréquentes"),
    script: {
      v2: true,
      components: [
        {
          type: 17,
          accent_color: 0xf4f4f6,
          components: [
            text(`## ${t("Questions fréquentes")}`),
            {
              type: 24,
              items: [
                { label: t("Comment obtenir un rôle ?"), expanded: true, components: [text(t("Explique ici la marche à suivre."))] },
                { label: t("Comment contacter l’équipe ?"), components: [text(t("Indique le salon ou la commande à utiliser."))] },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    name: t("Liens utiles"),
    script: { v2: true, components: [text(`## ${t("Liens utiles")}`), { type: 1, components: [link(t("Site")), link(t("Boutique")), link(t("Réseaux"))] }] },
  },
  {
    name: t("Embed classique"),
    script: {
      v2: false,
      content: "",
      embeds: [{ title: t("Titre"), description: t("Ton texte ici."), color: AMBER, fields: [{ name: t("Date"), value: t("Samedi"), inline: true }, { name: t("Lieu"), value: "{channel}", inline: true }], footer: { text: "{server}" } }],
      components: [],
    },
  },
];
