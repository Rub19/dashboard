"use client";

import { useEffect, useRef, useState } from "react";
import MarkdownContent from "@/components/MarkdownContent";
import { useMotionPref } from "@/lib/hooks/useMotionPref";

function closed(text: string): string {
  const fence = (text.match(/```/g)?.length ?? 0) % 2 ? "\n```" : "";
  const bold = !fence && (text.match(/\*\*/g)?.length ?? 0) % 2 ? "**" : "";
  return text.replace(bold ? /\*\*$/ : /$^/, "") + (bold && !text.endsWith("**") ? bold : "") + fence;
}

export default function HelioWriting({ content, onGrow, onDone }: { content: string; onGrow: () => void; onDone: () => void }) {
  const { reduced } = useMotionPref();
  const [shown, setShown] = useState(0);
  const calls = useRef({ onGrow, onDone });

  useEffect(() => {
    calls.current = { onGrow, onDone };
  });

  useEffect(() => {
    if (reduced) return calls.current.onDone();
    const ends = Array.from(content.matchAll(/\S+\s*/g), (match) => match.index + match[0].length);
    const pace = Math.max(0.011, ends.length / 4500);
    let frame = 0;
    let start = 0;
    let last = -1;
    const write = (time: number) => {
      start ||= time;
      const index = Math.min(ends.length, Math.floor((time - start) * pace * 2));
      if (index !== last) {
        last = index;
        setShown(index ? ends[index - 1] : 0);
        calls.current.onGrow();
      }
      if (index >= ends.length) return calls.current.onDone();
      frame = requestAnimationFrame(write);
    };
    frame = requestAnimationFrame(write);
    return () => cancelAnimationFrame(frame);
  }, [content, reduced]);

  return (
    <div onClick={onDone}>
      <MarkdownContent content={closed(content.slice(0, shown)) || "\u00a0"} className="helio-text helio-writing" />
    </div>
  );
}
