"use client";

import { useId, type CSSProperties } from "react";
import { useSettings } from "@/components/SettingsProvider";
import { getSkin, type SceneColors, type SkinMode } from "@/lib/skins";

const HILLS = [
  "M-60 560C180 470 330 500 520 440S860 330 1060 420 1320 400 1500 350S1680 250 1800 310V960H-60Z",
  "M-60 640C200 590 360 520 600 570S980 650 1160 560 1360 520 1500 540S1690 640 1800 560V960H-60Z",
  "M-60 700C260 760 460 640 720 680S1180 780 1500 650S1680 560 1800 620V960H-60Z",
  "M-60 850C300 760 620 840 860 800S1240 760 1500 820S1700 860 1800 820V960H-60Z",
];

function Landscape({ colors, mode, sun }: { colors: SceneColors; mode?: SkinMode; sun: boolean }) {
  const id = useId();
  return (
    <svg className={mode && `skin-scene__view skin-scene__view--${mode}`} viewBox="0 0 1440 960" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          {colors.sky.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        <radialGradient id={`${id}halo`}>
          <stop offset="0" stopColor={colors.halo} stopOpacity={colors.haloOpacity} />
          <stop offset="1" stopColor={colors.halo} stopOpacity="0" />
        </radialGradient>
        {colors.layers.map(([top, bottom], index) => (
          <linearGradient key={top} id={`${id}hill${index}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={top} />
            <stop offset="1" stopColor={bottom} />
          </linearGradient>
        ))}
      </defs>
      <rect width="1440" height="960" fill={`url(#${id}sky)`} />
      {sun && (
        <g className="skin-scene__sun">
          <circle cx="1010" cy="330" r="420" fill={`url(#${id}halo)`} />
          <circle cx="1010" cy="330" r="92" fill={colors.orb} />
        </g>
      )}
      {HILLS.map((path, index) => (
        <path key={path} d={path} fill={`url(#${id}hill${index})`} className="skin-scene__hill" style={{ "--depth": index + 1 } as CSSProperties} />
      ))}
    </svg>
  );
}

export function ScenePreview({ colors }: { colors: SceneColors }) {
  return <Landscape colors={colors} sun />;
}

export default function SkinScene({ shift = 0, sun = true }: { shift?: number; sun?: boolean }) {
  const { settings } = useSettings();
  const { modes } = getSkin(settings.skin);
  return (
    <div className="skin-scene" aria-hidden="true" style={{ "--shift": shift } as CSSProperties}>
      <Landscape colors={modes.day.scene} mode="day" sun={sun} />
      <Landscape colors={modes.night.scene} mode="night" sun={sun} />
      <Landscape colors={modes.dark.scene} mode="dark" sun={sun} />
    </div>
  );
}
