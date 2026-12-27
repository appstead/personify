// Arguments of a shortcut, and several commands on one shortcut through VS Code's own `runCommands`. The panel page loads this module too.
import { isRecord, str } from './json.js';

export const RUN_COMMANDS = 'runCommands';

export interface Step {
  readonly command: string;
  /** JSON as typed; empty for none. */
  readonly args: string;
}

/** `value` is undefined when there are no arguments. */
export type ParsedArgs = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly error: string };

/** What was typed as arguments: JSON, or nothing. */
export function parseArgs(text: string): ParsedArgs {
  if (!text.trim()) return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: 'Arguments must be JSON, e.g. { "to": "down" } or "text" in quotes' };
  }
}

export const argsText = (args: unknown): string => (args === undefined ? '' : JSON.stringify(args));

/** The steps of a `runCommands` shortcut; null when its arguments hold anything the list of steps would lose. */
export function stepsOf(args: unknown): Step[] | null {
  if (!isRecord(args) || !Array.isArray(args.commands) || Object.keys(args).length !== 1) return null;
  const steps = args.commands.map((c: unknown): Step | null => {
    if (typeof c === 'string') return { command: c, args: '' };
    const command = isRecord(c) ? str(c.command) : null;
    return isRecord(c) && command && Object.keys(c).every((k) => k === 'command' || k === 'args') ? { command, args: argsText(c.args) } : null;
  });
  return steps.every((s) => s !== null) ? steps : null;
}

/** The arguments of `runCommands` for these steps. Empty rows are skipped. */
export function sequenceArgs(steps: readonly Step[]): ParsedArgs {
  const commands: unknown[] = [];
  for (const [i, step] of steps.entries()) {
    const command = step.command.trim();
    const args = parseArgs(step.args);
    if (!args.ok) return { ok: false, error: `Step ${i + 1}: ${args.error}` };
    if (!command && args.value !== undefined) return { ok: false, error: `Step ${i + 1} has arguments but no command` };
    if (command) commands.push(args.value === undefined ? command : { command, args: args.value });
  }
  return commands.length ? { ok: true, value: { commands } } : { ok: false, error: 'Add at least one command' };
}
