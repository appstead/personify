// Which setting names the active color theme: the user's choice, or one that VS Code follows the system with.

export type ThemeKind = 'light' | 'dark' | 'hcLight' | 'hcDark';

const COLOR_THEME = 'workbench.colorTheme';
const FOLLOW_SCHEME = 'window.autoDetectColorScheme';
const FOLLOW_CONTRAST = 'window.autoDetectHighContrast';
const PREFERRED: Readonly<Record<ThemeKind, string>> = {
  light: 'workbench.preferredLightColorTheme',
  dark: 'workbench.preferredDarkColorTheme',
  hcLight: 'workbench.preferredHighContrastLightColorTheme',
  hcDark: 'workbench.preferredHighContrastColorTheme',
};

/** What the name of the active theme depends on, besides the system. */
export const THEME_NAME_KEYS: readonly string[] = [COLOR_THEME, FOLLOW_SCHEME, FOLLOW_CONTRAST, ...Object.values(PREFERRED)];

export interface ThemeSource {
  /** The setting that holds the theme's name. */
  readonly key: string;
  /** The setting that lets the system choose, so that writing `workbench.colorTheme` does nothing; null when the user chooses. */
  readonly follows: string | null;
}

interface ThemeSourceArgs {
  /** Of the theme on the screen. */
  kind: ThemeKind;
  setting: (key: string) => unknown;
  /** Of the installed theme of that name; null when there is none. */
  kindOf: (name: unknown) => ThemeKind | null;
}

export function themeSource({ kind, setting, kindOf }: ThemeSourceArgs): ThemeSource {
  const follows = setting(FOLLOW_SCHEME) === true;
  const contrast = kind === 'hcLight' || kind === 'hcDark';
  const byScheme = kind === 'light' || kind === 'hcLight' ? PREFERRED.light : PREFERRED.dark;
  const usual: ThemeSource = follows ? { key: byScheme, follows: FOLLOW_SCHEME } : { key: COLOR_THEME, follows: null };
  // No API tells whether the system is in high contrast. It is when such a theme is shown that the usual setting does not name.
  if (!contrast || setting(FOLLOW_CONTRAST) === false || kindOf(setting(usual.key)) === kind) return usual;
  return { key: PREFERRED[kind], follows: FOLLOW_CONTRAST };
}
