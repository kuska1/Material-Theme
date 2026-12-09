import { Hct, argbFromHex } from './material-color-utils.js';
import { logText, logCss, createScheme, schemeToCss, applyMaterialColors, readThemeVariables } from './scheme.js';

console.debug(logText, logCss, `custom.js is running in ${window.location.href}.`);

function generateAndApplyScheme() {
  // Retrieve the system accent color, the theme mode (light/dark) and the scheme style in one style read
  const { accent: sourceHex, scheme: schemeMode, style } = readThemeVariables();

  if (!sourceHex || !schemeMode) {
    console.error(logText, logCss, `sourceHex (${sourceHex ?? null}) or scheme (${schemeMode ?? null}) is not defined in CSS.`);
    return;
  }

  // Create an HCT (Hue, Chroma, Tone) color object for high-precision color matching
  const sourceHct = Hct.fromInt(argbFromHex(sourceHex));
  const styleName = style || 'fidelity';
  const css = schemeToCss(createScheme(sourceHct, schemeMode === 'dark', styleName));

  // Writes <style id="material-colors"> only when the palette actually changed
  if (applyMaterialColors(css)) {
    console.info(logText, logCss, `${styleName} Scheme applied successfully using ${sourceHex}.`);
  }
}

// Initial execution
generateAndApplyScheme();

/**
 * Setup MutationObserver to watch for dynamic changes in the Steam accent color.
 * SteamBrew/Millenium injects the color into a specific style node.
 */
const styleNode = document.getElementById('RootColors');
if (styleNode) {
  const observer = new MutationObserver(() => generateAndApplyScheme());

  observer.observe(styleNode, {
    childList: true,
    characterData: true,
    subtree: true
  });
} else {
  console.warn(logText, logCss, '#RootColors not found. Dynamic updates disabled.');
}
