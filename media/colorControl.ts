// The swatch with a hex field that every color setting uses.
import { $ } from './dom.js';

export const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
function splitHex(h: string): { rgb: string; alpha: string } {
  let x = h.slice(1);
  if (x.length <= 4)
    x = x
      .split('')
      .map((c) => c + c)
      .join('');
  return { rgb: `#${x.slice(0, 6).toLowerCase()}`, alpha: x.slice(6) };
}
function normalizeHex(raw: string): string | null {
  let v = raw.trim();
  if (/^[0-9a-f]{3,8}$/i.test(v)) v = `#${v}`;
  return HEX_RE.test(v) ? v.toLowerCase() : null;
}

export const colorControl = (attrs = ''): string => `
  <div class="color-ctl empty" ${attrs}>
    <label class="swatch" title="Pick a color"><input type="color" class="color-picker" tabindex="-1"><span class="swatch-fill"></span></label>
    <input type="text" class="hex" list="used-colors" placeholder="theme" spellcheck="false" maxlength="9" aria-label="Hex color">
  </div>`;

export function setColorCtl(ctl: HTMLElement | null, value: string | null): void {
  if (!ctl) return;
  ctl.dataset.value = value || '';
  const hex = $<HTMLInputElement>('.hex', ctl);
  if (document.activeElement !== hex) {
    hex.value = value || '';
    hex.classList.remove('invalid');
  }
  ctl.classList.toggle('empty', !value);
  $('.swatch-fill', ctl).style.background = value || '';
  if (value && HEX_RE.test(value)) $<HTMLInputElement>('.color-picker', ctl).value = splitHex(value).rgb;
}

// Shared input handling for every .color-ctl; calls onColor(ctl, value|null).
export function handleColorEvent(e: Event, onColor: (ctl: HTMLElement, value: string | null) => void): boolean {
  const t = e.target;
  if (!(t instanceof HTMLInputElement)) return false;
  const ctl = t.closest<HTMLElement>('.color-ctl');
  if (!ctl) return false;
  if (t.classList.contains('color-picker') && e.type === 'input') {
    const old = ctl.dataset.value;
    const alpha = old && HEX_RE.test(old) ? splitHex(old).alpha : '';
    const value = t.value + alpha;
    $<HTMLInputElement>('.hex', ctl).value = value;
    setColorCtl(ctl, value);
    onColor(ctl, value);
    return true;
  }
  if (t.classList.contains('hex')) {
    const raw = t.value.trim();
    if (!raw) {
      t.classList.remove('invalid');
      setColorCtl(ctl, null);
      onColor(ctl, null);
      return true;
    }
    const value = normalizeHex(raw);
    if (value) {
      t.classList.remove('invalid');
      ctl.dataset.value = value;
      ctl.classList.remove('empty');
      $('.swatch-fill', ctl).style.background = value;
      $<HTMLInputElement>('.color-picker', ctl).value = splitHex(value).rgb;
      onColor(ctl, value);
    } else if (e.type === 'change') {
      t.classList.add('invalid');
    }
    return true;
  }
  return false;
}
