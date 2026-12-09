import {
  Hct,
  argbFromHex,
  argbFromRgb,
  Score
} from './material-color-utils.js';
import { logText, logCss, createScheme, schemeToCss, applyMaterialColors, readThemeVariables } from './scheme.js';

console.debug(logText, logCss, `dynamic.js is running in ${window.location.href}.`);

/**
 * Apply dynamic-only color transitions if animations are globally enabled.
 * This makes theme changes smooth when switching between games.
 */
const styleId = 'material-dynamic-transitions';
const animationsEnabled = getComputedStyle(document.documentElement)
    .getPropertyValue('--dynamic-color-transition-enabled').trim() === 'true';
const transitionCss = `*:not(img) {
            transition: background-color 0.4s cubic-bezier(0.4, 0.0, 0.2, 1), 
                        color 0.4s cubic-bezier(0.4, 0.0, 0.2, 1), 
                        fill 0.4s cubic-bezier(0.4, 0.0, 0.2, 1), 
                        border-color 0.4s cubic-bezier(0.4, 0.0, 0.2, 1);
        }`;
let transitionRemovalTimeout;

function enableDynamicTransitions() {
    if (!animationsEnabled) return;

    if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = transitionCss;
        document.head.appendChild(style);
    }

    clearTimeout(transitionRemovalTimeout);
    transitionRemovalTimeout = setTimeout(() => {
        const existingStyle = document.getElementById(styleId);
        if (existingStyle) {
            existingStyle.remove();
        }
    }, 450);
}

function disableDynamicTransitions() {
    const existingStyle = document.getElementById(styleId);
    if (existingStyle) {
        existingStyle.remove();
    }
    clearTimeout(transitionRemovalTimeout);
}

function selectAccentColor(data) {
  const histogram = new Map();
  for (let i = 0; i < data.length; i += 4) {
    // Match Material's image extraction: transparent edges do not vote for an accent.
    if (data[i + 3] !== 255) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    // Four bits per channel group nearby shades into at most 4096 buckets.
    const key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
    let bucket = histogram.get(key);
    if (!bucket) {
      bucket = { red: 0, green: 0, blue: 0, count: 0 };
      histogram.set(key, bucket);
    }
    bucket.red += r;
    bucket.green += g;
    bucket.blue += b;
    bucket.count++;
  }

  if (!histogram.size) return 0;
  const colors = new Map();
  for (const { red, green, blue, count } of histogram.values()) {
    const color = argbFromRgb(Math.round(red / count), Math.round(green / count), Math.round(blue / count));
    colors.set(color, count);
  }
  // Score uses hue population and chroma; zero leaves neutral artwork on the existing fallback path.
  return Score.score(colors, { desired: 1, fallbackColorARGB: 0 })[0];
}

/**
 * Extracts a dominant vibrant color from a game cover image.
 */
async function getAccentColorFromImage(img) {
  return new Promise((resolve, reject) => {
    if (!img.complete) {
      const cleanup = () => {
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onError);
      };
      const onLoad = () => {
        cleanup();
        resolve(getAccentColorFromImage(img));
      };
      const onError = (event) => {
        cleanup();
        reject(event);
      };
      img.addEventListener('load', onLoad);
      img.addEventListener('error', onError);
      return;
    }

    if (!img.naturalWidth || !img.naturalHeight) return reject(new Error('Image dimensions error'));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    // Keep the existing 100px sampling budget on both axes, without upscaling small artwork.
    const scale = Math.min(1, 100 / img.naturalWidth, 100 / img.naturalHeight);
    const newWidth = Math.max(1, Math.round(img.naturalWidth * scale));
    const newHeight = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.width = newWidth;
    canvas.height = newHeight;

    try {
      ctx.drawImage(img, 0, 0, newWidth, newHeight);
      const data = ctx.getImageData(0, 0, newWidth, newHeight).data;
      const color = selectAccentColor(data);
      if (color) resolve(color);
      else reject(new Error('No suitable color found in image'));
    } catch (e) { reject(e); }
  });
}

/**
 * Generates and applies a Material 3 color scheme to the document.
 * The scheme type is determined by the --md-color-generation-style CSS variable.
 */
