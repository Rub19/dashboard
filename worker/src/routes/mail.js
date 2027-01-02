import PostalMime from "postal-mime";
import { requestExternal } from "../utils/external-request.js";
import { httpError } from "../middleware/errors.js";
import {
  countMessages,
  countUnreadInFolder,
  createAlias,
  createRandomAlias,
  updateAlias,
  createOrUpdateThread,
  getContacts,
  getDefaultSignature,
  getLabels,
  getPrimaryAlias,
  getSignatures,
  getUserIdByAlias,
  listMessages,
  resolveAliasByEmail,
  sendMailViaResend,
  snoozeMessage,
  storeMailMessage,
  updateMailMessage,
  upsertContact
} from "../services/mail-client.js";
import { applyRules, createNotification, detectImportance, getRules } from "../services/mail-brain.js";
import { extractSourceIp, isBlocked, isTrusted, parseAuthResults } from "../services/mail-security.js";
import { forwardToList, getListByAlias } from "../services/mail-lists.js";
import { forwardInbound } from "../services/mail-forwards.js";
import { notifyUser } from "../services/mail-push.js";

function safeBody(value, limit) {
  return String(value ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, limit);
}

function safeText(value, limit = 320) {
  const raw = String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return raw.slice(0, limit);
}

function safeEmail(value) {
  const email = safeText(value, 320).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

function safeEmailList(values = []) {
  const list = Array.isArray(values) ? values : [values];
  return list.map(safeEmail).filter(Boolean);
}

function allowedFolder(value) {
  const folders = new Set(["inbox", "starred", "sent", "drafts", "archive", "spam", "trash"]);
  return folders.has(value) ? value : "inbox";
}

function projectOrigin(env) {
  let url;
  try {
    url = new URL(String(env.SUPABASE_URL || ""));
  } catch {
    return "";
  }
  return url.protocol === "https:" ? url.origin : "";
}

function serviceHeaders(secret) {
  const headers = { apikey: secret, "content-type": "application/json" };
  if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(secret)) {
    headers.Authorization = `Bearer ${secret}`;
  }
  return headers;
}

