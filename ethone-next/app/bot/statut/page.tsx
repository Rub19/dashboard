import Status from "@/components/botsite/Status";

export const metadata = {
  title: "Statut — Etho",
  description: "Disponibilité d’Etho, mesurée chaque minute sur 90 jours.",
  alternates: { canonical: "https://discord.ethone.dev/bot/statut" },
};

export default function Page() {
  return <Status />;
}
