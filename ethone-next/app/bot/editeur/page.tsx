import Editor from "@/components/botsite/message/Editor";

export const metadata = {
  title: "Éditeur de messages — Etho",
  description: "Crée des embeds et des messages Discord avec les nouveaux composants, en direct et sans compte.",
  alternates: { canonical: "https://discord.ethone.dev/bot/editeur" },
};

export default function Page() {
  return <Editor />;
}
