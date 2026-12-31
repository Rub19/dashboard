"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithOAuth } from "@/lib/auth";
import { markLoginEntry } from "@/lib/login-entry";
import { useDocTitle } from "@/lib/siteLang";
import { supabase } from "@/lib/supabase";
import { useT } from "./i18n";

const DASHBOARD_URL = "/discord";

export default function BotLogin() {
  const router = useRouter();
  const { t } = useT();
  const [state, setState] = useState<"checking" | "idle" | "pending" | "failed">("checking");
  useDocTitle(t("Connexion à la console d’Etho"));

  useEffect(() => {
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        const hasDiscord =
          localStorage.getItem("ethone:connected:discord") === "true" ||
          localStorage.getItem("ethone:discord:profile") != null ||
          data.session?.user?.app_metadata?.provider === "discord";
        if (data.session && hasDiscord) router.replace(DASHBOARD_URL);
        else setState("idle");
      })
      .catch(() => setState("idle"));
  }, [router]);

  const connect = async () => {
    setState("pending");
    try {
      markLoginEntry("bot");
      const { ok, url } = await signInWithOAuth("discord", `${window.location.origin}${DASHBOARD_URL}`);
      if (ok && url) {
        window.location.href = url;
        return;
      }
    } catch {}
    setState("failed");
  };

  return (
    <div className="et-wrap et-page et-login">
      <h1>{t("Entre dans la console.")}</h1>
      <p className="et-lead">{t("Discord nous dit qui tu es et quels serveurs tu gères. La connexion ne donne pas accès à tes messages ni à ton mot de passe.")}</p>
      <button type="button" className="et-btn big" onClick={connect} disabled={state === "checking" || state === "pending"}>
        {state === "pending" ? t("Redirection vers Discord…") : t("Continuer avec Discord")}
      </button>
      <p role="status" className="et-error">{state === "failed" ? t("La connexion n’a pas démarré. Vérifie ta connexion internet et réessaie.") : ""}</p>
    </div>
  );
}
