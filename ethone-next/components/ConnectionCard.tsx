"use client";

import { useMemo, useState } from "react";
import FeaturedService from "@/components/connections/FeaturedService";
import { useI18n } from "@/lib/hooks/useI18n";
import { useSettings } from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import { startOAuthConnect, PROVIDERS as OAUTH_PROVIDERS, OAUTH_APP_CLIENT_IDS } from "@/lib/oauth";
import { getIntegrationConfig } from "@/lib/integrations.config";
import type { Integration } from "@/lib/integrations";
import { isConfigured, type PingResult } from "@/lib/connection-config";
import ServiceIcon from "@/components/ServiceIcon";
import ConnectionGuideModal from "@/components/ConnectionGuideModal";
import ConnectionDetailDrawer from "@/components/ConnectionDetailDrawer";

export type SyncEvent = {
  type: "connected" | "disconnected" | "synced" | "error";
  at: number;
  message?: string;
};

export default function ConnectionCard({
  integration,
  featured = false,
  clientId,
  credentialConnected,
  oauthConnected,
  health,
  onTest,
  onDisconnect,
}: {
  integration: Integration;
  featured?: boolean;
  clientId: string;
  onClientIdChange: (id: string, value: string) => void;
  credentialConnected: Record<string, boolean>;
  oauthConnected: Record<string, boolean>;
  credentials: { save: (provider: string, cred: never) => Promise<unknown>; remove: (provider: string) => Promise<void> };
  health?: PingResult;
  onTest?: (id: string) => void;
  onDisconnect?: (id: string) => void;
}) {
  const i18n = useI18n();
  const { settings, update } = useSettings();
  const { error: showError } = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const config = useMemo(() => getIntegrationConfig(integration.id), [integration.id]);
  const isConnected = isConfigured(integration, settings, credentialConnected, oauthConnected);

  const handleQuickConnect = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!OAUTH_PROVIDERS[integration.id]) {
      setDrawerOpen(true);
      return;
    }
    const currentId =
      clientId ||
      (settings as unknown as Record<string, string>)[`${integration.id}ClientId`] ||
      (typeof window !== "undefined" ? localStorage.getItem(`ethone:clientId:${integration.id}`) : "") ||
      OAUTH_APP_CLIENT_IDS[integration.id] ||
      "";

    if (!currentId.trim() && !OAUTH_APP_CLIENT_IDS[integration.id]) {
      setDrawerOpen(true);
      return;
    }
    // Secret côté serveur (GitHub, Discord, Google, Notion…) : seul l'identifiant de l'app officielle ETHONE fonctionne.
    // Un ancien identifiant personnalisé resté en local faisait échouer l'échange sans rien enregistrer.
    const official = integration.id !== "spotify" ? OAUTH_APP_CLIENT_IDS[integration.id] : "";
    const effectiveId = official || currentId.trim() || OAUTH_APP_CLIENT_IDS[integration.id];
    setConnecting(true);
    try {
      if (integration.id === "spotify") update({ liveSpotifyClientId: effectiveId, liveNowPlayingSource: "spotify" } as never);
      if (integration.id === "youtube") update({ liveYoutubeClientId: effectiveId } as never);
      if (integration.id === "google-calendar") update({ calendarClientId: effectiveId } as never);
      if (integration.id === "google-drive") update({ driveClientId: effectiveId } as never);
      const authUrl = await startOAuthConnect(integration.id, effectiveId, { provider: integration.id, clientId: effectiveId });
      if (authUrl) {
        window.location.href = authUrl;
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : "Erreur de connexion");
      setConnecting(false);
    }
  };

  return (
    <>
      {featured ? (
        <FeaturedService
          integration={integration}
          connected={isConnected}
          busy={connecting}
          onOpen={() => setDrawerOpen(true)}
          onAction={() => (isConnected ? setDrawerOpen(true) : handleQuickConnect())}
        />
      ) : (
        <div className="svc-row">
          <button type="button" className="svc-row__main" onClick={() => setDrawerOpen(true)}>
            <span className="svc-icon">
              <ServiceIcon id={integration.id} icon={integration.icon} className="h-8 w-8" colored />
            </span>
            <span className="svc-row__text">
              <strong>{integration.name}</strong>
              <span data-error={health?.status === "error"}>
                {health?.status === "error" ? i18n("svcError", "Ne répond pas") : config?.description || integration.description}
              </span>
            </span>
          </button>
          <button
            type="button"
            className="svc-get"
            data-on={isConnected}
            disabled={connecting}
            aria-label={`${isConnected ? i18n("svcManage", "Gérer") : i18n("svcConnect", "Connecter")} ${integration.name}`}
            onClick={() => (isConnected ? setDrawerOpen(true) : handleQuickConnect())}
          >
            {isConnected ? i18n("svcManage", "Gérer") : i18n("svcConnect", "Connecter")}
          </button>
        </div>
      )}

      {/* Configuration & Detail Drawer */}
      <ConnectionDetailDrawer
        integration={integration}
        config={config}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        status={isConnected ? "connected" : health?.status || "unconfigured"}
        health={health}
        history={[]}
        onTest={() => onTest?.(integration.id)}
        onConnect={() => handleQuickConnect()}
        onDisconnect={() => onDisconnect?.(integration.id)}
        onGuide={() => setShowGuide(true)}
      />

      {/* Step by Step Guide Modal */}
      <ConnectionGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        integrationId={integration.id}
        origin={typeof window !== "undefined" ? window.location.origin : ""}
        copied={null}
        onCopy={() => {}}
      />
    </>
  );
}
