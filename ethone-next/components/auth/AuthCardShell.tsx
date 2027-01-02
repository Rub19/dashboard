"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { useMotionPref } from "@/lib/hooks/useMotionPref";

interface AuthCardShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  below?: ReactNode;
  success?: boolean;
  shakeKey?: string | null;
}

const GLIDE = { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const };
const SUN_RISE = { type: "spring" as const, stiffness: 60, damping: 16 };

export default function AuthCardShell({ title, subtitle, children, below, success = false, shakeKey }: AuthCardShellProps) {
  const { reduced } = useMotionPref();
  const shake = useAnimationControls();

  useEffect(() => {
    if (!shakeKey || reduced) return;
    shake.start({ x: [0, -8, 7, -4, 2, 0], transition: { duration: 0.42, ease: "easeOut" } });
  }, [shakeKey, reduced, shake]);

  return (
    <div className="auth-card">
      <motion.div
        aria-hidden="true"
        className="auth-card__sun"
        initial={reduced ? false : { y: 150 }}
        animate={{ y: success ? -120 : 0 }}
        transition={reduced ? { duration: 0 } : SUN_RISE}
      />
      <motion.section className="auth-card__glass" animate={shake}>
        <AutoHeight reduced={reduced}>
          <div className="auth-card__body">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={title}
                className="auth-card__head"
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.16 }}
              >
                <h1>{title}</h1>
                {subtitle && <p>{subtitle}</p>}
              </motion.div>
            </AnimatePresence>
            {children}
          </div>
        </AutoHeight>
      </motion.section>
      {below && <div className="auth-card__below">{below}</div>}
    </div>
  );
}

function AutoHeight({ children, reduced }: { children: ReactNode; reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div initial={false} animate={{ height }} transition={reduced ? { duration: 0 } : GLIDE} className="auth-card__clip">
      <div ref={ref}>{children}</div>
    </motion.div>
  );
}
