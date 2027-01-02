"use client";

import { useEffect, useRef, useState } from "react";
import { exchangeCode, parseOAuthState, OAUTH_APP_CLIENT_IDS } from "@/lib/oauth";
import { setUserState } from "@/lib/user-state";
import { useSettings } from "@/components/SettingsProvider";
import { useIntegrationStore } from "@/lib/hooks/useIntegrationStore";

export default function OAuthHandler() {
  const [status, setStatus] = useState<string | null>(null);
  const handled = useRef(false);
  const { update } = useSettings();
  const { getField, setField } = useIntegrationStore();

  useEffect(() => {
    if (handled.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const rawState = params.get("state");
    const error = params.get("error");
    const errorDesc = params.get("error_description");
    if (error || errorDesc) {
      handled.current = true;
      const detail = error && errorDesc ? `${error} (${errorDesc})` : (error || errorDesc);
      setStatus(`Connexion refusée : ${detail}`);
      const url = new URL(window.location.href);
      url.search = "";
      window.history.replaceState({}, "", url);
      setTimeout(() => setStatus(null), 5000);
      return;
    }

    if (!code || !rawState) return;
    const state = parseOAuthState(rawState);
    const provider = state?.provider;
    if (!provider) return;
    const nonceKey = `ethone:oauth:nonce:${provider}`;
    const expected = localStorage.getItem(nonceKey);
    localStorage.removeItem(nonceKey);
    if (!expected || state.nonce !== expected) {
      handled.current = true;
      setStatus("Cette connexion n'a pas été lancée depuis ETHONE. Recommence depuis la page Connexions.");
      window.history.replaceState({}, "", window.location.pathname);
      setTimeout(() => setStatus(null), 6000);
      return;
    }
    
    const resolvedClientId =
      state?.clientId ||
      (typeof window !== "undefined" ? localStorage.getItem(`ethone:clientId:${provider}`) : "") ||
      OAUTH_APP_CLIENT_IDS[provider] ||
      (provider === "spotify" ? "6619fbf6315e4e68948dc08532251912" : provider === "discord" ? "1545139931154878464" : "");

    if (!resolvedClientId) return;
    handled.current = true;

    const clientSecret = getField(provider, "clientSecret");
    let token: string | { codeVerifier?: string; clientSecret?: string } | undefined = clientSecret || undefined;
    if (provider === "spotify") {
      const verifier = typeof window !== "undefined" ? localStorage.getItem(`ethone:oauth:verifier:${provider}`) : null;
      if (!verifier) {
        setStatus("Code verifier manquant, reconnectez-vous.");
        const url = new URL(window.location.href);
        url.search = "";
        window.history.replaceState({}, "", url);
        setTimeout(() => setStatus(null), 5000);
        return;
      }
      token = { codeVerifier: verifier };
    }
    exchangeCode(provider, code, resolvedClientId, token)
      .then((res) => {
        try {
          localStorage.setItem(`ethone:clientId:${provider}`, resolvedClientId);
          localStorage.setItem(`ethone:connected:${provider}`, "true");
          localStorage.removeItem(`ethone:oauth:verifier:${provider}`);
          const tokenData = res?.data ?? res;
          if (tokenData && typeof tokenData === "object") {
            const accessToken = (tokenData as Record<string, string>).access_token || (tokenData as Record<string, string>).token;
            const refreshToken = (tokenData as Record<string, string>).refresh_token;
            if (accessToken) {
              localStorage.setItem(`ethone:token:${provider}`, accessToken);
              if (provider === "spotify") {
                localStorage.setItem("spotify_access_token", accessToken);
                localStorage.setItem("ethone:connected:spotify", "true");
              }
              setField(provider, "accessToken", accessToken);
            } else if (provider === "spotify") {
              // The Worker now exchanges and persists the Spotify access/refresh
              // tokens entirely server-side (they're never returned to the
              // browser) — every /api/spotify/* route re-derives them from that
              // stored pair. Any access/refresh token still cached locally at
              // this point is a leftover from a PREVIOUS connection and is no
              // longer valid for the account that was just (re)linked: leaving
              // it behind would make useNowPlaying try it first, get a 401,
              // fail to refresh it (its matching refresh token is equally
              // stale), and only then fall back to the Worker route — so purge
              // it now instead of waiting for that to happen on the next poll.
              localStorage.removeItem("ethone:token:spotify");
              localStorage.removeItem("spotify_access_token");
              localStorage.removeItem("ethone:cred:spotify:accessToken");
              localStorage.removeItem("ethone:cred:spotify:token");
              localStorage.setItem("ethone:connected:spotify", "true");
            }
            if (refreshToken) {
              localStorage.setItem(`ethone:refresh_token:${provider}`, refreshToken);
              if (provider === "spotify") {
                localStorage.setItem("spotify_refresh_token", refreshToken);
                localStorage.setItem("ethone:cred:spotify:refreshToken", refreshToken);
              }
            } else if (provider === "spotify") {
              localStorage.removeItem("ethone:refresh_token:spotify");
              localStorage.removeItem("spotify_refresh_token");
              localStorage.removeItem("ethone:cred:spotify:refreshToken");
            }
          }
        } catch {}
        setUserState(`clientId:${provider}`, resolvedClientId).catch(() => {});
        if (provider === "spotify") {
          update({ liveSpotifyClientId: resolvedClientId, liveNowPlayingSource: "spotify" } as never);
        }
        if (provider === "discord") {
          localStorage.setItem("ethone:connected:discord", "true");
          const tokenData = res?.data ?? res;
          if (tokenData && typeof tokenData === "object") {
            try {
              localStorage.setItem("ethone:discord:profile", JSON.stringify(tokenData));
              if ((tokenData as any).guilds) {
                localStorage.setItem("ethone:discord:guilds", JSON.stringify((tokenData as any).guilds));
              }
            } catch {}
          }
          const discordUser = (tokenData as any)?.user || (tokenData as any)?.data?.user;
          const discordUserId = discordUser?.id || (tokenData as any)?.userId;
          if (discordUserId) {
            localStorage.setItem("ethone:pub:discord:liveLanyardUserId", discordUserId);
            localStorage.setItem("ethone:cred:discord:userId", discordUserId);
            localStorage.setItem("ethone:pub:lanyardUserId", discordUserId);
            update({ liveLanyardUserId: discordUserId } as never);
          }
          const tokenStr = (tokenData as Record<string, string>)?.access_token || (tokenData as Record<string, string>)?.token;
          if (tokenStr && !discordUserId) {
            fetch("https://discord.com/api/v10/users/@me", {
              headers: { Authorization: `Bearer ${tokenStr}` },
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((u) => {
                if (u?.id) {
                  localStorage.setItem("ethone:pub:discord:liveLanyardUserId", u.id);
                  localStorage.setItem("ethone:cred:discord:userId", u.id);
                  localStorage.setItem("ethone:pub:lanyardUserId", u.id);
                  update({ liveLanyardUserId: u.id } as never);
                }
              })
              .catch(() => {});
          }
        }
        if (provider === "youtube") update({ liveYoutubeClientId: resolvedClientId } as never);
        if (provider === "reddit") update({ liveRedditClientId: resolvedClientId } as never);
        if (provider === "google-calendar") update({ calendarClientId: resolvedClientId } as never);
        if (provider === "google-drive") update({ driveClientId: resolvedClientId } as never);

        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("v8:connection-updated", { detail: { provider, connected: true } }));
          window.dispatchEvent(new CustomEvent("v8:refresh-connections", { detail: { provider, connected: true } }));
          window.dispatchEvent(new Event("storage"));
        }
        setStatus("Compte connecté.");
      })
      .catch((err) => {
        // The exchange genuinely failed (bad code, revoked app, Worker error, etc.).
        // Do not mark the provider as "connected" here: that previously papered
        // over real failures (including the now-removed insecure client-side
        // fallbacks) and made the UI lie about the actual connection state.
        console.warn("OAuth exchange error:", err);
        setStatus(err?.message || "Échec de connexion");
      })
      .finally(() => {
        const url = new URL(window.location.href);
        url.search = "";
        window.history.replaceState({}, "", url);
        setTimeout(() => setStatus(null), 4000);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [update]);

  if (!status) return null;

  return (
    <div className="fixed right-4 top-14 z-[80] rounded-[var(--panel-radius)] border border-[var(--panel-border)] bg-[var(--panel-bg)] px-4 py-2 text-sm shadow-xl backdrop-blur-[var(--panel-blur)]">
      {status}
    </div>
  );
}
