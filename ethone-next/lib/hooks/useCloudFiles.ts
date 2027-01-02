"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchWorker, uploadWorker } from "../api";
import { activityJournal } from "@/lib/activity-journal";
import { useCloudCache } from "./useCloudCache";
import { useLivePoll } from "./useLivePoll";

export type CloudFile = {
  id: string;
  driveFileId: string;
  parentId: string | null;
  driveParentId: string | null;
  name: string;
  mimeType: string;
  isFolder: boolean;
  size: number;
  webViewLink?: string;
  thumbnailLink?: string;
  iconUrl?: string;
  trashed: boolean;
  tags: string[];
  brainSummary?: string;
  createdAt?: string;
  updatedAt?: string;
  isFavorite: boolean;
};

export type Quota = {
  used: number;
  total: number;
};

import { useConnections } from "@/lib/hooks/useConnections";
import { supabase } from "@/lib/supabase";

function getLocalFiles(userId?: string): CloudFile[] {
  if (typeof window === "undefined") return [];
  const key = userId ? `ethone:local:cloud-files-v2:${userId}` : "ethone:local:cloud-files-v2:guest";
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function saveLocalFiles(files: CloudFile[], userId?: string) {
  if (typeof window === "undefined") return;
  const key = userId ? `ethone:local:cloud-files-v2:${userId}` : "ethone:local:cloud-files-v2:guest";
  try {
    localStorage.setItem(key, JSON.stringify(files));
  } catch {}
}

export function useCloudFiles(clientId?: string) {
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setCurrentUserId(data?.session?.user?.id);
    });
    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUserId(session?.user?.id);
    });
    return () => {
      authSub?.subscription?.unsubscribe();
    };
  }, []);

  const [files, setFiles] = useState<CloudFile[]>(() => getLocalFiles());

  useEffect(() => {
    setFiles(getLocalFiles(currentUserId));
  }, [currentUserId]);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [trashed, setTrashed] = useState(false);
  const [favorites, setFavorites] = useState(false);
  const [query, setQuery] = useState("");
  const { cache } = useCloudCache();
  const [cacheLoaded, setCacheLoaded] = useState(false);

  const params = useMemo(() => {
    const p = new URLSearchParams();
    if (parentId) p.set("parentId", parentId);
    if (trashed) p.set("trashed", "true");
    if (query) p.set("q", query);
    p.set("limit", "100");
    return p.toString();
  }, [parentId, trashed, query]);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWorker(`/api/cloud/files?${params}`);
      const list = Array.isArray(res?.data?.files) ? res.data.files : [];
      setFiles(list);
      saveLocalFiles(list, currentUserId);
      setError(null);
      if (cache && !query.trim() && !trashed && !favorites) {
        await cache.setFiles(list as Record<string, unknown>[]);
      }
    } catch (err) {
      const local = getLocalFiles(currentUserId);
      if (local && local.length > 0) {
        setFiles(local);
      } else if (cache && !query.trim() && !trashed) {
        try {
          const cached = await (favorites ? cache.getFavorites() : cache.getFiles());
          if (cached && cached.length > 0) {
            setFiles(cached as CloudFile[]);
          }
        } catch {}
      }
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      if (!msg.includes("auth") && !msg.includes("session") && !msg.includes("401")) {
        setError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setLoading(false);
    }
  }, [params, cache, query, trashed, favorites, currentUserId]);

  const fetchFavorites = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWorker("/api/cloud/files/favorites");
      const list = Array.isArray(res?.data) ? res.data : [];
      setFiles(list);
      saveLocalFiles(list, currentUserId);
      setError(null);
      if (cache) {
        await cache.setFavorites(list as Record<string, unknown>[]);
      }
    } catch (err) {
      const local = getLocalFiles(currentUserId);
      if (local && local.length > 0) {
        setFiles(local.filter((f) => f.isFavorite));
      } else if (cache) {
        try {
          const cached = await cache.getFavorites();
          if (cached && cached.length > 0) {
            setFiles(cached as CloudFile[]);
          }
        } catch {}
      }
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      if (!msg.includes("auth") && !msg.includes("session") && !msg.includes("401")) {
        setError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setLoading(false);
    }
  }, [cache, currentUserId]);

  const reload = useCallback(() => {
    if (favorites) return fetchFavorites();
    return fetchList();
  }, [favorites, fetchFavorites, fetchList]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      if (cache && !cacheLoaded && !query.trim() && !trashed) {
        const cached = await (favorites ? cache.getFavorites() : cache.getFiles());
        if (cached?.length) {
          setFiles(cached as CloudFile[]);
        }
        setCacheLoaded(true);
      }
      await reload();
    }
    init();
  }, [reload, cache, cacheLoaded, query, trashed, favorites]);

  useLivePoll(reload, { minGapMs: 10000 });

  const { connected: connectedProviders, loaded: connectionsLoaded } = useConnections();
  const driveConnected = connectionsLoaded && connectedProviders.has("google-drive");

  const fetchQuota = useCallback(async () => {
    // Sans compte Google Drive relié, le Worker répond 401 : inutile d'interroger.
    if (!clientId || !driveConnected) return;
    try {
      const res = await fetchWorker(`/api/google-drive/quota?clientId=${encodeURIComponent(clientId)}`);
      const data = res?.data || res;
      // Le Worker renvoie { usage, limit } (Google Drive) ; « limit » vaut 0 quand le stockage est illimité.
      const used = typeof data?.used === "number" ? data.used : data?.usage;
      const total = typeof data?.total === "number" ? data.total : data?.limit;
      if (typeof used === "number" && typeof total === "number") {
        setQuota({ used, total });
      }
    } catch {
      setQuota(null);
    }
  }, [clientId, driveConnected]);

  useEffect(() => {
    fetchQuota();
  }, [fetchQuota]);

  async function syncWithDrive(filesToSync?: CloudFile[]) {
    if (!clientId) return null;
    let files = filesToSync;
    if (!files) {
      const listRes = await fetchWorker(`/api/google-drive/files?clientId=${encodeURIComponent(clientId)}&pageSize=200`);
      const raw = Array.isArray(listRes?.data?.files) ? listRes.data.files : [];
      files = raw.map((f: Record<string, unknown>) => ({
        driveFileId: String(f.id || ""),
        driveParentId: Array.isArray(f.parents) && f.parents.length ? String(f.parents[0]) : null,
        name: String(f.name || ""),
        mimeType: String(f.mimeType || "application/octet-stream"),
        isFolder: Boolean(f.isFolder),
        size: Number(f.size) || 0,
        webViewLink: f.webViewLink ? String(f.webViewLink) : undefined,
        thumbnailLink: f.thumbnailLink ? String(f.thumbnailLink) : undefined,
        iconUrl: f.iconUrl ? String(f.iconUrl) : undefined,
        md5Checksum: f.md5Checksum ? String(f.md5Checksum) : undefined,
        trashed: Boolean(f.trashed),
        createdAt: f.createdTime ? String(f.createdTime) : undefined,
        date: f.modifiedTime ? String(f.modifiedTime) : undefined,
      })) as CloudFile[];
    }
    const res = await fetchWorker("/api/cloud/files/sync", {
      method: "POST",
      body: JSON.stringify({ clientId, files }),
    });
    await reload();
    return res?.data;
  }

  async function change(edit: (list: CloudFile[]) => CloudFile[], work: () => Promise<unknown>) {
    setFiles((prev) => {
      const next = edit(prev);
      saveLocalFiles(next, currentUserId);
      return next;
    });
    try {
      await work();
    } finally {
      await reload();
    }
  }

  const patchCloud = (driveFileId: string, patch: Record<string, unknown>) =>
    fetchWorker(`/api/cloud/file?driveFileId=${encodeURIComponent(driveFileId)}`, { method: "PATCH", body: JSON.stringify(patch) });

  const patchLocal = (driveFileId: string, patch: Partial<CloudFile>) => (list: CloudFile[]) =>
    list.map((file) => (file.driveFileId === driveFileId ? { ...file, ...patch } : file));

  const isLink = (driveFileId: string) => driveFileId.startsWith("link-");

  async function updateFile(driveFileId: string, patch: { name?: string; parentId?: string | null; trashed?: boolean; tags?: string[]; brainSummary?: string }) {
    await change(patchLocal(driveFileId, patch), async () => {
      if (clientId && patch.name && !isLink(driveFileId)) {
        await fetchWorker("/api/google-drive/files/update", {
          method: "PATCH",
          body: JSON.stringify({ clientId, fileId: driveFileId, name: patch.name, addParents: [], removeParents: [] }),
        });
      }
      await patchCloud(driveFileId, patch);
    });
  }

  async function renameFile(driveFileId: string, name: string) {
    return updateFile(driveFileId, { name });
  }

  async function moveFile(driveFileId: string, newParentId: string | null, currentParentId?: string | null) {
    await change(patchLocal(driveFileId, { parentId: newParentId, driveParentId: newParentId }), async () => {
      if (clientId && !isLink(driveFileId)) {
        await fetchWorker("/api/google-drive/files/update", {
          method: "PATCH",
          body: JSON.stringify({ clientId, fileId: driveFileId, addParents: newParentId ? [newParentId] : [], removeParents: currentParentId ? [currentParentId] : [] }),
        });
      }
      await patchCloud(driveFileId, { parentId: newParentId });
    });
  }

  async function trashFile(driveFileId: string) {
    await change(patchLocal(driveFileId, { trashed: true }), async () => {
      if (clientId && !isLink(driveFileId)) {
        await fetchWorker("/api/google-drive/files/trash", { method: "POST", body: JSON.stringify({ clientId, fileId: driveFileId }) });
      }
      await patchCloud(driveFileId, { trashed: true });
    });
  }

  async function restoreFile(driveFileId: string) {
    await change(patchLocal(driveFileId, { trashed: false }), () => patchCloud(driveFileId, { trashed: false }));
  }

  async function deleteFile(driveFileId: string) {
    await change((list) => list.filter((file) => file.driveFileId !== driveFileId), async () => {
      if (clientId && !isLink(driveFileId)) {
        await fetchWorker(`/api/google-drive/files/delete?clientId=${encodeURIComponent(clientId)}&fileId=${encodeURIComponent(driveFileId)}`, { method: "DELETE" });
      }
      await patchCloud(driveFileId, { trashed: true });
    });
  }

  async function favoriteFile(driveFileId: string, favorite: boolean) {
    await change(patchLocal(driveFileId, { isFavorite: favorite }), () =>
      fetchWorker(`/api/cloud/file/favorite?driveFileId=${encodeURIComponent(driveFileId)}`, { method: "POST", body: JSON.stringify({ favorite }) })
    );
  }

  async function createFolder(name: string, folderParentId?: string | null) {
    if (!clientId || !driveConnected) throw new Error("drive_required");
    const res = await fetchWorker("/api/google-drive/folders", {
      method: "POST",
      body: JSON.stringify({ clientId, name, parentId: folderParentId || null }),
    });
    if (!res?.data?.folder) throw new Error("folder_not_created");
    activityJournal.capture("v8.files.create", { ok: true, name });
    await syncWithDrive();
    return res.data.folder;
  }

  async function uploadFile(file: File, folderParentId?: string | null) {
    if (!clientId || !driveConnected) throw new Error("drive_required");
    const res = await uploadWorker("/api/google-drive/upload", file, { clientId, parentId: folderParentId || undefined });
    activityJournal.capture("v8.files.create", { ok: true, name: file.name });
    await syncWithDrive();
    return res?.data;
  }

  async function createLink(url: string, title?: string, targetParentId?: string | null) {
    const parent = targetParentId !== undefined ? targetParentId : parentId;
    let fallbackTitle = title?.trim();
    if (!fallbackTitle) {
      try {
        fallbackTitle = new URL(url).hostname;
      } catch {
        fallbackTitle = url;
      }
    }
    const linkFile: CloudFile = {
      id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      driveFileId: `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: fallbackTitle || "Lien web",
      mimeType: "text/uri-list",
      isFolder: false,
      size: 0,
      webViewLink: url,
      parentId: parent || null,
      driveParentId: parent || null,
      trashed: false,
      tags: ["link"],
      isFavorite: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await fetchWorker("/api/cloud/files/sync", {
      method: "POST",
      body: JSON.stringify({ clientId, files: [linkFile] }),
    });
    activityJournal.capture("v8.files.create", { ok: true, name: linkFile.name, link: url });
    await reload();
    return linkFile;
  }

  const visibleFiles = useMemo(() => {
    if (favorites) return files;
    let list = files;
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((f) => f.name.toLowerCase().includes(q));
    }
    return list;
  }, [files, favorites, query]);

  return {
    files: visibleFiles,
    allFiles: files,
    loading,
    error,
    quota,
    driveConnected,
    connectionsLoaded,
    parentId,
    setParentId,
    trashed,
    setTrashed,
    favorites,
    setFavorites,
    query,
    setQuery,
    reload,
    syncWithDrive,
    renameFile,
    moveFile,
    trashFile,
    restoreFile,
    deleteFile,
    favoriteFile,
    createFolder,
    uploadFile,
    createLink,
  };
}
