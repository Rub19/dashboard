"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import HelioOrb from "@/components/helio/HelioOrb";
import type { HelioText } from "@/lib/helio-copy";
import type { useVoice } from "@/lib/hooks/useVoice";

export default function HelioVoice({ voice, thinking, problem, t }: { voice: ReturnType<typeof useVoice>; thinking: boolean; problem: string | null; t: HelioText }) {
  const stage = useRef<HTMLDivElement>(null);
  const { state, caption, pulse, stop, listen } = voice;
  const listening = state === "listening";

  useEffect(() => {
    let level = 0;
    let target = 0;
    let frame = 0;
    pulse.current = (strength) => {
      target = strength;
    };
    const draw = () => {
      level += (target - level) * 0.18;
      target *= 0.94;
      stage.current?.style.setProperty("--level", level.toFixed(3));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      pulse.current = () => undefined;
    };
  }, [pulse]);

  useEffect(() => {
    if (!listening || !navigator.mediaDevices || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let stream: MediaStream | undefined;
    let audio: AudioContext | undefined;
    let frame = 0;
    let gone = false;
    navigator.mediaDevices.getUserMedia({ audio: true }).then((source) => {
      if (gone) return source.getTracks().forEach((track) => track.stop());
      stream = source;
      audio = new AudioContext();
      const meter = audio.createAnalyser();
      meter.fftSize = 512;
      audio.createMediaStreamSource(source).connect(meter);
      const wave = new Uint8Array(meter.fftSize);
      const read = () => {
        meter.getByteTimeDomainData(wave);
        const power = Math.sqrt(wave.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / wave.length);
        if (power > 0.015) pulse.current(Math.min(1, power * 6));
        frame = requestAnimationFrame(read);
      };
      read();
    }, () => undefined);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      void audio?.close();
    };
  }, [listening, pulse]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && stop();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [stop]);

  const status = state === "blocked" ? t("micError") : problem ?? (thinking ? t("thinking") : state === "speaking" ? t("speaking") : t("listening"));

  return (
    <motion.div ref={stage} className="helio-voice" data-state={state} role="dialog" aria-modal="true" aria-label={t("talk")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
      <motion.button type="button" className="helio-voice__orb" onClick={listen} disabled={thinking || listening} aria-label={status} initial={{ scale: 0.3, y: 160 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.3, y: 160 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
        <i /><i /><i />
        <HelioOrb size={200} state={thinking ? "thinking" : state === "speaking" ? "speaking" : "listening"} />
      </motion.button>
      <p role="status">{status}</p>
      <blockquote data-who={state}>{!thinking && caption.split(" ").map((word, index) => <span key={`${index}-${word}`} style={{ animationDelay: state === "speaking" ? `${index * 60}ms` : "0ms" }}>{word} </span>)}</blockquote>
      <button type="button" className="helio-on" autoFocus onClick={stop}>{t("quit")}</button>
    </motion.div>
  );
}
