// The arguments of a shortcut in the Add / Change dialog: JSON, or a list of steps for a shortcut that runs several commands.
import { argsText, parseArgs, sequenceArgs, stepsOf } from '../src/core/sequence.js';
import type { ParsedArgs, Step } from '../src/core/sequence';
import { $, $$, esc, targetOf } from './dom.js';

export interface ArgsEditor {
  /** What the fields say now, checked. */
  read: () => ParsedArgs;
  /** Switches between one command's arguments and a list of steps. */
  setSequence: (on: boolean) => void;
}

const stepHtml = (step: Step): string => `
  <div class="step">
    <input type="text" class="text step-command" list="cmd-list" placeholder="Command id" spellcheck="false" value="${esc(step.command)}" aria-label="Command">
    <input type="text" class="text step-args" placeholder="Arguments (JSON)" spellcheck="false" value="${esc(step.args)}" aria-label="Arguments">
    <button class="icon-btn" data-step="up" title="Run earlier">↑</button>
    <button class="icon-btn" data-step="remove" title="Remove this step">✕</button>
  </div>`;

const EMPTY: Step = { command: '', args: '' };

export function wireArgsEditor(box: HTMLElement, { args, sequence }: { args: unknown; sequence: boolean }): ArgsEditor {
  const known = stepsOf(args);
  let steps = sequence && (known !== null || args === undefined);
  const readSteps = (): Step[] => $$('.step', box).map((s) => ({ command: $<HTMLInputElement>('.step-command', s).value, args: $<HTMLInputElement>('.step-args', s).value }));
  const renderSteps = (list: readonly Step[]): void => {
    $('.steps', box).innerHTML = list.map(stepHtml).join('');
  };
  const render = (): void => {
    box.innerHTML = steps
      ? `<div class="field"><span>Commands <small class="muted">(run one after another)</small></span><div class="steps"></div><div><button class="btn secondary" data-step="add">+ Add step</button></div></div>`
      : `<label class="field"><span>Arguments <small class="muted">(optional, JSON)</small></span><input type="text" class="text" id="rec-args" placeholder="e.g. { &quot;to&quot;: &quot;down&quot; }" spellcheck="false" value="${esc(argsText(args))}"></label>`;
    if (steps) renderSteps(known?.length ? known : [EMPTY, EMPTY]);
  };
  box.addEventListener('click', (e) => {
    const b = targetOf(e)?.closest<HTMLElement>('[data-step]');
    if (!b) return;
    const list = readSteps();
    const at = $$('.step', box).findIndex((s) => s.contains(b));
    if (b.dataset.step === 'add') list.push(EMPTY);
    else if (b.dataset.step === 'remove') list.splice(at, 1);
    else if (at > 0) list.splice(at - 1, 0, ...list.splice(at, 1));
    renderSteps(list);
    if (b.dataset.step === 'add') $$('.step-command', box).at(-1)?.focus();
  });
  render();
  return {
    read: () => (steps ? sequenceArgs(readSteps()) : parseArgs($<HTMLInputElement>('#rec-args', box).value)),
    setSequence: (on) => {
      if (steps === on) return;
      steps = on;
      render();
    },
  };
}
