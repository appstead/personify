// The card that gives this workspace a color of its own.
import { colorControl, handleColorEvent, setColorCtl } from './colorControl.js';
import { $opt, $$, targetOf } from './dom.js';
import { S, flushPending, send } from './state.js';

const PRESETS = ['#1f6feb', '#2e7d32', '#c2185b', '#b45309', '#6a1b9a', '#00838f', '#b91c1c', '#455a64'];

export const projectColorHtml = (): string => `
  <section class="card" id="project-color">
    <div class="card-head"><h3>Color of this project <small>Paints the title bar, status bar and activity bar of this workspace, so its window is easy to spot.</small></h3><button class="btn ghost" data-project="remove">Remove color</button></div>
    <div class="project-row"><div class="tp-presets">${PRESETS.map((c) => `<button class="tp-preset" data-project-color="${c}" title="${c}" aria-label="${c}"></button>`).join('')}</div>${colorControl()}</div>
    <div class="note">ⓘ Always saved to this workspace's <code>.vscode/settings.json</code>. If that file is in git, everyone who works on the project gets the color.</div>
  </section>`;

export function syncProjectColor(): void {
  const card = $opt('#project-color');
  if (!card) return;
  const closed = !S.prefs?.hasWorkspace;
  card.classList.toggle('off', closed);
  card.title = closed ? 'Open a folder first: the color is saved in it' : '';
  setColorCtl($opt('.color-ctl', card), S.projectColor);
  for (const b of $$('.tp-preset', card)) {
    b.style.background = b.dataset.projectColor ?? '';
    b.classList.toggle('active', b.dataset.projectColor === S.projectColor);
  }
  $opt('[data-project="remove"]', card)?.classList.toggle('hidden', S.projectColor === null);
}

const choose = (color: string | null): void => {
  flushPending();
  send({ type: 'projectColor', color });
};

/** True when the event was about the card, which is not one of the settings of the page. */
export function handleProjectColor(e: Event): boolean {
  const t = targetOf(e);
  if (!t?.closest('#project-color')) return false;
  if (!S.prefs?.hasWorkspace) return true;
  // On change only: dragging in the picker would write many times a second.
  if (e.type === 'change') handleColorEvent(e, (_, value) => value !== S.projectColor && choose(value));
  if (e.type === 'click') {
    const preset = t.closest<HTMLElement>('[data-project-color]')?.dataset.projectColor;
    if (preset) choose(preset);
    else if (t.closest('[data-project="remove"]')) choose(null);
  }
  return true;
}
