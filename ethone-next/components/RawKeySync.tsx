"use client";

import { mergeBills } from "@/lib/bills-manager";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { getUserState, setUserState } from "@/lib/user-state";
import { subscribeUserStateChanges } from "@/lib/hooks/useUserState";

/**
 * Rattache au compte quelques données que leurs modules lisent directement dans localStorage (préréglages, historique
 * et objectif Focus). Le serveur fait foi : à la connexion et à chaque changement venu d'un autre appareil, la valeur
 * du compte est recopiée en local (avec un événement `storage` pour les écrans qui l'écoutent) ; les écritures locales
 * sont envoyées au compte.
 */
const BILLS_KEY = "ethone-bills-v1";
const RAW_KEYS = ["ethone-presets", "ethone-focus-history", "ethone_focus_daily_goal_minutes", BILLS_KEY];
const BILLS_JOINED_KEY = "ethone:bills-joined";
const OWNER_KEY = "ethone:raw-owner";
const ABSENT = Symbol("absent");

const POLL_MS = 3000;

export default function RawKeySync() {
  useEffect(() => {
    let userId: string | null = null;
    let unsubscribe: (() => void) | null = null;
    const known = new Map<string, string | null>();

    const pull = async () => {
      if (!userId) return;
      const owner = localStorage.getItem(OWNER_KEY);
      const foreign = owner !== null && owner !== userId;
      for (const key of RAW_KEYS) {
        const remote = await getUserState<string | typeof ABSENT>(`raw:${key}`, ABSENT);
        const local = localStorage.getItem(key);
        if (remote === ABSENT && foreign) {
          localStorage.removeItem(key);
          known.set(key, null);
          window.dispatchEvent(new StorageEvent("storage", { key, newValue: null, oldValue: local }));
        } else if (remote === ABSENT) {
          if (local !== null) await setUserState(`raw:${key}`, local);
          known.set(key, local);
        } else if (key === BILLS_KEY && !foreign && localStorage.getItem(BILLS_JOINED_KEY) !== userId) {
          const merged = mergeBills(remote, local);
          localStorage.setItem(key, merged);
          if (merged !== remote) await setUserState(`raw:${key}`, merged);
          known.set(key, merged);
          window.dispatchEvent(new StorageEvent("storage", { key, newValue: merged, oldValue: local }));
        } else if (remote !== local) {
          localStorage.setItem(key, remote);
          known.set(key, remote);
          window.dispatchEvent(new StorageEvent("storage", { key, newValue: remote, oldValue: local }));
        } else {
          known.set(key, local);
        }
      }
      localStorage.setItem(OWNER_KEY, userId);
      localStorage.setItem(BILLS_JOINED_KEY, userId);
    };
    const refresh = () => void pull().catch(() => undefined);

    const push = () => {
      if (!userId || known.size === 0) return;
      for (const key of RAW_KEYS) {
        const local = localStorage.getItem(key);
        if (local !== null && local !== known.get(key)) {
          known.set(key, local);
          void setUserState(`raw:${key}`, local).catch(() => undefined);
        }
      }
    };

    const attach = (id: string | null) => {
      if (id === userId) return;
      unsubscribe?.();
      unsubscribe = null;
      known.clear();
      userId = id;
      if (!id) return;
      refresh();
      unsubscribe = subscribeUserStateChanges(id, refresh);
    };

    supabase.auth.getSession().then(({ data }) => attach(data.session?.user?.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => attach(session?.user?.id ?? null));
    const timer = window.setInterval(push, POLL_MS);
    const onHide = () => document.visibilityState === "hidden" && push();
    const onTrigger = () => push();

    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("storage", onTrigger);
    window.addEventListener("v8:focus-session-completed", onTrigger);
    window.addEventListener("ethone:raw-key-changed", onTrigger);

    return () => {
      sub.subscription.unsubscribe();
      unsubscribe?.();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("storage", onTrigger);
      window.removeEventListener("v8:focus-session-completed", onTrigger);
      window.removeEventListener("ethone:raw-key-changed", onTrigger);
    };
  }, []);
  return null;
}
