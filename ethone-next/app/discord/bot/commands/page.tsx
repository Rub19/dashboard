import CommandsRedirect from "./CommandsRedirect";

export const metadata = {
  title: "Commandes — Bot Discord Etho — ETHONE",
  description: "Toutes les commandes slash du bot Etho, générées depuis son code.",
};

export const dynamic = "force-static";

export default function BotCommandsPage() {
  return <CommandsRedirect />;
}
