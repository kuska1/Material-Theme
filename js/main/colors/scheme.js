import {
  SchemeFidelity,
  SchemeTonalSpot,
  SchemeVibrant,
  SchemeExpressive,
  SchemeNeutral,
  SchemeMonochrome
} from './material-color-utils.js';

/**
 * Shared helpers for the color scripts (custom.js, dynamic.js, matugen.js).
 * Only one of those scripts runs at a time, so this module holds no state and has no side effects.
 */

export const logText = '%c Material ';
export const logCss = 'background: #256ab8; color: #ffffff';

export const COLOR_PREFIX = '--md-sys-color-';

/** Every Material 3 color role written as a --md-sys-color-* variable. */
export const COLOR_ROLES = [
  'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer',
  'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
  'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
  'error', 'onError', 'errorContainer', 'onErrorContainer',
  'background', 'onBackground',
  'surface', 'onSurface', 'surfaceVariant', 'onSurfaceVariant',
  'surfaceDim', 'surfaceBright',
  'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer', 'surfaceContainerHigh', 'surfaceContainerHighest',
  'outline', 'outlineVariant', 'shadow', 'scrim', 'surfaceTint',
  'inverseSurface', 'inverseOnSurface', 'inversePrimary',
  'primaryFixed', 'primaryFixedDim', 'onPrimaryFixed', 'onPrimaryFixedVariant',
  'secondaryFixed', 'secondaryFixedDim', 'onSecondaryFixed', 'onSecondaryFixedVariant',
  'tertiaryFixed', 'tertiaryFixedDim', 'onTertiaryFixed', 'onTertiaryFixedVariant'
];

/**
 * Independent ARGB to HEX conversion.
 * The standard hexFromArgb function is broken in the Steam Community, so we're using our own.
 */
export const argbToHex = (argb) => '#' + (argb >>> 0).toString(16).padStart(8, '0').substring(2).toLowerCase();

/**
 * Converts camelCase strings to kebab-case.
 * Example: primaryContainer -> primary-container
 */
export const toKebabCase = (str) => str.replace(/[A-Z]/g, m => '-' + m.toLowerCase());

/**
 * Reads every theme variable the color scripts need in one style pass.
 * Each getComputedStyle read can force a style recalculation, so callers read once and pass the values on.
 */
export function readThemeVariables() {
  const computedStyle = getComputedStyle(document.documentElement);
  const read = name => computedStyle.getPropertyValue(name).trim();
  return {
    scheme: read('--scheme'),
    style: read('--md-color-generation-style'),
    accent: read('--custom-accent-color'),
  };
}

/**
 * Maps the --md-color-generation-style value to the corresponding Scheme class.
 * Falls back to SchemeFidelity if the value is unknown or not set.
 */
export function createScheme(sourceHct, isDark, style = '') {
  switch (style.toLowerCase()) {
    case 'tonal-spot':   return new SchemeTonalSpot(sourceHct, isDark, 0.0);
    case 'vibrant':      return new SchemeVibrant(sourceHct, isDark, 0.0);
    case 'expressive':   return new SchemeExpressive(sourceHct, isDark, 0.0);
    case 'neutral':      return new SchemeNeutral(sourceHct, isDark, 0.0);
    case 'monochrome':   return new SchemeMonochrome(sourceHct, isDark, 0.0);
    case 'fidelity':
    default:             return new SchemeFidelity(sourceHct, isDark, 0.0);
  }
}

/** One `  --md-sys-color-<role>: #rrggbb;` declaration per role the scheme provides. */
export function schemeDeclarations(scheme) {
  const lines = [];
  for (const role of COLOR_ROLES) {
    try {
      const argb = scheme[role];
      if (argb !== undefined && argb !== null) {
        lines.push(`  ${COLOR_PREFIX}${toKebabCase(role)}: ${argbToHex(argb)};`);
      }
    } catch (err) {
      console.error(logText, logCss, `Error: ${err}`);
    }
  }
  return lines;
}

/** The scheme as the :root block written to #material-colors. */
export const schemeToCss = (scheme) => `:root {${schemeDeclarations(scheme).join('\n')}}`;

/**
 * Writes the palette to <style id="material-colors">.
 * Returns false without touching the document when the palette is unchanged,
 * so an identical palette costs no restyle. `beforeWrite` runs only when the palette changes.
 */
export function applyMaterialColors(css, beforeWrite) {
  let styleEl = document.getElementById('material-colors');
  if (styleEl && styleEl.textContent === css) return false;
  beforeWrite?.();
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'material-colors';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = css;
  return true;
}
