import Appeal from "@/components/botsite/Appeal";

export const metadata = {
  title: "Faire appel — Etho",
  description: "Conteste une sanction reçue sur un serveur qui utilise Etho.",
  alternates: { canonical: "https://discord.ethone.dev/bot/appel" },
};

export default function Page() {
  return <Appeal />;
}