function supabaseRequest(env, path, options = {}) {
  const origin = projectOrigin(env);
  const secret = env.SUPABASE_SECRET_KEY;
  return requestExternal(new URL(path, origin), {
    env,
    expectedOrigin: origin,
    service: "supabase",
    method: options.method || "GET",
    headers: { ...serviceHeaders(secret), ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
    retries: options.retries ?? 0,
    maxBytes: options.maxBytes ?? 8192
  });
}

function computeMessageSize(body, attachments = []) {
  const bodySize = JSON.stringify(body).length;
  const attachmentSize = attachments.reduce((sum, a) => sum + (Number(a?.size) || 0), 0);
  return Math.max(0, bodySize + attachmentSize);
}

function firstRow(response) {
  const data = response?.data;
  if (Array.isArray(data)) return data[0] || null;
  return data || null;
}

async function resolveAliasForUser(env, auth, body) {
  const requestedAliasId = safeText(body.alias_id, 64);
  if (requestedAliasId) {
    const response = await supabaseRequest(env, `/rest/v1/ethone_mail_aliases?id=eq.${encodeURIComponent(requestedAliasId)}&user_id=eq.${encodeURIComponent(auth.userId)}&limit=1`, {
      method: "GET",
      headers: { "Accept": "application/vnd.pgrst.object+json" },
      maxBytes: 4096
    });
    const row = firstRow(response);
    if (row) return row;
  }

  const requestedAlias = safeEmail(body.from_alias || body.alias);
  if (requestedAlias) {
    const resolved = await resolveAliasByEmail(env, requestedAlias);
    if (resolved?.user_id === auth.userId) return resolved;
  }

  const primary = await getPrimaryAlias(env, auth.userId);
  if (!primary) throw httpError("MAIL_ALIAS_REQUIRED", 400, { detail: "alias_required" });
  return primary;
}

async function resolveThreadForOutbound(env, userId, { inReplyTo, references, subject, to, cc = [] }) {
  const refs = [inReplyTo, ...(Array.isArray(references) ? references : [references])].filter(Boolean);
  if (refs.length) {
    const match = await supabaseRequest(env, `/rest/v1/ethone_mail_messages?user_id=eq.${encodeURIComponent(userId)}&headers->>%27Message-ID%27=in.(${refs.map(encodeURIComponent).join(",")})&limit=1`, {
      method: "GET",
      headers: { "Accept": "application/vnd.pgrst.object+json" },
      maxBytes: 4096
    }).then(firstRow);
    if (match?.thread_id) return match.thread_id;
  }

  const normalizedSubject = String(subject || "")
    .replace(/^\s*(re|fwd|fw|aw|tr|transfert)\s*[:;]\s*/i, "")
    .trim();
  if (!normalizedSubject) return null;

  const thread = await supabaseRequest(env, `/rest/v1/ethone_mail_threads?user_id=eq.${encodeURIComponent(userId)}&subject=eq.${encodeURIComponent(normalizedSubject)}&limit=1`, {
    method: "GET",
    headers: { "Accept": "application/vnd.pgrst.object+json" },
    maxBytes: 4096
  }).then(firstRow);
  if (thread) return thread.id;

  const participants = new Set([...to, ...cc].filter(Boolean));
  const create = await supabaseRequest(env, "/rest/v1/ethone_mail_threads", {
    method: "POST",
    headers: { "Prefer": "return=representation" },
    body: {
      user_id: userId,
      subject: normalizedSubject,
      participants: Array.from(participants),
      message_count: 0,
      last_message_at: new Date().toISOString()
    },
    maxBytes: 4096
  });
  return firstRow(create)?.id || null;
}

export async function mailSendRoute({ request, env, auth }) {
  if (request.method !== "POST") throw httpError("METHOD_NOT_ALLOWED", 405);


  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const body = await request.json().catch(() => ({}));
  const to = safeEmailList(body.to);
  const cc = safeEmailList(body.cc);
  const bcc = safeEmailList(body.bcc);
  const subject = safeText(body.subject, 998);
  const text = safeBody(body.text, 100000);
  const html = safeBody(body.html, 500000);
  const replyTo = safeEmail(body.reply_to || body.replyTo);
  const fromName = safeText(body.from_name, 80);
  const draftId = safeText(body.draft_id, 64);
  const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 10) : [];

  if (!to.length && !cc.length && !bcc.length) throw httpError("INVALID_PARAMETER", 400, { detail: "to" });
  if (!subject && !text && !html) throw httpError("INVALID_PARAMETER", 400, { detail: "subject or body" });

  const alias = await resolveAliasForUser(env, auth, body);
  if (!alias) throw httpError("SERVICE_ERROR", 500, { detail: "alias" });
  const from = `${fromName || alias.display_name || "ETHONE"} <${alias.alias}>`;

  // Resolve the thread before sending.
  const inReplyTo = safeText(body.in_reply_to, 320);
  const references = Array.isArray(body.references) ? body.references.map((r) => safeText(r, 320)).filter(Boolean) : [];
  const threadId = await resolveThreadForOutbound(env, auth.userId, {
    inReplyTo, references, subject, to, cc
  });

  // Send via Resend.
  const result = await sendMailViaResend(env, {
    from,
    to,
    cc,
    bcc,
    subject,
    text,
    html,
    replyTo,
    attachments,
    inReplyTo,
    references
  });

  const now = new Date().toISOString();
  const message = {
    user_id: auth.userId,
    alias_id: alias.id,
    thread_id: threadId,
    direction: "outbound",
    folder: "sent",
    status: "sent",
    from_address: alias.alias,
    from_name: fromName || alias.display_name || "ETHONE",
    to_addresses: to,
    cc_addresses: cc,
    bcc_addresses: bcc,
    reply_to: replyTo,
    subject,
    body_text: text,
    body_html: html,
    headers: {
      "Message-ID": result?.data?.id ? `<${result.data.id}>` : null,
      "In-Reply-To": inReplyTo || null,
      "References": references.length ? references.join(" ") : null
    },
    is_read: true,
    attachments: attachments.map((a) => ({ filename: a.filename, size: a.size, mime_type: a.mime_type || "application/octet-stream" })),
    message_size: computeMessageSize(body, attachments),
    sent_at: now,
    received_at: now
  };

  // Delete the draft if it was sent.
  if (draftId) {
    await supabaseRequest(env, `/rest/v1/ethone_mail_messages?id=eq.${encodeURIComponent(draftId)}&user_id=eq.${encodeURIComponent(auth.userId)}&folder=eq.drafts`, {
      method: "DELETE",
      maxBytes: 2048
    }).catch(() => null);
  }

  await storeMailMessage(env, message);

  // Update thread counters.
  if (threadId) {
    await supabaseRequest(env, `/rest/v1/ethone_mail_threads?id=eq.${encodeURIComponent(threadId)}&user_id=eq.${encodeURIComponent(auth.userId)}`, {
      method: "PATCH",
      headers: { "Prefer": "return=minimal" },
      body: {
        message_count: 1,
        last_message_at: now
      },
      maxBytes: 2048
    }).catch(() => null);
  }

  // Upsert contacts.
  for (const email of [...to, ...cc, ...bcc]) {
    await upsertContact(env, auth.userId, { email, name: "", direction: "outbound" }).catch(() => null);
  }

  return { data: { sent: true, id: result?.data?.id, from: alias.alias, to } };
}

