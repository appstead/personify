import * as vscode from 'vscode';
import { Customizations } from './src/core/customizations';
import { Edits } from './src/core/edits';
import { KeybindingStore } from './src/keybindings';
import { PersonifyPanel } from './src/panel';
import { vscodeConfig } from './src/settings';
import type { Tab } from './src/core/types';

export function activate(context: vscode.ExtensionContext): void {
  const store = new KeybindingStore(context.globalStorageUri);
  const customizations = new Customizations(vscodeConfig);
  const edits = new Edits({ settings: customizations, keybindings: store.disk, now: Date.now });
  const open = (tab?: Tab): void => PersonifyPanel.show(context, { store, customizations, edits }, tab);

  context.subscriptions.push(
    vscode.commands.registerCommand('personify.open', () => open()),
    vscode.commands.registerCommand('personify.openHotkeys', () => open('hotkeys')),
    vscode.commands.registerCommand('personify.openAppearance', () => open('appearance')),
    vscode.commands.registerCommand('personify.openSyntax', () => open('syntax')),
    vscode.extensions.onDidChange(() => store.invalidate()),
    PersonifyPanel.owner
  );

  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  status.text = '$(paintcan) Personify';
  status.tooltip = 'Customize hotkeys, colors, fonts and syntax';
  status.command = 'personify.open';
  const syncStatus = (): void => {
    // Any value but false shows it, as the default does.
    if (vscode.workspace.getConfiguration('personify').get<unknown>('showStatusBarItem') !== false) status.show();
    else status.hide();
  };
  syncStatus();
  context.subscriptions.push(
    status,
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('personify.showStatusBarItem')) syncStatus();
    })
  );
}
