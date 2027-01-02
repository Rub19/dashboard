import type { Metadata } from "next";
import GamesPage, { type Game } from "@/components/games/GamesPage";

const WORKER_URL = process.env.NEXT_PUBLIC_WORKER_URL || "https://raspy-fog-bf5b.rub19-mailpro.workers.dev";

export const metadata: Metadata = {
  title: "Jeux — ETHONE OS",
  description: "Les jeux d'Ethone.",
};

export const dynamic = "force-static";

const GAMES: Game[] = [
  { id: "dino", name: "Dino Corridor", src: `${WORKER_URL}/api/games/dino` },
  { id: "breach", name: "Breach", src: `${WORKER_URL}/api/games/breach` },
];

export default function Page() {
  return <GamesPage games={GAMES} />;
}