export async function mailInboxRoute({ request, env, auth }) {
  if (request.method !== "GET") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const url = new URL(request.url);
  const folder = allowedFolder(url.searchParams.get("folder"));
  const label = safeText(url.searchParams.get("label"), 40) || undefined;
  const search = safeText(url.searchParams.get("search"), 120) || undefined;
  const direction = url.searchParams.get("direction") || undefined;
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);

  const [messages, unread] = await Promise.all([
    listMessages(env, auth.userId, { folder, label, search, direction, limit, offset }),
    countUnreadInFolder(env, auth.userId, folder)
  ]);

  return { data: messages, meta: { folder, unread, limit, offset } };
}

export async function mailThreadRoute({ request, env, auth }) {
  if (request.method !== "GET") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const url = new URL(request.url);
  const threadId = safeText(url.searchParams.get("thread_id"), 64);
  if (!threadId) throw httpError("INVALID_PARAMETER", 400, { detail: "thread_id" });

  const response = await supabaseRequest(env, `/rest/v1/ethone_mail_messages?user_id=eq.${encodeURIComponent(auth.userId)}&thread_id=eq.${encodeURIComponent(threadId)}&deleted_at=is.null&order=received_at.asc`, {
    method: "GET",
    maxBytes: 4 * 1024 * 1024
  });

  return { data: Array.isArray(response.data) ? response.data : [] };
}

export async function mailReadRoute({ request, env, auth }) {
  if (request.method !== "POST") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const body = await request.json().catch(() => ({}));
  const id = safeText(body.id, 64);
  if (!id) throw httpError("INVALID_PARAMETER", 400, { detail: "id" });

  const patch = {};
  if (typeof body.is_read === "boolean") patch.is_read = body.is_read;
  if (typeof body.is_starred === "boolean") patch.is_starred = body.is_starred;
  if (typeof body.is_important === "boolean") patch.is_important = body.is_important;

  if (!Object.keys(patch).length) throw httpError("INVALID_PARAMETER", 400, { detail: "flags" });

  await updateMailMessage(env, id, auth.userId, patch);
  return { data: { updated: true } };
}

export async function mailMoveRoute({ request, env, auth }) {
  if (request.method !== "POST") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const body = await request.json().catch(() => ({}));
  const ids = Array.isArray(body.ids) ? body.ids.map((id) => safeText(id, 64)).filter(Boolean) : [];
  const folder = allowedFolder(body.folder);
  if (!ids.length) throw httpError("INVALID_PARAMETER", 400, { detail: "ids" });

  const patch = { folder };
  if (folder === "trash") patch.deleted_at = new Date().toISOString();
  if (folder === "inbox" || folder === "archive" || folder === "spam") patch.deleted_at = null;
  if (folder === "spam") patch.is_spam = true;

  await Promise.all(
    ids.map((id) => updateMailMessage(env, id, auth.userId, patch).catch(() => null))
  );

  return { data: { moved: ids.length } };
}

