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
