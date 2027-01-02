"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { fetchWorker } from "@/lib/api";
import { useI18n } from "@/lib/hooks/useI18n";
import { useSettings } from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import { useProviderCredentials } from "@/lib/hooks/useProviderCredentials";
import { FEATURED } from "@/components/connections/FeaturedService";
import { Icon } from "@/lib/icons";
import { INTEGRATION_CATEGORIES, INTEGRATIONS } from "@/lib/integrations";
import { isConfigured, pingIntegration, type PingResult } from "@/lib/connection-config";
import { getIntegrationConfig } from "@/lib/integrations.config";
import ConnectionCard from "@/components/ConnectionCard";

function clientIdFromStorage(provider: string): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(`ethone:clientId:${provider}`) || "";
  } catch {
    return "";
  }
}

export default function IntegrationsSettings() {
  const [filter, setFilter] = useState("all");
  const [connected, setConnected] = useState<Record<string, boolean>>({});
  const [clientIds, setClientIds] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState<Record<string, PingResult>>({});
  const [testingAll, setTestingAll] = useState(false);
  const [search, setSearch] = useState("");

  const i18n = useI18n();
  const { settings, update } = useSettings();
  const { success: toastSuccess } = useToast();
  const credentials = useProviderCredentials();
  const searchParams = useSearchParams();

  useEffect(() => {
    const service = searchParams?.get("service");
    if (!service) return;
    const integration = INTEGRATIONS.find((i) => i.id === service);
    setSearch("");
    if (!integration) {
      setFilter("all");
      return;
    }
    setFilter(integration.category || "all");
  }, [searchParams]);

  useEffect(() => {
    setClientIds((prev) => ({
      ...prev,
      spotify: settings.liveSpotifyClientId || clientIdFromStorage("spotify") || prev.spotify || "",
      youtube: settings.liveYoutubeClientId || clientIdFromStorage("youtube") || prev.youtube || "",
      reddit: settings.liveRedditClientId || clientIdFromStorage("reddit") || prev.reddit || "",
      "google-calendar": settings.calendarClientId || clientIdFromStorage("google-calendar") || prev["google-calendar"] || "",
      "google-drive": settings.driveClientId || clientIdFromStorage("google-drive") || prev["google-drive"] || "",
    }));
  }, [settings.liveSpotifyClientId, settings.liveYoutubeClientId, settings.liveRedditClientId, settings.calendarClientId, settings.driveClientId]);

  useEffect(() => {
    setLoading(true);
    fetchWorker("/api/connections")
      .then((res) => {
        const rows = Array.isArray(res?.data) ? res.data : [];
        const map: Record<string, boolean> = {};
        rows.forEach((row: { provider: string; connected: boolean }) => {
          map[row.provider] = row.connected;
        });

        // Ensure connections saved locally are preserved and authoritative for client-side integrations
        if (typeof window !== "undefined") {
          INTEGRATIONS.forEach((i) => {
            if (localStorage.getItem(`ethone:connected:${i.id}`) === "true") {
              map[i.id] = true;
            }
          });
        }

        setConnected(map);
      })
      .catch(() => {
        const map: Record<string, boolean> = {};
        if (typeof window !== "undefined") {
          INTEGRATIONS.forEach((i) => {
            if (localStorage.getItem(`ethone:connected:${i.id}`) === "true") {
              map[i.id] = true;
            }
          });
        }
        setConnected(map);
      })
      .finally(() => setLoading(false));
  }, [i18n]);

  const configuredMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    INTEGRATIONS.forEach((integration) => {
      map[integration.id] = isConfigured(integration, settings, credentials.connected, connected);
    });
    return map;
  }, [settings, credentials.connected, connected]);

  const myConnections = useMemo(
    () => INTEGRATIONS.filter((integration) => configuredMap[integration.id]),
    [configuredMap]
  );

  const healthCounts = useMemo(() => {
    let connectedCount = 0;
    let errorCount = 0;
    INTEGRATIONS.forEach((i) => {
      if (health[i.id]?.status === "error") {
        errorCount++;
      } else if (configuredMap[i.id]) {
        connectedCount++;
      }
    });
    return { connectedCount, errorCount };
  }, [configuredMap, health]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = INTEGRATIONS;

    if (filter === "connected") {
      list = list.filter((i) => configuredMap[i.id]);
    } else if (filter === "error") {
      list = list.filter((i) => health[i.id]?.status === "error");
    } else if (filter !== "all") {
      list = list.filter((i) => i.category === filter);
    }

    if (q) {
      list = list.filter((i) => {
        const config = getIntegrationConfig(i.id);
        const haystack = [
          i.name,
          i.id,
          i.description,
          i.category,
          config?.badge || "",
          config?.description || "",
        ].join(" ").toLowerCase();
        return haystack.includes(q);
      });
    }
    return list;
  }, [filter, search, configuredMap, health]);

  const testOne = useCallback(
    async (id: string) => {
      const integration = INTEGRATIONS.find((i) => i.id === id);
      if (!integration) return;
      const result = await pingIntegration(integration, settings, clientIds, credentials.connected, connected);
      setHealth((prev) => ({ ...prev, [id]: result }));
    },
    [settings, clientIds, credentials.connected, connected]
  );

  const testAll = useCallback(async () => {
    setTestingAll(true);
    try {
      const results = await Promise.all(
        INTEGRATIONS.map(async (integration) => ({
          id: integration.id,
          result: await pingIntegration(integration, settings, clientIds, credentials.connected, connected),
        }))
      );
      const next: Record<string, PingResult> = {};
      results.forEach(({ id, result }) => {
        next[id] = result;
      });
      setHealth(next);
    } finally {
      setTestingAll(false);
    }
  }, [settings, clientIds, credentials.connected, connected]);

  useEffect(() => {
    const handleTestAllEvent = () => {
      void testAll();
    };
    const handleConnectionUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.provider) {
        setConnected((prev) => ({
          ...prev,
          [detail.provider]: detail.connected !== false,
        }));
      }
      if (typeof window !== "undefined") {
        setConnected((prev) => {
          const next = { ...prev };
          INTEGRATIONS.forEach((i) => {
            if (localStorage.getItem(`ethone:connected:${i.id}`) === "true") {
              next[i.id] = true;
            }
          });
          return next;
        });
      }
    };

    window.addEventListener("v8:test-all-connections", handleTestAllEvent);
    window.addEventListener("v8:connection-updated", handleConnectionUpdated);
    window.addEventListener("v8:refresh-connections", handleConnectionUpdated);
    window.addEventListener("storage", handleConnectionUpdated);

    return () => {
      window.removeEventListener("v8:test-all-connections", handleTestAllEvent);
      window.removeEventListener("v8:connection-updated", handleConnectionUpdated);
      window.removeEventListener("v8:refresh-connections", handleConnectionUpdated);
      window.removeEventListener("storage", handleConnectionUpdated);
    };
  }, [testAll]);

  const handleClientIdChange = useCallback((id: string, value: string) => {
    setClientIds((prev) => ({ ...prev, [id]: value }));
    try {
      localStorage.setItem(`ethone:clientId:${id}`, value);
    } catch {}
  }, []);

  const handleDisconnect = useCallback(
    async (id: string) => {
      // 1. Remove from localStorage
      if (typeof window !== "undefined") {
        localStorage.removeItem(`ethone:connected:${id}`);
        localStorage.removeItem(`ethone:token:${id}`);
        localStorage.removeItem(`ethone:refresh_token:${id}`);
        localStorage.removeItem(`ethone:clientId:${id}`);
        localStorage.removeItem(`ethone:pub:${id}`);
        localStorage.removeItem(`ethone:cred:${id}`);
        Object.keys(localStorage).forEach((key) => {
          if (key.startsWith(`ethone:pub:${id}:`) || key.startsWith(`ethone:cred:${id}:`)) {
            localStorage.removeItem(key);
          }
        });
        // Spotify additionally persists a few legacy, unprefixed key names
        // (predating the `ethone:` namespace) that the generic removals above
        // don't match. Leaving them behind resurrects a stale, invalid access
        // token on the very next reload/reconnect.
        if (id === "spotify") {
          localStorage.removeItem("spotify_access_token");
          localStorage.removeItem("spotify_refresh_token");
        }
      }

      // 2. Remove credentials
      await credentials.remove(id).catch(() => {});

      // 3. Clear settings keys
      const settingsPatch: Record<string, string> = {};
      if (id === "spotify") {
        settingsPatch.liveSpotifyClientId = "";
        settingsPatch.liveNowPlayingSource = "none";
      } else if (id === "discord") {
        settingsPatch.liveLanyardUserId = "";
      } else if (id === "youtube") {
        settingsPatch.liveYoutubeClientId = "";
      } else if (id === "reddit") {
        settingsPatch.liveRedditClientId = "";
      } else if (id === "google-calendar") {
        settingsPatch.calendarClientId = "";
      } else if (id === "google-drive") {
        settingsPatch.driveClientId = "";
      } else if (id === "steam") {
        settingsPatch.liveSteamId = "";
        settingsPatch.liveSteamAppId = "";
      } else if (id === "lastfm") {
        settingsPatch.liveLastfmUsername = "";
      } else if (id === "twitch") {
        settingsPatch.liveTwitchLogin = "";
      } else if (id === "minecraft") {
        settingsPatch.liveMinecraftUsername = "";
      } else if (id === "weather") {
        settingsPatch.liveWeatherCity = "";
      } else if (id === "bluesky") {
        settingsPatch.liveBlueskyHandle = "";
      } else if (id === "riot") {
        settingsPatch.liveTrackerRiotName = "";
        settingsPatch.liveTrackerRiotTag = "";
      }
      if (Object.keys(settingsPatch).length > 0) {
        update(settingsPatch as never);
      }

      // 4. Update local component state
      setConnected((prev) => ({ ...prev, [id]: false }));
      setClientIds((prev) => ({ ...prev, [id]: "" }));
      setHealth((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });

      // 5. Tell worker to revoke / delete connection
      void fetchWorker("/api/connections/disconnect", {
        method: "POST",
        body: JSON.stringify({ provider: id }),
      }).catch(() => {});

      // 6. Broadcast event for other components and hooks
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("v8:connection-updated", {
            detail: { provider: id, connected: false },
          })
        );
      }

      const integration = INTEGRATIONS.find((i) => i.id === id);
      toastSuccess(`Déconnecté de ${integration?.name || id}`);
    },
    [credentials, update, toastSuccess]
  );

  const browsing = filter === "all" && !search.trim();
  const card = (integration: (typeof INTEGRATIONS)[number], featured = false) => (
    <ConnectionCard
      key={integration.id}
      integration={integration}
      featured={featured}
      clientId={clientIds[integration.id] || ""}
      onClientIdChange={handleClientIdChange}
      credentialConnected={credentials.connected}
      oauthConnected={connected}
      credentials={credentials}
      health={health[integration.id]}
      onTest={testOne}
      onDisconnect={handleDisconnect}
    />
  );
  const sections = browsing
    ? [
        { id: "connected", label: i18n("svcYours", "Tes services"), items: myConnections.filter((entry) => !FEATURED.includes(entry.id)) },
        ...INTEGRATION_CATEGORIES.filter((category) => category.id !== "all").map((category) => ({
          id: category.id,
          label: i18n(`svcCat_${category.id}`, category.label),
          items: INTEGRATIONS.filter((entry) => entry.category === category.id && !FEATURED.includes(entry.id) && !configuredMap[entry.id]),
        })),
      ]
    : [{ id: filter, label: "", items: filtered }];
  const filters = [
    ...INTEGRATION_CATEGORIES.map((category) => ({ id: category.id, label: i18n(`svcCat_${category.id}`, category.label) })),
    ...(healthCounts.errorCount > 0 ? [{ id: "error", label: i18n("svcErrors", "À vérifier") }] : []),
  ];

  return (
    <div className="svc">
      <header className="tasks-head">
        <h1>{i18n("connections")}</h1>
        <p>{myConnections.length === 0 ? i18n("svcNone", "Relie tes services, ils s'affichent sur ton accueil.") : i18n("svcCount", "{count} sur {total} reliés").replace("{count}", String(myConnections.length)).replace("{total}", String(INTEGRATIONS.length))}</p>
      </header>
      <div className="svc-tools">
        <label className="tasks-search">
          <Icon name="search" className="h-5 w-5" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={i18n("search")} aria-label={i18n("svcSearch", "Chercher un service")} />
        </label>
        <button type="button" className="tasks-plan" onClick={testAll} disabled={testingAll}>
          {testingAll ? i18n("svcTesting", "Vérification…") : i18n("svcTest", "Tout vérifier")}
        </button>
        <Link href="/extension/" className="tasks-plan">
          {i18n("svcExtension", "Extension Chrome")}
        </Link>
      </div>
      <div className="svc-filters" role="group" aria-label={i18n("categories", "Catégories")}>
        {filters.map((entry) => (
          <button key={entry.id} type="button" aria-pressed={filter === entry.id} onClick={() => setFilter(entry.id)}>
            {entry.label}
          </button>
        ))}
      </div>
      {browsing && <div className="svc-heroes">{INTEGRATIONS.filter((entry) => FEATURED.includes(entry.id)).map((entry) => card(entry, true))}</div>}
      {sections
        .filter((section) => section.items.length > 0)
        .map((section) => (
          <section key={section.id} className="svc-section">
            {section.label && <h2>{section.label}</h2>}
            <div className="svc-grid">{section.items.map((entry) => card(entry))}</div>
          </section>
        ))}
      {!loading && !browsing && filtered.length === 0 && (
        <div className="tasks-empty">
          <p>{i18n("svcNoMatch", "Aucun service ne correspond.")}</p>
          <button
            type="button"
            className="tasks-plan"
            onClick={() => {
              setSearch("");
              setFilter("all");
            }}
          >
            {i18n("svcShowAll", "Tout afficher")}
          </button>
        </div>
      )}
    </div>
  );
}
