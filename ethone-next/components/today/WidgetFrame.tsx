"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import ClientImage from "@/components/ClientImage";
import { Icon } from "@/lib/icons";
import { useI18n } from "@/lib/hooks/useI18n";

export type WidgetFrameProps = {
  title: string;
  icon: string;
  href: string;
  value: ReactNode;
  hint?: string;
  cover?: string;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
};

export default function WidgetFrame({ title, icon, href, value, hint, cover, open, onToggle, children }: WidgetFrameProps) {
  const i18n = useI18n();
  return (
    <section className="today-widget" data-open={open} data-cover={cover ? true : undefined}>
      {cover && (
        <span className="cover-wash" aria-hidden="true">
          <ClientImage src={cover} alt="" fill className="object-cover" />
        </span>
      )}
      <button type="button" className="today-widget__face" aria-expanded={open} onClick={onToggle}>
        <span className="today-widget__title">
          <Icon name={icon} className="h-5 w-5" />
          {title}
        </span>
        <span className="today-widget__value">{value}</span>
        {hint && <span className="today-widget__hint">{hint}</span>}
      </button>
      <div className="today-widget__more" inert={!open}>
        <div className="today-widget__content">
          {children}
          <Link href={href} className="today-widget__link">
            {i18n("deckOpen", "Ouvrir")}
          </Link>
        </div>
      </div>
    </section>
  );
}