export async function mailLabelsRoute({ request, env, auth }) {
  if (request.method !== "GET" && request.method !== "POST" && request.method !== "PATCH" && request.method !== "DELETE") {
    throw httpError("METHOD_NOT_ALLOWED", 405);
  }

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  if (request.method === "GET") {
    const labels = await getLabels(env, auth.userId);
    return { data: labels };
  }

  if (request.method === "DELETE") {
    const body = await request.json().catch(() => ({}));
    const labelId = safeText(body.id, 64);
    if (!labelId) throw httpError("INVALID_PARAMETER", 400, { detail: "id" });
    await supabaseRequest(env, `/rest/v1/ethone_mail_labels?id=eq.${encodeURIComponent(labelId)}&user_id=eq.${encodeURIComponent(auth.userId)}`, { method: "DELETE", maxBytes: 2048 });
    return { data: { deleted: true } };
  }

  if (request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const name = safeText(body.name, 40);
    if (!name) throw httpError("INVALID_PARAMETER", 400, { detail: "name" });
    const create = await supabaseRequest(env, "/rest/v1/ethone_mail_labels", {
      method: "POST",
      headers: { "Prefer": "return=representation" },
      body: {
        user_id: auth.userId,
        name,
        color: safeText(body.color, 7) || "#7dd3fc"
      },
      maxBytes: 4096
    });
    return { data: firstRow(create) };
  }

  // PATCH: assign/remove label from messages.
  const body = await request.json().catch(() => ({}));
  const ids = Array.isArray(body.ids) ? body.ids.map((id) => safeText(id, 64)).filter(Boolean) : [];
  const label = safeText(body.label, 40);
  const remove = body.remove === true;
  if (!ids.length || !label) throw httpError("INVALID_PARAMETER", 400, { detail: "ids or label" });

  await Promise.all(
    ids.map(async (id) => {
      const current = await supabaseRequest(env, `/rest/v1/ethone_mail_messages?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=labels`, {
        method: "GET",
        headers: { "Accept": "application/vnd.pgrst.object+json" },
        maxBytes: 2048
      }).then(firstRow).catch(() => null);
      const labels = new Set(Array.isArray(current?.labels) ? current.labels : []);
      if (remove) labels.delete(label);
      else labels.add(label);
      await updateMailMessage(env, id, auth.userId, { labels: Array.from(labels) }).catch(() => null);
    })
  );

  return { data: { updated: ids.length } };
}

export async function mailDraftsRoute({ request, env, auth }) {
  if (request.method !== "GET" && request.method !== "POST" && request.method !== "DELETE") {
    throw httpError("METHOD_NOT_ALLOWED", 405);
  }

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const url = new URL(request.url);

  if (request.method === "GET") {
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
    const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
    const messages = await listMessages(env, auth.userId, { folder: "drafts", limit, offset, full: true });
    return { data: messages };
  }

  if (request.method === "DELETE") {
    const body = await request.json().catch(() => ({}));
    const id = safeText(body.id, 64);
    if (!id) throw httpError("INVALID_PARAMETER", 400, { detail: "id" });
    await supabaseRequest(env, `/rest/v1/ethone_mail_messages?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(auth.userId)}&folder=eq.drafts`, { method: "DELETE", maxBytes: 2048 });
    return { data: { deleted: true } };
  }

  // POST: save or update a draft.
  const body = await request.json().catch(() => ({}));
  const id = safeText(body.id, 64);
  const to = safeEmailList(body.to);
  const cc = safeEmailList(body.cc);
  const bcc = safeEmailList(body.bcc);
  const subject = safeText(body.subject, 998);
  const text = safeBody(body.text, 100000);
  const html = safeBody(body.html, 500000);

  const alias = await resolveAliasForUser(env, auth, body);
  if (!alias) throw httpError("SERVICE_ERROR", 500, { detail: "alias" });

  if (id) {
    const existing = await supabaseRequest(env, `/rest/v1/ethone_mail_messages?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(auth.userId)}&folder=eq.drafts&limit=1`, {
      method: "GET",
      headers: { "Accept": "application/vnd.pgrst.object+json" },
      maxBytes: 4096
    }).then(firstRow);
    if (!existing) throw httpError("NOT_FOUND", 404);

    const patch = {
      to_addresses: to,
      cc_addresses: cc,
      bcc_addresses: bcc,
      subject,
      body_text: text,
      body_html: html,
      updated_at: new Date().toISOString()
    };
    await updateMailMessage(env, id, auth.userId, patch);
    return { data: { id, saved: true } };
  }

  const now = new Date().toISOString();
  const create = await supabaseRequest(env, "/rest/v1/ethone_mail_messages", {
    method: "POST",
    headers: { "Prefer": "return=representation" },
    body: {
      user_id: auth.userId,
      alias_id: alias.id,
      direction: "outbound",
      folder: "drafts",
      status: "draft",
      from_address: alias.alias,
      from_name: alias.display_name || "ETHONE",
      to_addresses: to,
      cc_addresses: cc,
      bcc_addresses: bcc,
      subject,
      body_text: text,
      body_html: html,
      is_read: true,
      received_at: now,
      created_at: now
    },
    maxBytes: 8192
  });
  return { data: { id: firstRow(create)?.id, saved: true } };
}

