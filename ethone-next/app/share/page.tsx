"use client";

import { Suspense } from "react";
import PublicLink, { CopyLink } from "@/components/files/PublicLink";
import { useSettings } from "@/components/SettingsProvider";
import { WORKER_URL } from "@/lib/api";
import { formatBytes } from "@/lib/files";
import { Icon } from "@/lib/icons";

type Share = {
  share: { expiresAt?: string | null; maxDownloads?: number | null; downloadCount?: number };
  file: { name: string; size: number; mimeType: string; brain_summary?: string };
};

function SharedFile() {
  const { settings } = useSettings();
  return (
    <PublicLink<Share> kind="shares" title={() => undefined}>
      {({ share, file }, query, t) => {
        const left = share.maxDownloads ? Math.max(0, share.maxDownloads - (share.downloadCount ?? 0)) : null;
        return (
          <>
            <div className="public-file">
              <Icon name={file.mimeType?.startsWith("image/") ? "image" : "file-text"} />
              <strong>{file.name}</strong>
              <span>{formatBytes(file.size)}</span>
              {file.brain_summary && <p>{file.brain_summary}</p>}
            </div>
            <a className="auth-submit" href={`${WORKER_URL}/api/cloud/shares/download?${query}`} target="_blank" rel="noreferrer">
              {t("download")}
            </a>
            {(share.expiresAt || left !== null) && (
              <ul className="public-limits">
                {share.expiresAt && <li>{t("until", { date: new Date(share.expiresAt).toLocaleDateString(settings.language, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) })}</li>}
                {left !== null && <li>{t(left === 1 ? "leftOne" : "left", { n: left })}</li>}
              </ul>
            )}
            <CopyLink t={t} />
          </>
        );
      }}
    </PublicLink>
  );
}

export default function SharePage() {
  return (
    <Suspense>
      <SharedFile />
    </Suspense>
  );
}
