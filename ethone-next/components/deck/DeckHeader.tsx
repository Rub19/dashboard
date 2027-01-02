"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import BrandMark from "@/components/BrandMark";
import NotificationCenter from "@/components/NotificationCenter";
import UserProfileDropdown from "@/components/UserProfileDropdown";
import { useAuth } from "@/components/AuthProvider";
import { useCommandPalette } from "@/components/CommandPaletteProvider";
import DayNightButton from "@/components/skin/DayNightButton";
import { ADMIN_EMAIL } from "@/lib/admin";
import { DECK_GROUPS, type DeckPage } from "@/lib/deck";
import { useI18n } from "@/lib/hooks/useI18n";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { Icon } from "@/lib/icons";

const THUMB = { type: "spring", bounce: 0.16, duration: 0.55 } as const;

export function DeckTabs({ group }: { group: number }) {
  const i18n = useI18n();
  const still = useReducedMotion();
  return (
    <nav className="deck-tabs" aria-label={i18n("deckMainNav", "Navigation principale")}>
      {DECK_GROUPS.map((entry, index) => {
        const active = index === group;
        return (
          <Link key={entry.id} href={entry.pages[0].href} className="deck-tab" data-active={active} aria-current={active ? "true" : undefined}>
            {active && <motion.span layoutId="deck-thumb" className="deck-tab__thumb" transition={still ? { duration: 0 } : THUMB} />}
            <Icon name={entry.icon} className="deck-tab__icon" />
            <span>{i18n(entry.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function DeckPages({ group, page }: { group: number; page: DeckPage | null }) {
  const i18n = useI18n();
  const admin = useAuth().user?.email === ADMIN_EMAIL;
  const list = useRef<HTMLElement>(null);
  const entry = DECK_GROUPS[group];
  useEffect(() => {
    const active = list.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (active && list.current) list.current.scrollLeft = active.offsetLeft - (list.current.clientWidth - active.offsetWidth) / 2;
  }, [page?.id]);
  if (!entry) return null;
  return (
    <nav ref={list} className="deck-pages" aria-label={i18n(entry.label)}>
      {entry.pages
        .filter((item) => !item.adminOnly || admin)
        .map((item) => (
          <Link key={item.id} href={item.href} className="deck-page" aria-current={item.id === page?.id ? "page" : undefined}>
            {i18n(item.label)}
          </Link>
        ))}
    </nav>
  );
}

export default function DeckHeader({ group }: { group: number }) {
  const i18n = useI18n();
  const mobile = useMediaQuery("(max-width: 767px)");
  const { setOpen } = useCommandPalette();
  const search = i18n("search", "Rechercher");
  return (
    <header className="deck-header" data-zen-hidden>
      <Link href="/" className="deck-brand" aria-label={i18n("home")}>
        <BrandMark size={34} />
        <span>Ethone</span>
      </Link>
      {mobile ? <span /> : <DeckTabs group={group} />}
      <div className="deck-tools">
        <button type="button" className="skin-round" onClick={() => setOpen(true)} aria-label={search} title={search}>
          <Icon name="search" className="h-5 w-5" />
        </button>
        {!mobile && <DayNightButton />}
        <NotificationCenter mobile={mobile} />
        <UserProfileDropdown dataTestId={mobile ? "user-profile-trigger-mobile" : "user-profile-trigger-desktop"} />
      </div>
    </header>
  );
}
