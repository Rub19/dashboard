import News from "@/components/botsite/News";

export const metadata = {
  title: "Nouveautés — Etho",
  description: "Ce qui a changé dans le bot Discord Etho, version par version.",
  alternates: { canonical: "https://discord.ethone.dev/bot/nouveautes" },
};

export default function Page() {
  return <News />;
}
