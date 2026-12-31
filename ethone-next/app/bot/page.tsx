import Home from "@/components/botsite/Home";

export const metadata = {
  title: "Etho, le bot Discord qui fait tourner ton serveur",
  description:
    "Musique avec paroles en direct, protection, modération, tickets et niveaux. Tu allumes seulement ce qui te sert.",
  alternates: { canonical: "https://discord.ethone.dev/bot" },
  openGraph: {
    title: "Etho, le bot Discord qui fait tourner ton serveur",
    description:
      "Musique avec paroles en direct, protection, modération, tickets et niveaux.",
    url: "https://discord.ethone.dev/bot",
    siteName: "Etho",
    images: ["https://discord.ethone.dev/branding/etho-banner.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Etho, le bot Discord qui fait tourner ton serveur",
    description: "Musique avec paroles en direct, protection, modération, tickets et niveaux.",
    images: ["https://discord.ethone.dev/branding/etho-banner.png"],
  },
};

export default function BotPage() {
  return <Home />;
}
