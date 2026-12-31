"use client";

import { useCallback, useEffect, useRef } from "react";
import Screen0Welcome from "./Screen0Welcome";
import Screen1Security from "./Screen1Security";
import Screen2Music from "./Screen2Music";
import Screen3Community from "./Screen3Community";
import { tx } from "@/lib/tx";

interface DiscordOnboardingModalProps {
  isOpen: boolean;
  currentStep: number;
  onStepChange: (step: number) => void;
  onClose: () => void;
  onComplete: () => void;
  prefersReducedMotion?: boolean;
}

const SCREENS = [Screen0Welcome, Screen1Security, Screen2Music, Screen3Community];
const TOTAL_SCREENS = SCREENS.length;

export default function DiscordOnboardingModal({
  isOpen,
  currentStep,
  onStepChange,
  onComplete,
}: DiscordOnboardingModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const skipButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
      dialogRef.current?.focus();
    } else if (previouslyFocusedRef.current) {
      previouslyFocusedRef.current.focus();
      previouslyFocusedRef.current = null;
    }
  }, [isOpen]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === "Escape") {
        onComplete();
      } else if (e.key === "ArrowRight") {
        if (currentStep < TOTAL_SCREENS - 1) {
          onStepChange(currentStep + 1);
        }
      } else if (e.key === "ArrowLeft") {
        if (currentStep > 0) {
          onStepChange(currentStep - 1);
        }
      }
    },
    [isOpen, currentStep, onStepChange, onComplete]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  if (!isOpen) return null;

  const handleNext = () => {
    if (currentStep < TOTAL_SCREENS - 1) {
      onStepChange(currentStep + 1);
    } else {
      onComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      onStepChange(currentStep - 1);
    }
  };

  const quiet = "rounded-lg border border-[var(--panel-border)] px-4 py-2.5 text-[13.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)]";
  const strong = "rounded-lg bg-[var(--text-primary)] px-5 py-2.5 text-[13.5px] font-bold text-[var(--bg-main)] transition-opacity hover:opacity-90";
  const Screen = SCREENS[currentStep] ?? Screen0Welcome;
  const last = currentStep >= TOTAL_SCREENS - 1;

  return (
    <div className="fixed inset-0 z-[var(--z-modal)] flex items-end justify-center bg-black/70 sm:items-center sm:p-6">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={tx("Découvrir la console")}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[var(--panel-border)] bg-[var(--bg-main)] outline-none sm:rounded-2xl"
      >
        <div className="flex items-center justify-between px-6 pt-5">
          <span className="text-[13px] tabular-nums text-[var(--text-muted)]">{currentStep + 1} / {TOTAL_SCREENS}</span>
          <button ref={skipButtonRef} type="button" onClick={onComplete} className="-mr-2 rounded-lg px-2 py-2 text-[13px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]">
            {tx("Passer")}
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <Screen />
        </div>
        <div className="flex items-center justify-between gap-3 px-6 pb-6 pt-2">
          <button type="button" onClick={handlePrev} className={quiet} style={{ visibility: currentStep === 0 ? "hidden" : undefined }}>{tx("Retour")}</button>
          <button type="button" onClick={handleNext} className={strong}>{last ? tx("Choisir un serveur") : tx("Continuer")}</button>
        </div>
      </div>
    </div>
  );
}