export async function mailSearchRoute({ request, env, auth }) {
  if (request.method !== "GET") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const url = new URL(request.url);
  const q = safeText(url.searchParams.get("q"), 120) || undefined;
  const from = safeText(url.searchParams.get("from"), 120) || undefined;
  const subject = safeText(url.searchParams.get("subject"), 120) || undefined;
  const body = safeText(url.searchParams.get("body"), 200) || undefined;
  const dateFrom = safeText(url.searchParams.get("date_from"), 40) || undefined;
  const dateTo = safeText(url.searchParams.get("date_to"), 40) || undefined;
  const hasAttachmentsRaw = url.searchParams.get("has_attachments");
  const hasAttachments = hasAttachmentsRaw === "true" ? true : hasAttachmentsRaw === "false" ? false : undefined;
  const labels = safeText(url.searchParams.get("labels"), 200) || undefined;
  const folderParam = url.searchParams.get("folder");
  const folder = folderParam ? allowedFolder(folderParam) : undefined;
  const label = safeText(url.searchParams.get("label"), 40) || undefined;
  const direction = url.searchParams.get("direction") || undefined;
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);

  const filters = {
    folder,
    label,
    labels,
    search: q,
    from,
    subject,
    body,
    dateFrom,
    dateTo,
    hasAttachments,
    direction
  };

  const [messages, total] = await Promise.all([
    listMessages(env, auth.userId, { ...filters, limit, offset }),
    countMessages(env, auth.userId, filters)
  ]);

  return {
    data: messages,
    meta: {
      q,
      from,
      subject,
      body,
      date_from: dateFrom,
      date_to: dateTo,
      has_attachments: hasAttachments,
      labels,
      folder,
      label,
      direction,
      limit,
      offset,
      total
    }
  };
}

export async function mailContactsRoute({ request, env, auth }) {
  if (request.method !== "GET") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const url = new URL(request.url);
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 50));
  const contacts = await getContacts(env, auth.userId, { limit });
  return { data: contacts };
}

export async function mailSignaturesRoute({ request, env, auth }) {
  if (request.method !== "GET" && request.method !== "POST" && request.method !== "PATCH" && request.method !== "DELETE") {
    throw httpError("METHOD_NOT_ALLOWED", 405);
  }

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  if (request.method === "GET") {
    const signatures = await getSignatures(env, auth.userId);
    return { data: signatures };
  }

  if (request.method === "DELETE") {
    const body = await request.json().catch(() => ({}));
    const id = safeText(body.id, 64);
    if (!id) throw httpError("INVALID_PARAMETER", 400, { detail: "id" });
    await supabaseRequest(env, `/rest/v1/ethone_mail_signatures?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(auth.userId)}`, { method: "DELETE", maxBytes: 2048 });
    return { data: { deleted: true } };
  }

  const body = await request.json().catch(() => ({}));
  const name = safeText(body.name, 40);
  const content = safeText(body.content, 4000);
  if (!name) throw httpError("INVALID_PARAMETER", 400, { detail: "name" });

  const id = safeText(body.id, 64);
  if (id) {
    await supabaseRequest(env, `/rest/v1/ethone_mail_signatures?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(auth.userId)}`, {
      method: "PATCH",
      headers: { "Prefer": "return=minimal" },
      body: { name, content },
      maxBytes: 4096
    });
    if (body.is_default === true) {
      await supabaseRequest(env, `/rest/v1/ethone_mail_signatures?user_id=eq.${encodeURIComponent(auth.userId)}&id=neq.${encodeURIComponent(id)}&is_default=eq.true`, {
        method: "PATCH",
        headers: { "Prefer": "return=minimal" },
        body: { is_default: false },
        maxBytes: 2048
      }).catch(() => null);
      await supabaseRequest(env, `/rest/v1/ethone_mail_signatures?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(auth.userId)}`, {
        method: "PATCH",
        headers: { "Prefer": "return=minimal" },
        body: { is_default: true },
        maxBytes: 2048
      });
    }
    return { data: { id, updated: true } };
  }

  const create = await supabaseRequest(env, "/rest/v1/ethone_mail_signatures", {
    method: "POST",
    headers: { "Prefer": "return=representation" },
    body: {
      user_id: auth.userId,
      name,
      content,
      is_default: body.is_default === true
    },
    maxBytes: 4096
  });
  return { data: firstRow(create) };
}

