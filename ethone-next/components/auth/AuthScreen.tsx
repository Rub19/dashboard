"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import DayNightButton from "@/components/skin/DayNightButton";
import SkinScene from "@/components/skin/SkinScene";
import { useI18n } from "@/lib/hooks/useI18n";

export default function AuthScreen({ children, step = 0 }: { children: ReactNode; step?: number }) {
  const i18n = useI18n();
  const links = [
    ["/terms", i18n("termsLinkText", "Conditions d'utilisation")],
    ["/privacy", i18n("privacyLinkText", "Politique de confidentialité")],
    ["/cookies", i18n("cookiesLinkText", "Cookies")],
    ["/legal", i18n("legalNoticeLinkText", "Mentions légales")],
  ];

  return (
    <div className="auth-screen">
      <SkinScene shift={step} sun={false} />
      <div className="auth-screen__scroll">
        <header className="auth-screen__bar">
          <Link href="/login" className="auth-screen__brand" aria-label="Ethone">
            <BrandMark size={30} />
            <span>Ethone</span>
          </Link>
          <div className="auth-screen__tools">
            <LanguageSwitcher />
            <DayNightButton />
          </div>
        </header>
        <main className="auth-screen__main">{children}</main>
        <footer className="auth-screen__legal">
          {links.map(([href, label]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </footer>
      </div>
    </div>
  );
}
