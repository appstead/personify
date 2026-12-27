// Small helpers over the page: finding elements, escaping text for HTML, toasts.

/** An element the page itself rendered, so it is there. */
export function $<T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Personify: ${sel} is missing`);
  return el;
}
export const $opt = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null => root.querySelector<T>(sel);
export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T[] => Array.from(root.querySelectorAll<T>(sel));
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string | number): string => String(s).replace(/[&<>"']/g, (c) => ESC[c] ?? c);
/** The element an event happened on, when it is one. */
export const targetOf = (e: Event): Element | null => (e.target instanceof Element ? e.target : null);

interface ToastAction {
  label: string;
  run: () => void;
}

export function toast(text: string, kind: ToastKind = 'info', action?: ToastAction): void {
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = text;
  if (action) {
    const button = document.createElement('button');
    button.className = 'toast-action';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      action.run();
      el.remove();
    });
    el.appendChild(button);
  }
  $('#toasts').appendChild(el);
  // An error is read, and an action reached for, longer than a confirmation.
  const ms = kind === 'error' || action ? 6000 : 3000;
  setTimeout(() => el.classList.add('hide'), ms);
  setTimeout(() => el.remove(), ms + 500);
}

export function flash(el: HTMLElement): void {
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}
