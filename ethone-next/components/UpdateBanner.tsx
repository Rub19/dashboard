"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import BrandMark from "@/components/BrandMark";
import { useSettings } from "@/components/SettingsProvider";
import type { ChangelogEntry } from "@/data/changelog";
import { forceAppReload } from "@/lib/force-reload";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { useVersionChecker } from "@/lib/hooks/useVersionChecker";
import { notifyCopy } from "@/lib/notify-copy";

const ChangelogModal = dynamic(() => import("@/components/ChangelogModal"));
const SUNRISE_MS = 850;

export default function UpdateBanner() {
  const { settings } = useSettings();
  const t = notifyCopy(settings.language);
  const { reduced } = useMotionPref();
  const { hasUpdate, newVersion, newData, dismiss } = useVersionChecker();
  const [going, setGoing] = useState(false);
  const [entries, setEntries] = useState<ChangelogEntry[] | null>(null);
  const version = (newVersion ?? "").replace(/^v/, "");

  function update() {
    setGoing(true);
    setTimeout(() => void forceAppReload(newVersion, newData), reduced ? 150 : SUNRISE_MS);
  }

  async function news() {
    const { CHANGELOG, CHANGELOG_BY_LANG } = await import("@/data/changelog");
    setEntries(CHANGELOG_BY_LANG[settings.language] || CHANGELOG);
  }

  return (
    <>
      <AnimatePresence>
        {hasUpdate && !going && (
          <motion.section
            className="update"
            role="status"
            aria-live="polite"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 90 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : 60, transition: { duration: 0.25 } }}
            transition={{ type: "spring", bounce: 0.14, duration: 0.8 }}
          >
            <div className="update__sky" aria-hidden="true">
              <motion.span initial={reduced ? false : { y: 46 }} animate={{ y: 0 }} transition={{ delay: 0.35, duration: 1.3, ease: [0.22, 1, 0.36, 1] }} />
              <svg viewBox="0 0 120 120" preserveAspectRatio="none">
                <path d="M0 84C24 66 46 74 66 80S102 76 120 66V120H0Z" />
                <path d="M0 98C30 88 52 96 76 98S108 92 120 88V120H0Z" />
              </svg>
            </div>
            <div className="update__text">
              <h2>{t("updateTitle", { v: version })}</h2>
              <p>{t("updateText")}</p>
              <div>
                <button type="button" className="update__go" onClick={update}>
                  {t("updateGo")}
                </button>
                <button type="button" onClick={dismiss}>
                  {t("updateLater")}
                </button>
                <button type="button" onClick={news}>
                  {t("updateNews")}
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      {going &&
        createPortal(
          <div className="update-rise" role="status">
            <motion.span initial={{ scale: reduced ? 1 : 0 }} animate={{ scale: 1 }} transition={{ duration: reduced ? 0 : SUNRISE_MS / 1000, ease: [0.5, 0, 0.2, 1] }} />
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.35 }}>
              <BrandMark size={72} />
              <p>{t("updating")}</p>
            </motion.div>
          </div>,
          document.body
        )}
      <ChangelogModal isOpen={entries !== null} onClose={() => setEntries(null)} entries={entries ?? []} versionLabel={version ? `v${version}` : ""} />
    </>
  );
}
