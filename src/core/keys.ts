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
