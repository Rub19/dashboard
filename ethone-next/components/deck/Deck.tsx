"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import DeckHeader, { DeckPages, DeckTabs } from "@/components/deck/DeckHeader";
import VersionPill from "@/components/layout/VersionPill";
import SkinScene from "@/components/skin/SkinScene";
import { deckPosition } from "@/lib/deck";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";

export default function Deck({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const mobile = useMediaQuery("(max-width: 767px)");
  const { group, page } = deckPosition(pathname);
  const home = page?.id === "home";
  return (
    <div className="deck" data-v8-shell data-home={home}>
      <SkinScene shift={Math.max(0, group)} />
      <DeckHeader group={group} />
      {!home && (
        <div className="deck-subnav" data-zen-hidden>
          <DeckPages group={group} page={page} />
        </div>
      )}
      <div className="deck-body">{children}</div>
      {mobile && (
        <div className="deck-dock" data-zen-hidden>
          <DeckTabs group={group} />
        </div>
      )}
      <div className="deck-version" data-zen-hidden>
        <VersionPill />
      </div>
    </div>
  );
}
