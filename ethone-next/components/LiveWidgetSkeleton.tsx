"use client";

export default function LiveWidgetSkeleton() {
  return (
    <div
      className="fixed bottom-28 right-6 md:bottom-16 z-40 h-10 w-10 rounded-[var(--panel-radius)] border border-[var(--text-primary)]/[0.08] bg-[var(--bg-main)]/80"
      aria-hidden="true"
    />
  );
}
