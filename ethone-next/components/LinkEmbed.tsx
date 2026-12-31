"use client";

import { usePathname } from "next/navigation";

const SITE = "https://discord.ethone.dev";

const BOT: Record<string, [title: string, text: string]> = {
  "/bot": ["Etho", "Musique avec paroles en direct, protection, modération, tickets et niveaux. Tu allumes seulement ce qui te sert."],
  "/bot/commandes": ["Les commandes d’Etho", "Toutes les commandes, leurs options et les permissions qu’elles demandent."],
  "/bot/editeur": ["Éditeur de messages", "Clique sur un élément pour le modifier, puis copie le script ou partage le lien. Sans compte."],
  "/bot/nouveautes": ["Les nouveautés d’Etho", "Ce qui a changé dans le bot, version par version."],
  "/bot/statut": ["Statut d’Etho", "Disponibilité du bot et de la musique sur 90 jours."],
};

const card = (accent: number, title: string, text: string, image: string, alt: string, links: Array<[string, string]>) => ({
  component: {
    type: 17,
    accent_color: accent,
    components: [
      { type: 9, components: [{ type: 10, content: `# ${title}` }, { type: 10, content: text }], accessory: { type: 11, media: { url: image }, description: alt } },
      { type: 14, divider: true, spacing: 1 },
      { type: 1, components: links.map(([label, url]) => ({ type: 2, style: 5, label, url })) },
    ],
  },
});

export default function LinkEmbed() {
  const path = (usePathname() ?? "").replace(/\/$/, "");
  const bot = BOT[path] ?? (path.startsWith("/bot/") ? BOT["/bot"] : null);
  const embed = bot
    ? card(0xffc53d, bot[0], bot[1], `${SITE}/branding/etho-mark.png`, "Logo Etho", [["Inviter Etho", `${SITE}/invite`], ["Ouvrir la page", `${SITE}${path}`]])
    : card(12657487, "ETHONE", "Dashboard Discord tout-en-un : modules, automatisations et pilotage en temps réel.", "https://ethone.dev/icons/ethone-icon-192.png", "Logo ETHONE", [["Ouvrir le Dashboard", "https://ethone.dev/login"], ["Rejoindre le Discord", "https://discord.gg/WvEcyBuP45"]]);
  return <script id="discord:component-embed" type="application/json" dangerouslySetInnerHTML={{ __html: JSON.stringify(embed) }} />;
}