export async function mailAliasRoute({ request, env, auth }) {
  if (request.method !== "GET" && request.method !== "POST") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  if (request.method === "GET") {
    const response = await supabaseRequest(env, `/rest/v1/ethone_mail_aliases?user_id=eq.${encodeURIComponent(auth.userId)}&order=created_at.desc`, {
      method: "GET",
      maxBytes: 8192
    });
    return { data: Array.isArray(response.data) ? response.data : [] };
  }

  const body = await request.json().catch(() => ({}));

  if (body.random === true) {
    const alias = await createRandomAlias(env, auth.userId, body.display_name || body.displayName || auth.displayName || auth.email);
    if (!alias) throw httpError("SERVICE_ERROR", 500, { detail: "alias" });
    return { data: alias };
  }

  const requestedAlias = safeText(body.alias, 320).toLowerCase();
  if (requestedAlias) {
    const fullAlias = requestedAlias.includes("@") ? requestedAlias : `${requestedAlias}@ethone.dev`;
    const alias = await createAlias(env, auth.userId, fullAlias, body.display_name || body.displayName || auth.displayName || auth.email);
    if (!alias) throw httpError("INVALID_PARAMETER", 400, { detail: "alias_unavailable" });
    return { data: alias };
  }

  throw httpError("INVALID_PARAMETER", 400, { detail: "alias_required" });
}

export async function mailAliasUpdateRoute({ request, env, auth }) {
  if (request.method !== "PATCH") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const body = await request.json().catch(() => ({}));
  const id = safeText(body.id, 64);
  if (!id) throw httpError("INVALID_PARAMETER", 400, { detail: "id" });

  const updated = await updateAlias(env, auth.userId, id, {
    display_name: body.display_name,
    is_primary: body.is_primary,
  });
  if (!updated) throw httpError("INVALID_PARAMETER", 400, { detail: "alias_unavailable" });

  return { data: updated };
}

/** Pièces jointes : on garde la description (nom, type, taille), pas le contenu, dans la ligne du message. */
export function attachmentSummaries(attachments) {
  return (Array.isArray(attachments) ? attachments : []).slice(0, 50).map((a) => ({
    filename: safeText(a?.filename || "piece-jointe", 255),
    mime_type: safeText(a?.mimeType || "application/octet-stream", 120),
    size: a?.content?.byteLength ?? 0,
    disposition: a?.disposition || null,
  }));
}

