import {
  Hct,
  SchemeTonalSpot,
  argbFromHex
} from './material-color-utils.js';
import { logText, logCss, COLOR_PREFIX, schemeDeclarations } from './scheme.js';

const PRIMARY_URL = "https://steamloopback.host/skins/Material-Theme/css/main/colors/matugen.css";
const FALLBACK_URL = "https://millennium.host/v1/themes/Material-Theme/css/main/colors/matugen.css";
const SOURCES = [PRIMARY_URL, FALLBACK_URL];
const REFRESH_MS = 1500;
const PREFIX = COLOR_PREFIX;

/**
 * Matugen setups differ: some write `rgb(r, g, b)`, some only `r, g, b`,
 * and some desktop shells write a GTK-style file with no Material roles at all.
 * A file is only used when it actually carries Material colors,
 * otherwise the next source (or the accent color inside it) is tried.
 */
export function hasMaterialColors(text) {
  return new RegExp(`${PREFIX}primary\\s*:`).test(text);
}

/**
 * Wraps bare `r, g, b` values in rgb(), so they work as colors.
 */
export function normalizeMaterialCss(text) {
  return text.replace(
    new RegExp(`(${PREFIX}[\\w-]+\\s*:\\s*)(\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3})(\\s*[;}])`, 'g'),
    '$1rgb($2)$3'
  );
}

/**
 * Finds an accent color in a GTK/libadwaita-style matugen output.
 * Returns a hex string or null.
 */
export function accentFromGtkCss(text) {
  const rgb = text.match(/--adw-accent(?:-bg)?-rgb\s*:\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/);
  if (rgb) {
    return '#' + rgb.slice(1, 4).map(n => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('');
  }
  const hex = text.match(/(?:--accent-(?:bg-)?color|@define-color\s+accent_(?:bg_)?color)\s*:?\s*(#[0-9a-fA-F]{6})\b/);
  return hex ? hex[1].toLowerCase() : null;
}

/**
 * Builds a full Material color set from one accent color,
 * using the same scheme matugen uses by default (Tonal Spot).
 */
export function schemeCssFromAccent(hex, isDark) {
  const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(hex)), isDark, 0.0);
  const lines = schemeDeclarations(scheme);
  return `:root {\n  --theme-color: "Matugen";\n  --hue-rotate: 220deg;\n${lines.join('\n')}\n}`;
}

/**
 * Turns one matugen output into usable CSS, or null if it has no usable colors.
 */
export function cssFromMatugenOutput(text, isDark) {
  if (hasMaterialColors(text)) {
    return normalizeMaterialCss(text);
  }
  const accent = accentFromGtkCss(text);
  return accent ? schemeCssFromAccent(accent, isDark) : null;
}

async function fetchText(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    const text = await res.text();
    if (!res.ok || text.trim().toLowerCase().startsWith('<html') || text.includes('File Not Found')) {
      return null;
    }
    return text;
  } catch (e) {
    return null;
  }
}

const isDarkMode = () =>
  getComputedStyle(document.documentElement).getPropertyValue('--scheme').trim() !== 'light';

let lastSource = null;
let lastCss = null;
let refreshVersion = 0;
let fetching = 0;

function wallpaperAccent() {
  try {
    const hex = window.__materialWallpaper?.accent || localStorage.getItem('material-wallpaper-accent');
    return /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : null;
  } catch { return null; }
}

async function refresh(styleTag) {
  const version = ++refreshVersion;
  const isDark = isDarkMode();
  const accent = wallpaperAccent();
  if (accent) {
    const css = schemeCssFromAccent(accent, isDark);
    if (css !== lastCss) { styleTag.textContent = css; lastCss = css; }
    lastSource = 'wallpaper';
    return;
  }
  for (const url of SOURCES) {
    fetching++;
    let text;
    try { text = await fetchText(url); }
    finally { fetching--; }
    if (version !== refreshVersion) return;
    const css = text === null ? null : cssFromMatugenOutput(text, isDark);
    if (css === null) {
      continue;
    }
    if (url !== lastSource) {
      console.debug(logText, logCss, `matugen colors loaded from ${url}.`);
      lastSource = url;
    }
    if (css !== lastCss) {
      styleTag.textContent = css;
      lastCss = css;
    }
    return;
  }
  if (lastSource !== 'none') {
    console.warn(logText, logCss, `No usable matugen colors found in ${SOURCES.join(' or ')}.`);
    lastSource = 'none';
  }
}

if (typeof document !== 'undefined') {
  console.debug(logText, logCss, `matugen.js is running in ${window.location.href}.`);

  const styleTag = document.createElement('style');
  document.head.appendChild(styleTag);

  refresh(styleTag);
  const timer = setInterval(() => { if (!fetching) refresh(styleTag); }, REFRESH_MS);
  const onAccent = () => refresh(styleTag);
  const onStorage = event => { if (event.key === 'material-wallpaper-accent') onAccent(); };
  window.addEventListener('material-wallpaper-accent', onAccent);
  window.addEventListener('storage', onStorage);
  window.addEventListener('pagehide', () => {
    clearInterval(timer);
    window.removeEventListener('material-wallpaper-accent', onAccent);
    window.removeEventListener('storage', onStorage);
  }, { once: true });
}
