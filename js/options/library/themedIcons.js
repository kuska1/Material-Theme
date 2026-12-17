import { Hct, argbFromRgb } from '../../main/colors/material-color-utils.js';

const logText = '%c Material ';
const logCss = 'background: #256ab8; color: #ffffff';

/**
 * Themed game icons, modelled on Android 13+ themed icons.
 *
 * Steam game icons have no monochrome layer, so instead of tinting a silhouette we
 * do what Android does for icons without one: drop the colour, keep the luminance,
 * and map luminance onto tones of the primary hue (a duotone in HCT space).
 * An SVG filter does the mapping at paint time, so it only has to be rebuilt when
 * the colour scheme changes.
 *
 * Auto contrast: dull icons would end up as a few neighbouring tones, so each icon's
 * luminance range is measured once and stretched to the full tone range. Icons
 * share one filter per quantized range, so the number of filters stays small.
 */

const prefix = 'material-themed-icon';
const svgId = `${prefix}-svg`;
const styleId = `${prefix}-style`;
const attr = 'data-material-contrast';
const iconSelector = '.GameIcon img';

// Tones the luminance range is spread over, darkest to lightest.
const tones = [8, 20, 32, 45, 60, 74, 86, 95];
// Android themed icons are muted; cap chroma so vivid game-art seeds stay readable.
const maxChroma = 40;

// Auto contrast: luminance range is quantized to 1/steps, measured between percentiles.
const steps = 20;
const lowPercentile = 0.02;
const highPercentile = 0.98;
// Never stretch more than 4x, so flat icons do not turn into noise.
const minRange = 0.25;
const skipRange = 0.85;
const sampleSize = 32;
const fullRange = `0-${steps}`;

const SVG_NS = 'http://www.w3.org/2000/svg';
const LUMA = [0.2126, 0.7152, 0.0722];

let tables = null;
let svg = null;
const filters = new Map();       // range key -> feComponentTransfer
const rangeBySrc = new Map();    // icon src -> range key

/* ---------- colour ---------- */

/** Resolves a color custom property (space-toggle values included) to ARGB. */
let probe;
function resolveColor(property) {
  if (!probe) {
    probe = document.createElement('span');
    probe.style.display = 'none';
    document.body.appendChild(probe);
  }
  probe.style.color = `var(${property})`;
  const match = getComputedStyle(probe).color.match(/[\d.]+/g);
  if (!match || match.length < 3) return null;
  return argbFromRgb(Math.round(+match[0]), Math.round(+match[1]), Math.round(+match[2]));
}

function buildTables(sourceArgb) {
  const source = Hct.fromInt(sourceArgb);
  const chroma = Math.min(source.chroma, maxChroma);
  const r = [], g = [], b = [];
  for (const tone of tones) {
    const argb = Hct.from(source.hue, chroma, tone).toInt();
    r.push((((argb >> 16) & 255) / 255).toFixed(4));
    g.push((((argb >> 8) & 255) / 255).toFixed(4));
    b.push(((argb & 255) / 255).toFixed(4));
  }
  return { R: r.join(' '), G: g.join(' '), B: b.join(' ') };
}

function applyTables(transfer) {
  for (const channel of ['R', 'G', 'B']) {
    transfer.querySelector(`feFunc${channel}`).setAttribute('tableValues', tables[channel]);
  }
}

/* ---------- filters ---------- */

function ensureSvg() {
  if (svg?.isConnected) return svg;
  svg = document.createElementNS(SVG_NS, 'svg');
  svg.id = svgId;
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.appendChild(svg);
  return svg;
}

/** Filter for one luminance range: stretch [lo, hi] to [0, 1], then map onto tones. */
function getFilter(key) {
  if (filters.has(key)) return;
  const [lo, hi] = key.split('-').map(n => +n / steps);
  const slope = 1 / (hi - lo);

  const filter = document.createElementNS(SVG_NS, 'filter');
  filter.id = `${prefix}-${key}`;
  // Work on sRGB values, otherwise the tone table is applied to linear light.
  filter.setAttribute('color-interpolation-filters', 'sRGB');

  // Luma into every channel with the contrast stretch folded in; alpha untouched.
  const row = `${LUMA.map(w => (w * slope).toFixed(5)).join(' ')} 0 ${(-lo * slope).toFixed(5)}`;
  const luma = document.createElementNS(SVG_NS, 'feColorMatrix');
  luma.setAttribute('type', 'matrix');
  luma.setAttribute('values', `${row} ${row} ${row} 0 0 0 1 0`);

  const transfer = document.createElementNS(SVG_NS, 'feComponentTransfer');
  for (const channel of ['R', 'G', 'B']) {
    const func = document.createElementNS(SVG_NS, `feFunc${channel}`);
    func.setAttribute('type', 'table');
    transfer.appendChild(func);
  }
  applyTables(transfer);

  filter.append(luma, transfer);
  ensureSvg().appendChild(filter);
  filters.set(key, transfer);
  writeStyle();
}

