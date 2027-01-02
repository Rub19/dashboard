"use client";

import ClientImage from "@/components/ClientImage";
import ServiceIcon from "@/components/ServiceIcon";
import { useLiveData } from "@/lib/hooks/useLiveData";
import { useI18n } from "@/lib/hooks/useI18n";
import type { Integration } from "@/lib/integrations";

export const FEATURED = ["spotify", "discord"];

type Props = { integration: Integration; connected: boolean; busy: boolean; onOpen: () => void; onAction: () => void };

export default function FeaturedService({ integration, connected, busy, onOpen, onAction }: Props) {
  const i18n = useI18n();
  const live = useLiveData();
  const spotify = integration.id === "spotify";
  const track = spotify && connected ? live.nowPlaying : null;
  const cover = track?.cover || track?.artworkUrl;
  const presence = !spotify && connected ? live.lanyard : null;
  const activity = presence?.activities?.find((entry) => entry.name !== "Custom Status")?.name;
  const states: Record<string, string> = {
    online: i18n("svcOnline", "En ligne"),
    idle: i18n("svcIdle", "Absent"),
    dnd: i18n("svcBusy", "Ne pas déranger"),
    offline: i18n("svcOffline", "Hors ligne"),
  };
  const line = !connected
    ? spotify
      ? i18n("svcSpotifyPitch", "Ta musique en cours, avec la pochette et les commandes, sur ton accueil.")
      : i18n("svcDiscordPitch", "Ton statut et le jeu en cours, affichés dans Ethone.")
    : spotify
      ? track?.title
        ? [track.title, track.artist].filter(Boolean).join(", ")
        : i18n("deckMusicEmpty", "Rien en lecture")
      : activity || (presence?.discord_status ? states[presence.discord_status] : i18n("svcConnected", "Connecté"));

  return (
    <article className="svc-hero" data-service={integration.id}>
      {cover && (
        <span className="cover-wash" aria-hidden="true">
          <ClientImage src={cover} alt="" fill className="object-cover" />
        </span>
      )}
      <button type="button" className="svc-hero__main" onClick={onOpen}>
        {cover ? (
          <ClientImage src={cover} alt="" width={96} height={96} className="svc-hero__cover" />
        ) : (
          <ServiceIcon id={integration.id} icon={integration.icon} colored={false} className="svc-hero__logo" />
        )}
        <span>
          <strong>{integration.name}</strong>
          <span>{line}</span>
        </span>
      </button>
      <button type="button" className="svc-hero__action" disabled={busy} onClick={onAction}>
        {connected ? i18n("svcManage", "Gérer") : i18n("svcConnect", "Connecter")}
      </button>
    </article>
  );
}