export async function mailReceiveHandler(message, env, context) {
  const to = (message.to || "").toLowerCase();
  const from = message.from || "";

  // support@ethone.dev : copie immédiate vers la boîte personnelle de l'admin (adresse vérifiée dans Cloudflare
  // Email Routing), en plus du rangement dans sa boîte ETHONE ci-dessous.
  const supportAddress = (env.SUPPORT_ADDRESS || "support@ethone.dev").toLowerCase();
  if (to === supportAddress && env.SUPPORT_FORWARD_TO) {
    await message.forward(env.SUPPORT_FORWARD_TO).catch((error) => {
      if (env.ENVIRONMENT !== "production") console.error("Support forward error:", error);
    });
  }
  const rawSubject = message.headers.get("subject") || "";
  const replyTo = message.headers.get("reply-to") || null;
  const messageId = message.headers.get("message-id") || null;
  const inReplyTo = message.headers.get("in-reply-to") || null;
  const referencesHeader = message.headers.get("references") || "";

  if (!to || !from) return null;

  const userId = await getUserIdByAlias(env, to);
  if (!userId) return null;

  const alias = await resolveAliasByEmail(env, to);

  // Les e-mails entrants Cloudflare n'exposent que le flux brut (message.raw) : on le décode avec postal-mime.
  const parsed = await PostalMime.parse(message.raw).catch(() => null);
  // Objet décodé par postal-mime (« =?UTF-8?Q?…?= » et lignes repliées) ; sinon l'en-tête brut.
  const subject = parsed?.subject || rawSubject;
  const text = parsed?.text || "";
  const html = parsed?.html || "";

  const references = referencesHeader
    .split(/\s+/)
    .map((r) => r.trim())
    .filter(Boolean);

  const threadId = await createOrUpdateThread(env, userId, {
    subject,
    fromAddress: from,
    inReplyTo,
    references,
    received_at: new Date().toISOString(),
    to: [to]
  });

  const now = new Date().toISOString();
  // Nom décodé par postal-mime (guillemets retirés, accents « =?UTF-8?…?= » décodés) ; sinon l'en-tête brut nettoyé.
  const fromName =
    parsed?.from?.name ||
    message.headers.get("from")?.replace(/<[^>]+>/, "").trim().replace(/^"(.*)"$/, "$1") ||
    from;
  const attachments = attachmentSummaries(parsed?.attachments);

  const authResults = parseAuthResults(message.headers);
  const sourceIp = extractSourceIp(message);

  const blockCheck = await isBlocked(env, userId, from).catch(() => ({ blocked: false, rule: null }));
  const trustCheck = !blockCheck.blocked ? await isTrusted(env, userId, from).catch(() => ({ trusted: false, rule: null })) : { trusted: false, rule: null };

  const dbMessage = {
    user_id: userId,
    alias_id: alias?.id || null,
    thread_id: threadId,
    direction: "inbound",
    folder: blockCheck.blocked ? "trash" : "inbox",
    status: "received",
    from_address: from,
    from_name: fromName,
    to_addresses: [to],
    cc_addresses: message.headers.get("cc")?.split(",").map((e) => e.trim()).filter(Boolean) || [],
    bcc_addresses: message.headers.get("bcc")?.split(",").map((e) => e.trim()).filter(Boolean) || [],
    reply_to: replyTo,
    subject,
    body_text: text,
    body_html: html,
    headers: Object.fromEntries(message.headers.entries()),
    raw_size: message.rawSize || 0,
    message_size: message.rawSize || 0,
    source_ip: sourceIp,
    auth_results: authResults,
    is_read: false,
    is_important: false,
    is_spam: blockCheck.blocked,
    labels: [],
    attachments,
    received_at: now,
    created_at: now
  };

  const stored = await storeMailMessage(env, dbMessage);
  const saved = firstRow(stored);
  if (!saved?.id) return null;

  if (blockCheck.blocked) {
    return saved;
  }

  const brainMessage = { ...dbMessage, id: saved.id, in_reply_to: inReplyTo || null };
  const rules = await getRules(env, userId);
  const { ruleIds, message: processed } = await applyRules(env, userId, brainMessage, rules);

  if (trustCheck.trusted) {
    processed.is_spam = false;
    if (processed.folder === "spam") processed.folder = dbMessage.folder;
  }

  const list = await getListByAlias(env, to).catch(() => null);
  if (list?.user_id === userId) {
    processed.list_id = list.id;
    processed.folder = "inbox";
    await forwardToList(env, userId, list, dbMessage, env.RESEND_API_KEY).catch(() => null);
  }

  await detectImportance(env, userId, processed);

  const patch = {
    folder: processed.folder,
    list_id: processed.list_id || null,
    is_read: processed.is_read,
    is_important: processed.is_important,
    is_spam: processed.is_spam,
    source_ip: sourceIp,
    auth_results: authResults,
    auto_reply_sent: processed.auto_reply_sent === true,
    labels: Array.isArray(processed.labels) ? processed.labels : []
  };
  await updateMailMessage(env, saved.id, userId, patch).catch(() => null);

  await createNotification(env, userId, processed, ruleIds[0] || null).catch(() => null);
  await upsertContact(env, userId, { email: from, name: fromName, direction: "inbound" }).catch(() => null);
  await notifyUser(env, userId, { ...dbMessage, id: saved.id, list_id: list?.id || null }).catch(() => null);

  // Redirections confirmées par code vers les boîtes externes du compte (jamais le spam).
  if (!processed.is_spam && processed.folder !== "spam" && processed.folder !== "trash") {
    const forwarding = forwardInbound(env, userId, {
      aliasId: alias?.id || null,
      aliasAddress: to,
      fromAddress: from,
      fromName,
      subject,
      text,
      html,
      attachments: parsed?.attachments || []
    }).catch(() => 0);
    if (typeof context?.waitUntil === "function") context.waitUntil(forwarding);
    else await forwarding;
  }

  return saved;
}

export async function mailSnoozeRoute({ request, env, auth }) {
  if (request.method !== "POST") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const body = await request.json().catch(() => ({}));
  const id = safeText(body.id, 64);
  if (!id) throw httpError("INVALID_PARAMETER", 400, { detail: "id" });

  if (body.snoozed_until === undefined) throw httpError("INVALID_PARAMETER", 400, { detail: "snoozed_until" });
  const snoozedUntil = body.snoozed_until === null ? null : new Date(body.snoozed_until);
  if (body.snoozed_until !== null && !Number.isFinite(snoozedUntil.getTime())) {
    throw httpError("INVALID_PARAMETER", 400, { detail: "snoozed_until" });
  }

  await snoozeMessage(env, id, auth.userId, snoozedUntil);
  return { data: { snoozed: true } };
}