/** CSS points icons at filters; only for filters that exist, a dangling url() can hide them. */
function writeStyle() {
  let style = document.getElementById(styleId);
  if (!style) {
    style = document.createElement('style');
    style.id = styleId;
    document.head.appendChild(style);
  }
  const rules = [`${iconSelector} { filter: url(#${prefix}-${fullRange}); }`];
  for (const key of filters.keys()) {
    if (key !== fullRange) rules.push(`${iconSelector}[${attr}="${key}"] { filter: url(#${prefix}-${key}); }`);
  }
  style.textContent = rules.join('\n');
}

/* ---------- auto contrast ---------- */

let canvas, ctx;

/** Measures an icon's luminance spread; returns a quantized "lo-hi" key. */
function measureRange(img) {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = sampleSize;
    ctx = canvas.getContext('2d', { willReadFrequently: true });
  }
  ctx.clearRect(0, 0, sampleSize, sampleSize);
  ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
  const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

  const histogram = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue; // transparent pixels are not part of the icon
    histogram[Math.round(LUMA[0] * data[i] + LUMA[1] * data[i + 1] + LUMA[2] * data[i + 2])]++;
    count++;
  }
  if (!count) return fullRange;

  const percentile = (p) => {
    const target = p * count;
    let seen = 0;
    for (let v = 0; v < 256; v++) {
      seen += histogram[v];
      if (seen >= target) return v / 255;
    }
    return 1;
  };
  let lo = percentile(lowPercentile);
  let hi = percentile(highPercentile);

  // Already contrasty: a small stretch is invisible and only costs another filter.
  if (hi - lo >= skipRange) return fullRange;
  if (hi - lo < minRange) {
    const mid = Math.min(1 - minRange / 2, Math.max(minRange / 2, (lo + hi) / 2));
    lo = mid - minRange / 2;
    hi = mid + minRange / 2;
  }
  // Round outwards so the quantized range never clips the measured one.
  const loStep = Math.max(0, Math.floor(lo * steps + 1e-6));
  const hiStep = Math.min(steps, Math.ceil(hi * steps - 1e-6));
  return `${loStep}-${hiStep}`;
}

function processIcon(img) {
  const src = img.currentSrc || img.src;
  if (!src || !img.complete || !img.naturalWidth) return;

  let key = rangeBySrc.get(src);
  if (!key) {
    try {
      key = measureRange(img);
    } catch {
      key = fullRange; // cross-origin or broken image: plain themed filter
    }
    rangeBySrc.set(src, key);
  }
  if (key === fullRange) {
    img.removeAttribute(attr);
    return;
  }
  getFilter(key);
  if (img.getAttribute(attr) !== key) img.setAttribute(attr, key);
}

// The game list is virtualized: rows are created on scroll and <img> elements are reused.
const queue = new Set();
let frame = 0;
function enqueue(img) {
  queue.add(img);
  if (!frame) frame = requestAnimationFrame(flush);
}
function flush() {
  frame = 0;
  for (const img of queue) {
    if (!img.isConnected) continue;
    if (img.complete) processIcon(img);
    else img.addEventListener('load', () => processIcon(img), { once: true });
  }
  queue.clear();
}

function scan(root) {
  if (root.matches?.(iconSelector)) enqueue(root);
  root.querySelectorAll?.(iconSelector).forEach(enqueue);
}

/* ---------- lifecycle ---------- */

let lastSource = null;
function updateColors() {
  const source = resolveColor('--md-sys-color-primary');
  if (source === null || source === lastSource) return;
  lastSource = source;
  tables = buildTables(source);
  if (!filters.has(fullRange)) getFilter(fullRange);
  for (const transfer of filters.values()) applyTables(transfer);
}

function start() {
  updateColors();

  // Colours change when dynamic.js rewrites #material-colors or a colour CSS is swapped.
  let timeout;
  const scheduleColors = () => {
    clearTimeout(timeout);
    timeout = setTimeout(updateColors, 100);
  };
  new MutationObserver(scheduleColors).observe(document.head, {
    childList: true, subtree: true, characterData: true, attributes: true
  });
  new MutationObserver(scheduleColors).observe(document.documentElement, {
    attributes: true, attributeFilter: ['class', 'style']
  });

  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes') {
        if (m.target.matches(iconSelector)) enqueue(m.target);
      } else {
        m.addedNodes.forEach(node => node.nodeType === 1 && scan(node));
      }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });

  scan(document.body);
}

if (document.body) start();
else document.addEventListener('DOMContentLoaded', start, { once: true });

console.debug(logText, logCss, 'themedIcons.js is running.');
