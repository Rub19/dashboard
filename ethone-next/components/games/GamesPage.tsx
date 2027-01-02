"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import GamePoster, { type GameId } from "@/components/games/GamePoster";
import { useSettings } from "@/components/SettingsProvider";
import { gamesCopy } from "@/lib/games-copy";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { Icon } from "@/lib/icons";

export type Game = { id: GameId; name: string; src: string };

function Stage({ game, onQuit }: { game: Game; onQuit: () => void }) {
  const t = gamesCopy(useSettings().settings.language);
  const { reduced } = useMotionPref();
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onFull = () => setFull(Boolean(document.fullscreenElement));
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onQuit();
    document.addEventListener("fullscreenchange", onFull);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("fullscreenchange", onFull);
      document.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      before?.focus();
    };
  }, [onQuit]);

  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => setSlow(true), 12000);
    return () => window.clearTimeout(timer);
  }, [ready, attempt]);

  return (
    <motion.div
      ref={stage}
      className="game-stage"
      role="dialog"
      aria-modal="true"
      aria-label={game.name}
      initial={{ opacity: 0, scale: reduced ? 1 : 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: reduced ? 1 : 0.96 }}
      transition={reduced ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.5 }}
    >
      <header>
        <button type="button" autoFocus onClick={onQuit}>
          <Icon name="chevron-left" />
          {t.quit}
        </button>
        <strong>{game.name}</strong>
        {typeof document.documentElement.requestFullscreen === "function" && (
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
              else void stage.current?.requestFullscreen().catch(() => undefined);
            }}
          >
            {full ? t.window : t.full}
          </button>
        )}
      </header>
      <div className="game-stage__screen">
        <iframe
          key={attempt}
          ref={frame}
          src={game.src}
          title={game.name}
          sandbox="allow-scripts allow-same-origin allow-pointer-lock"
          allow="autoplay; gamepad; fullscreen"
          onLoad={() => {
            setReady(true);
            frame.current?.focus();
          }}
        />
        {!ready && (
          <div className="game-stage__wait" role="status">
            <GamePoster id={game.id} />
            <p>{slow ? t.slow : t.loading}</p>
            {slow && (
              <button
                type="button"
                onClick={() => {
                  setSlow(false);
                  setAttempt((count) => count + 1);
                }}
              >
                {t.retry}
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default function GamesPage({ games }: { games: Game[] }) {
  const t = gamesCopy(useSettings().settings.language);
  const [playing, setPlaying] = useState<Game | null>(null);
  const [mounted, setMounted] = useState(false);
  const quit = useRef(() => setPlaying(null));
  useEffect(() => setMounted(true), []);

  return (
    <div className="arcade">
      <h1>{t.title}</h1>
      <div className="arcade__shelf">
        {games.map((game) => (
          <button key={game.id} type="button" className="arcade__game" data-game={game.id} onClick={() => setPlaying(game)}>
            <GamePoster id={game.id} />
            <span className="arcade__text">
              <strong>{game.name}</strong>
              <span>{t[game.id]}</span>
              <em>{t.play}</em>
            </span>
          </button>
        ))}
      </div>
      {mounted && createPortal(<AnimatePresence>{playing && <Stage key={playing.id} game={playing} onQuit={quit.current} />}</AnimatePresence>, document.body)}
    </div>
  );
}
