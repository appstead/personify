// The command that switches setups without opening the panel.
import * as vscode from 'vscode';
import { errorMessage } from './core/json';
import type { Backups } from './backups';
import type { Edits } from './core/edits';

export async function switchSetup({ backups, edits, openProfiles }: { backups: Backups; edits: Edits; openProfiles: () => void }): Promise<void> {
  const items = backups.setups.map((s) => ({ label: s.name, description: s.theme ?? '', id: s.id }));
  if (!items.length) {
    const open = await vscode.window.showInformationMessage('There are no setups yet. Save one on the Profiles & backup page.', 'Open Personify');
    if (open) openProfiles();
    return;
  }
  const picked = await vscode.window.showQuickPick(items, { placeHolder: 'Switch to a setup', matchOnDescription: true });
  if (!picked) return;
  try {
    const name = await backups.applySetup(picked.id);
    if (name === null) return;
    const id = edits.next?.id ?? null;
    const undo = await vscode.window.showInformationMessage(`Switched to ${name}.`, 'Undo');
    if (undo && id !== null && !(await edits.undo(id))) void vscode.window.showInformationMessage('Something else was changed since. Undo it step by step in the Personify panel.');
  } catch (e) {
    void vscode.window.showErrorMessage(`Personify: ${errorMessage(e)}`);
  }
}
