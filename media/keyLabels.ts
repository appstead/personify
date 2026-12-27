// Key presses as keybindings.json writes them, and shortcuts as key caps.
import { esc } from './dom.js';
import { S, isMac } from './state.js';

const CODE_MAP: Record<string, string> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'enter', NumpadEnter: 'enter',
  Escape: 'escape', Backspace: 'backspace', Tab: 'tab', Space: 'space', Delete: 'delete', Insert: 'insert',
  Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown', Minus: '-', Equal: '=', BracketLeft: '[',
  BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
  Backquote: '`', IntlBackslash: 'oem_102', NumpadAdd: 'numpad_add', NumpadSubtract: 'numpad_subtract',
  NumpadMultiply: 'numpad_multiply', NumpadDivide: 'numpad_divide', NumpadDecimal: 'numpad_decimal',
  Pause: 'pausebreak', ContextMenu: 'contextmenu',
};
const MODIFIER_CODES = /^(Shift|Control|Alt|Meta|OS|CapsLock|Fn)/;

export function keyFromEvent(e: KeyboardEvent): string | null {
  if (MODIFIER_CODES.test(e.code) || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return null;
  let k = CODE_MAP[e.code];
  if (!k) {
    if (/^Key[A-Z]$/.test(e.code)) k = e.code.slice(3).toLowerCase();
    else if (/^Digit\d$/.test(e.code)) k = e.code.slice(5);
    else if (/^F\d{1,2}$/.test(e.code)) k = e.code.toLowerCase();
    else if (/^Numpad\d$/.test(e.code)) k = `numpad${e.code.slice(6)}`;
    else k = (e.key || '').toLowerCase();
  }
  if (!k) return null;
  const mods: string[] = [];
  if (e.ctrlKey) mods.push('ctrl');
  if (e.shiftKey) mods.push('shift');
  if (e.altKey) mods.push('alt');
  if (e.metaKey) mods.push(isMac() ? 'cmd' : S.platform === 'win32' ? 'win' : 'meta');
  return [...mods, k].join('+');
}

const MAC_SYMBOLS: Record<string, string> = { cmd: '⌘', ctrl: '⌃', alt: '⌥', shift: '⇧' };
const KEY_NAMES: Record<string, string> = { up: '↑', down: '↓', left: '←', right: '→', enter: '↵', escape: 'Esc', backspace: '⌫', delete: 'Del', space: 'Space', tab: 'Tab', pageup: 'PgUp', pagedown: 'PgDn', meta: 'Meta', win: 'Win' };
function prettyPart(p: string): string {
  const symbol = isMac() ? MAC_SYMBOLS[p] : undefined;
  if (symbol) return symbol;
  const name = KEY_NAMES[p];
  if (name) return name;
  return p.length === 1 ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1);
}
export function keyHtml(key: string): string {
  if (!key) return '<span class="muted">—</span>';
  return key
    .trim()
    .split(/\s+/)
    .map((chord) => `<span class="chord">${chord.split('+').map((p) => `<kbd>${esc(prettyPart(p))}</kbd>`).join('')}</span>`)
    .join('<span class="chord-sep">then</span>');
}