async function generateAndApplyTheme(sourceArgb, { animate = true } = {}) {
  if (!sourceArgb) {
    console.error(logText, logCss, `sourceArgb (${sourceArgb ?? null}) is not exists.`);
    return;
  }

  // Read every theme variable in one style pass, before the transition stylesheet is inserted.
  // Reading after the insert would force a recalculation of the whole document with transitions attached.
  const vars = readThemeVariables();
  const isDark = (vars.scheme || 'dark') === 'dark';
  const styleName = vars.style || 'fidelity';

  let finalArgb = sourceArgb;
  if (typeof sourceArgb === 'string') {
      const cleanHex = sourceArgb.split(';')[0].trim().replace(/['"]/g, '').substring(0, 7);
      finalArgb = argbFromHex(cleanHex);
  }

  const css = schemeToCss(createScheme(Hct.fromInt(finalArgb), isDark, styleName));
  // Same palette (e.g. two games with one source color): skip the restyle and the transition.
  // Hidden windows and menus that are just being shown get the final colors without an animation.
  const changed = applyMaterialColors(css, () => {
    if (animate && !document.hidden) enableDynamicTransitions();
  });
  if (changed) console.info(logText, logCss, `${styleName} Scheme applied successfully using ${sourceArgb}.`);
}

/**
 * Main update logic: checks for a game cover image first, then falls back to system color.
 */
// Steam's readable class names survive client updates, unlike the hashed ones.
const blurredArtworkSelector = '.HeaderBackgroundImage > .ImgSrc.ImgBlur';
const originalArtworkSelector = '.HeaderBackgroundImage > .ImgContainer > .ImgSrc';
const artworkSelector = `${blurredArtworkSelector}, ${originalArtworkSelector}`;
const getArtworkImage = () => document.querySelector(blurredArtworkSelector)
                          ?? document.querySelector(originalArtworkSelector);
// The blurred hero first, then the original one: neutral blurred artwork can still have a usable accent in the original.
const getArtworkCandidates = () => {
  const blurred = document.querySelector(blurredArtworkSelector);
  const original = document.querySelector(originalArtworkSelector);
  return [blurred, original].filter((img, i, all) => img && img.src && !img.src.includes('clear.png') && all.indexOf(img) === i);
};
let themeUpdateId = 0;

async function updateTheme() {
  const updateId = ++themeUpdateId;
  const primaryImg = getArtworkImage();
  const primarySrc = primaryImg?.src;
  const isStale = () => updateId !== themeUpdateId || primaryImg !== getArtworkImage() || primaryImg?.src !== primarySrc;

  for (const img of getArtworkCandidates()) {
    const imageSrc = img.src;
    try {
      console.debug(logText, logCss, `Found image ${imageSrc}.`);
      const color = await getAccentColorFromImage(img);
      if (isStale() || img.src !== imageSrc) return;
      localStorage.setItem('material-dynamic-color', color.toString());
      await generateAndApplyTheme(color);
      return;
    } catch (e) {
      if (isStale() || img.src !== imageSrc) return;
      console.warn(logText, logCss, 'Image-based color failed, falling back:', e);
    }
  }

  // No artwork (e.g. library home right after Steam starts) or no usable color: keep the last game color.
  const storedDynamicColor = localStorage.getItem('material-dynamic-color');
  if (storedDynamicColor) {
    await generateAndApplyTheme(parseInt(storedDynamicColor, 10));
    return;
  }

  const systemColor = readThemeVariables().accent;
  if (systemColor) {
    await generateAndApplyTheme(argbFromHex(systemColor));
  } else {
    disableDynamicTransitions();
  }
}

// Debounce helper to prevent excessive calculations during UI updates
let updateTimeout;
function debounceUpdateTheme() {
  // Invalidate pending image loads as soon as navigation is observed.
  ++themeUpdateId;
  clearTimeout(updateTimeout);
  updateTimeout = setTimeout(updateTheme, 100);
}

// Check if current page is a game library page
const isLibraryPage = document.documentElement.classList.contains('Rp8QOGJ2DypeDniMnRBhr');

if (isLibraryPage) {
  // Watch for added artwork and source changes on reused image elements.
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes' && m.target.matches(artworkSelector)) {
        debounceUpdateTheme();
        return;
      }
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) {
          if (node.matches?.(artworkSelector) || node.querySelector?.(artworkSelector)) {
            debounceUpdateTheme();
            return;
          }
        }
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });

  // Watch for changes in the system accent color style node
  const styleNode = document.getElementById('RootColors');
  if (styleNode) {
    const styleObserver = new MutationObserver(debounceUpdateTheme);
    
    styleObserver.observe(styleNode, {
      childList: true,
      characterData: true,
      subtree: true
    });
  } else {
    console.warn(logText, logCss, '#RootColors not found. Dynamic updates disabled.');
  }

  // Run immediately on script load
  debounceUpdateTheme();
} else {
  console.debug(logText, logCss, 'Not a library page (missing .Rp8QOGJ2DypeDniMnRBhr). DOM watching disabled.');
  updateTheme();
}

// Sync dynamic color across windows (e.g. popups, friends list)
// Always active regardless of page type
// Steam keeps about a dozen hidden windows (menus, supernavs) in the same renderer thread as the library.
// Recoloring all of them on every game switch cost 130-210 ms of main-thread work, so hidden windows
// only remember the newest color and apply it when they are shown.
let pendingSyncedColor = null;
window.addEventListener('storage', (event) => {
  if (event.key !== 'material-dynamic-color' || !event.newValue) return;
  if (document.hidden) {
    pendingSyncedColor = event.newValue;
    return;
  }
  generateAndApplyTheme(parseInt(event.newValue, 10));
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden || pendingSyncedColor === null) return;
  const color = pendingSyncedColor;
  pendingSyncedColor = null;
  generateAndApplyTheme(parseInt(color, 10), { animate: false });
});
