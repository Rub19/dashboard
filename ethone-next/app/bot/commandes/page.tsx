import Commands from "@/components/botsite/Commands";

export const metadata = {
  title: "Commandes — Etho",
  description: "Toutes les commandes d’Etho, avec leurs options et les permissions demandées.",
  alternates: { canonical: "https://discord.ethone.dev/bot/commandes" },
};

export default function Page() {
  return <Commands />;
}
