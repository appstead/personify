// One color for a whole window, so projects can be told apart: the title bar, status bar and activity bar made from it.
import { contrast, over, parseColor, readableShade, toHex } from './color.js';
import type { Rgba } from './color';

const LIGHT: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const DARK: Rgba = { r: 21, g: 21, b: 21, a: 1 };
/** Where the picked color goes as it is; the current one is read back from here. */
const MAIN = 'titleBar.activeBackground';

/** Color key → value for a project of this color; null when it is not a color. */
export function projectColors(color: string): Record<string, string> | null {
  const picked = parseColor(color);
  if (!picked) return null;
  const main = { ...picked, a: 1 };
  const text = contrast(LIGHT, main) >= contrast(DARK, main) ? LIGHT : DARK;
  // Icons and a window in the background stand back, but can still be read.
  const quiet = readableShade({ ...text, a: 0.65 }, main, 3) ?? toHex(text);
  const inactive = over({ ...(text === LIGHT ? DARK : LIGHT), a: 0.15 }, main);
  return {
    [MAIN]: toHex(main),
    'titleBar.activeForeground': toHex(text),
    'titleBar.inactiveBackground': toHex(inactive),
    'titleBar.inactiveForeground': readableShade({ ...text, a: 0.65 }, inactive, 3) ?? toHex(text),
    'activityBar.background': toHex(main),
    'activityBar.foreground': toHex(text),
    'activityBar.inactiveForeground': quiet,
    'statusBar.background': toHex(main),
    'statusBar.foreground': toHex(text),
  };
}

/** The project color `colors` were made from; null when there is none. */
export function currentProjectColor(colors: Readonly<Record<string, string>>): string | null {
  const main = colors[MAIN];
  const made = main ? projectColors(main) : null;
  return main && made && Object.entries(made).every(([key, value]) => colors[key] === value) ? main : null;
}

/** What to write for `next`, or to take the color away for null. Values the user has changed since are left as they are. */
export function projectColorChanges(colors: Readonly<Record<string, string>>, next: string | null): Record<string, string | null> {
  if (next !== null) return projectColors(next) ?? {};
  const made = projectColors(colors[MAIN] ?? '') ?? {};
  return Object.fromEntries(Object.entries(made).flatMap(([key, value]) => (colors[key] === value ? [[key, null]] : [])));
}
