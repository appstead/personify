// Shortcuts as text. The panel page loads this module too, so it imports nothing at run time.

// "cmd+shift+p" and "shift+cmd+p" are the same binding.
export function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((chord) => {
      const parts = chord.split('+');
      const last = parts.pop() ?? '';
      return [...parts.sort(), last].join('+');
    })
    .join(' ');
}

/**
 * The key of a press on a letter; null for any other. keybindings.json names a key by what the layout types, not by its
 * place: on QWERTZ the one at `KeyY` is Z, on Dvorak the one at `KeyW` is a comma. When it types neither a Latin letter
 * nor such a sign (another alphabet, Alt on macOS), the place decides.
 */
export function letterOf({ code, key }: { readonly code: string; readonly key: string }): string | null {
  const typed = key.toLowerCase();
  if (/^[a-z]$/.test(typed)) return typed;
  const place = /^Key([A-Z])$/.exec(code)?.[1];
  if (!place) return null;
  return /^[-=[\]\\;',./`]$/.test(typed) ? typed : place.toLowerCase();
}

/** macOS has both Cmd and Ctrl; everywhere else Ctrl does the job of Cmd. */
export type KeySystem = 'mac' | 'other';

export interface TranslatedKey {
  readonly key: string;
  /** The keys had two of the modifiers that become one, so the result is a guess. */
  readonly unclear: boolean;
}

/** A shortcut of the other system as `to` would have it, e.g. cmd+shift+k ↔ ctrl+shift+k. */
export function translateKey(key: string, to: KeySystem): TranslatedKey {
  let unclear = false;
  const chords = key.toLowerCase().trim().split(/\s+/).map((chord) => {
    const parts = chord.split('+');
    const last = parts.pop() ?? '';
    // VS Code keeps Ctrl for these on macOS too, where Cmd+Tab and Cmd+` belong to the system.
    if (to === 'mac' && (last === 'tab' || last === '`')) return chord;
    const from = to === 'mac' ? 'ctrl' : 'cmd';
    const system = parts.filter((p) => ['ctrl', 'cmd', 'win', 'meta'].includes(p));
    if (system.length > 1 || (to === 'mac' && system.some((p) => p !== 'ctrl'))) unclear = true;
    const next = parts.map((p) => (p === from ? (to === 'mac' ? 'cmd' : 'ctrl') : to === 'mac' && (p === 'win' || p === 'meta') ? 'ctrl' : p));
    return [...new Set(next), last].join('+');
  });
  return { key: chords.join(' '), unclear };
}
