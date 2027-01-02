"use client";

import { motion } from "framer-motion";
import type { RichToastVariant } from "@/components/RichToast";
import { useMotionPref } from "@/lib/hooks/useMotionPref";

type NoteProps = {
  icon: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  variant?: RichToastVariant;
  badge?: string;
  action?: { label: string; onClick: () => void };
  onClose: () => void;
  closeLabel: string;
};

export default function Note({ icon, title, description, variant = "neutral", badge, action, onClose, closeLabel }: NoteProps) {
  const { reduced } = useMotionPref();
  const toggle = badge === "ON" || badge === "OFF";
  return (
    <motion.div
      className="note"
      data-kind={variant}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: -28, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", bounce: 0.18, duration: 0.55 }}
      drag={reduced ? false : "y"}
      dragSnapToOrigin
      dragConstraints={{ top: -80, bottom: 0 }}
      onDragEnd={(_, info) => info.offset.y < -30 && onClose()}
    >
      {toggle ? (
        <span className="note__switch" data-on={badge === "ON"} aria-hidden="true">
          <motion.i initial={{ x: badge === "ON" ? 0 : 16 }} animate={{ x: badge === "ON" ? 16 : 0 }} transition={{ delay: 0.18, type: "spring", bounce: 0.2, duration: 0.5 }} />
        </span>
      ) : (
        <span className="note__icon">{icon}</span>
      )}
      <span className="note__text">
        <strong>{title}</strong>
        {description && <span>{description}</span>}
      </span>
      {action && (
        <button
          type="button"
          className="note__action"
          onClick={() => {
            action.onClick();
            onClose();
          }}
        >
          {action.label}
        </button>
      )}
      <button type="button" className="note__close" onClick={onClose} aria-label={closeLabel}>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="m2 2 8 8m0-8-8 8" />
        </svg>
      </button>
    </motion.div>
  );
}
