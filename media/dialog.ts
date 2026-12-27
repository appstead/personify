import { $, $opt, esc, targetOf } from './dom.js';

interface DialogOpts {
  title: string;
  body: string;
  /** Called with the data-d value of the button pressed; return false to keep the dialog open. */
  onAction: (action: string, dialog: HTMLElement) => boolean | void;
  onClose?: () => void;
  tone?: 'danger';
  /** While it says yes, Esc is left to what has the focus. */
  keepsEsc?: () => boolean;
}

/** A dialog over the panel: Esc and a click on the backdrop cancel; buttons carry data-d. */
export function openDialog({ title, body, onAction, onClose, tone, keepsEsc }: DialogOpts): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = `<div class="modal ${tone ?? ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${body}</div>`;
  document.body.appendChild(wrap);
  const dialog = $('.modal', wrap);
  const close = (): void => {
    wrap.remove();
    document.removeEventListener('keydown', onKey, true);
    onClose?.();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || keepsEsc?.()) return;
    e.stopPropagation();
    close();
  };
  document.addEventListener('keydown', onKey, true);
  wrap.addEventListener('mousedown', (e) => {
    if (e.target === wrap) close();
  });
  wrap.addEventListener('click', (e) => {
    const b = targetOf(e)?.closest<HTMLElement>('[data-d]');
    if (!b) return;
    if (b.dataset.d === 'cancel' || onAction(b.dataset.d ?? '', dialog) !== false) close();
  });
  $opt<HTMLElement>('[data-d="cancel"]', dialog)?.focus();
  return dialog;
}
