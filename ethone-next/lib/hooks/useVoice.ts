"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};
type RecognitionClass = new () => Recognition;
export type VoiceState = "off" | "listening" | "thinking" | "speaking" | "blocked";

const SILENCE = 1300;

function recognitionClass(): RecognitionClass | undefined {
  if (typeof window === "undefined") return undefined;
  const scope = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export function spokenParts(text: string): string[] {
  const clean = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^[\s>#*-]+/gm, "")
    .replace(/[*_`~|]/g, "");
  return (clean.match(/[^.!?\n]+[.!?]*/g) ?? []).flatMap((part) => part.trim().match(/.{1,180}(?:\s|$)|\S{1,180}/g) ?? []).map((part) => part.trim()).filter((part) => /[\p{L}\p{N}]/u.test(part));
}

export function useVoice({ lang, onHeard }: { lang: string; onHeard: (text: string) => void }) {
  const [state, setState] = useState<VoiceState>("off");
  const [caption, setCaption] = useState("");
  const on = useRef(false);
  const turn = useRef(0);
  const recognition = useRef<Recognition | null>(null);
  const silence = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const heard = useRef(onHeard);
  const pulse = useRef<(strength: number) => void>(() => undefined);

  useEffect(() => {
    heard.current = onHeard;
  }, [onHeard]);

  const hush = useCallback(() => {
    turn.current += 1;
    clearTimeout(silence.current);
    const current = recognition.current;
    recognition.current = null;
    if (current) {
      current.onend = current.onresult = current.onerror = null;
      current.abort();
    }
    window.speechSynthesis?.cancel();
  }, []);

  const listen = useCallback(() => {
    const Engine = recognitionClass();
    if (!on.current || !Engine) return;
    hush();
    setCaption("");
    setState("listening");
    const engine = new Engine();
    engine.lang = lang;
    engine.continuous = true;
    engine.interimResults = true;
    let said = "";
    engine.onresult = (event) => {
      said = Array.from(event.results, (result) => result[0].transcript).join(" ").replace(/\s+/g, " ").trim();
      setCaption(said);
      pulse.current(1);
      clearTimeout(silence.current);
      silence.current = setTimeout(() => {
        if (!said) return;
        hush();
        setState("thinking");
        heard.current(said);
      }, SILENCE);
    };
    engine.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      hush();
      setState("blocked");
    };
    engine.onend = () => {
      if (!said) setTimeout(() => on.current && recognition.current === engine && listen(), 300);
    };
    recognition.current = engine;
    try {
      engine.start();
    } catch {
      setState("blocked");
    }
  }, [hush, lang]);

  const speak = useCallback((text: string) => {
    if (!on.current) return;
    hush();
    const parts = spokenParts(text);
    if (!parts.length) return listen();
    const ticket = turn.current;
    const voices = window.speechSynthesis.getVoices().filter((voice) => voice.lang.startsWith(lang.slice(0, 2)));
    setState("speaking");
    const next = (index: number) => {
      if (turn.current !== ticket) return;
      if (index >= parts.length) return listen();
      const words = new SpeechSynthesisUtterance(parts[index]);
      words.lang = lang;
      words.voice = voices.find((voice) => /natural|enhanced|premium/i.test(voice.name)) ?? voices.find((voice) => voice.localService) ?? voices[0] ?? null;
      words.onstart = () => setCaption(parts[index]);
      words.onboundary = () => pulse.current(0.85);
      words.onend = words.onerror = () => next(index + 1);
      window.speechSynthesis.speak(words);
    };
    next(0);
  }, [hush, lang, listen]);

  const start = useCallback(() => {
    on.current = true;
    listen();
  }, [listen]);

  const stop = useCallback(() => {
    on.current = false;
    hush();
    setCaption("");
    setState("off");
  }, [hush]);

  useEffect(() => () => {
    on.current = false;
    hush();
  }, [hush]);

  return { state, caption, pulse, start, stop, listen, speak, supported: Boolean(recognitionClass()) && typeof window !== "undefined" && "speechSynthesis" in window };
}