export async function mailBulkActionRoute({ request, env, auth }) {
  if (request.method !== "POST") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const body = await request.json().catch(() => ({}));
  const ids = Array.isArray(body.ids) ? body.ids.map((id) => safeText(id, 64)).filter(Boolean) : [];
  if (!ids.length) throw httpError("INVALID_PARAMETER", 400, { detail: "ids" });

  const action = safeText(body.action, 40)?.toLowerCase();
  const target = safeText(body.target, 40);
  if (!action) throw httpError("INVALID_PARAMETER", 400, { detail: "action" });

  const allowedActions = new Set(["move", "delete", "read", "unread", "star", "unstar", "important", "unimportant", "label", "unlabel"]);
  if (!allowedActions.has(action)) throw httpError("INVALID_PARAMETER", 400, { detail: "action" });

  await Promise.all(
    ids.map(async (id) => {
      if (action === "move") {
        const folder = allowedFolder(target);
        const patch = { folder, is_spam: folder === "spam" };
        if (folder === "trash") patch.deleted_at = new Date().toISOString();
        else if (["inbox", "archive", "spam"].includes(folder)) patch.deleted_at = null;
        await updateMailMessage(env, id, auth.userId, patch).catch(() => null);
      } else if (action === "delete") {
        await updateMailMessage(env, id, auth.userId, { folder: "trash", deleted_at: new Date().toISOString() }).catch(() => null);
      } else if (action === "read" || action === "unread") {
        await updateMailMessage(env, id, auth.userId, { is_read: action === "read" }).catch(() => null);
      } else if (action === "star" || action === "unstar") {
        await updateMailMessage(env, id, auth.userId, { is_starred: action === "star" }).catch(() => null);
      } else if (action === "important" || action === "unimportant") {
        await updateMailMessage(env, id, auth.userId, { is_important: action === "important" }).catch(() => null);
      } else if (action === "label" || action === "unlabel") {
        if (!target) return;
        const current = await supabaseRequest(env, `/rest/v1/ethone_mail_messages?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(auth.userId)}&select=labels`, {
          method: "GET",
          headers: { "Accept": "application/vnd.pgrst.object+json" },
          maxBytes: 2048
        }).then(firstRow).catch(() => null);
        const labels = new Set(Array.isArray(current?.labels) ? current.labels : []);
        if (action === "label") labels.add(target);
        else labels.delete(target);
        await updateMailMessage(env, id, auth.userId, { labels: Array.from(labels) }).catch(() => null);
      }
    })
  );

  return { data: { updated: ids.length } };
}

export async function mailScheduleRoute({ request, env, auth }) {
  if (request.method !== "POST") throw httpError("METHOD_NOT_ALLOWED", 405);

  if (!auth?.userId) throw httpError("UNAUTHORIZED", 401);

  const body = await request.json().catch(() => ({}));
  const to = safeEmailList(body.to);
  const cc = safeEmailList(body.cc);
  const bcc = safeEmailList(body.bcc);
  const subject = safeText(body.subject, 998);
  const text = safeBody(body.text, 100000);
  const html = safeBody(body.html, 500000);
  const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 10) : [];

  if (!to.length && !cc.length && !bcc.length) throw httpError("INVALID_PARAMETER", 400, { detail: "to" });
  if (!subject && !text && !html) throw httpError("INVALID_PARAMETER", 400, { detail: "subject or body" });
  if (!body.scheduled_at) throw httpError("INVALID_PARAMETER", 400, { detail: "scheduled_at" });

  const scheduledAt = new Date(body.scheduled_at);
  if (!Number.isFinite(scheduledAt.getTime())) throw httpError("INVALID_PARAMETER", 400, { detail: "scheduled_at" });
  if (scheduledAt <= new Date()) throw httpError("INVALID_PARAMETER", 400, { detail: "scheduled_at" });

  const alias = await resolveAliasForUser(env, auth, body);
  if (!alias) throw httpError("SERVICE_ERROR", 500, { detail: "alias" });

  const now = new Date().toISOString();
  const create = await supabaseRequest(env, "/rest/v1/ethone_mail_messages?select=id", {
    method: "POST",
    headers: { "Prefer": "return=representation" },
    body: {
      user_id: auth.userId,
      alias_id: alias.id,
      direction: "outbound",
      folder: "drafts",
      status: "scheduled",
      from_address: alias.alias,
      from_name: alias.display_name || "ETHONE",
      to_addresses: to,
      cc_addresses: cc,
      bcc_addresses: bcc,
      subject,
      body_text: text,
      body_html: html,
      is_read: true,
      attachments: attachments.map((a) => ({
        filename: safeText(a.filename, 255),
        mime_type: safeText(a.mime_type, 120) || "application/octet-stream",
        size: Number(a.size) || 0,
        content: String(a.content || "").slice(0, 2 * 1024 * 1024)
      })),
      message_size: computeMessageSize(body, attachments),
      scheduled_at: scheduledAt.toISOString(),
      received_at: now,
      created_at: now
    },
    maxBytes: 8192
  });

  return { data: { scheduled: true, id: firstRow(create)?.id } };
}
