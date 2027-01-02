import { APPEARANCE_STORAGE_KEY, DEFAULT_SKIN_ID, SKINS } from "./index";

const palettes = Object.fromEntries(
  SKINS.map((skin) => [
    skin.id,
    Object.fromEntries(
      (["day", "night", "dark"] as const).map((mode) => {
        const { theme } = skin.modes[mode];
        return [mode, { id: theme.id, scheme: theme.colorScheme, bg: theme.bgMain, text: theme.textPrimary, accent: theme.accentPrimary }];
      })
    ),
  ])
);

export const SKIN_BOOT_SCRIPT = `(function(){try{if(location.hostname==='discord.ethone.dev'||/^\\/(discord|bot|leaderboard)(\\/|$)/.test(location.pathname))return;var P=${JSON.stringify(palettes)};var a=localStorage.getItem('${APPEARANCE_STORAGE_KEY}')||'auto',k='${DEFAULT_SKIN_ID}';var i=a.split(':');a=i[0];if(P[i[1]])k=i[1];var h=new Date().getHours();var m=a==='day'||a==='night'||a==='dark'?a:(h>=7&&h<19?'day':'night');var t=P[k][m],r=document.documentElement,s=r.style;r.setAttribute('data-skin',k);r.setAttribute('data-appearance',m);r.setAttribute('data-theme',t.id);r.setAttribute('data-color-scheme',t.scheme);s.colorScheme=t.scheme;s.setProperty('--background',t.bg);s.setProperty('--bg-main',t.bg);s.setProperty('--foreground',t.text);s.setProperty('--text-primary',t.text);s.setProperty('--accent',t.accent);s.setProperty('--accent-primary',t.accent);}catch(e){}})();`;
