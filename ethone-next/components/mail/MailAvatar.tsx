const TONES = ["#4f46c8", "#0b6a9c", "#0f766e", "#a8480c", "#b0284f", "#8a35b8", "#3a6b1f"];

export function initialsFrom(name: string, email: string) {
  const parts = (name || email || "?").trim().split(/[\s@._-]+/).filter(Boolean);
  const first = parts[0]?.[0] || "?";
  return (first + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export default function MailAvatar({ name, email }: { name?: string | null; email?: string | null }) {
  const key = (email || name || "?").trim().toLowerCase();
  let hash = 0;
  for (const letter of key) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return (
    <span className="mail-face" style={{ background: TONES[hash % TONES.length] }} aria-hidden="true">
      {initialsFrom(name || "", email || "")}
    </span>
  );
}
