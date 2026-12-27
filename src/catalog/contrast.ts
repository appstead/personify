// Which text lies on which background, for the readability hint. Plain data; the panel page loads this module too.

export interface TextOn {
  /** Backgrounds from the top one down: those above may be see-through or unset. */
  readonly on: readonly string[];
  /** Meant to stand back, like comments and line numbers, or an icon rather than text. */
  readonly quiet: boolean;
}

const text = (...on: string[]): TextOn => ({ on, quiet: false });
const quiet = (...on: string[]): TextOn => ({ on, quiet: true });
const status = text('sideBar.background');
const bracket = quiet('editor.background');

/** By color key. Terminal colors other than the text are left out: VS Code adjusts them itself (Minimum contrast ratio). */
export const TEXT_ON: Readonly<Record<string, TextOn>> = {
  'sideBar.foreground': text('sideBar.background'),
  'sideBarTitle.foreground': text('sideBar.background'),
  'sideBarSectionHeader.foreground': text('sideBarSectionHeader.background', 'sideBar.background'),
  'list.activeSelectionForeground': text('list.activeSelectionBackground', 'sideBar.background'),
  'gitDecoration.modifiedResourceForeground': status,
  'gitDecoration.untrackedResourceForeground': status,
  'gitDecoration.addedResourceForeground': status,
  'gitDecoration.deletedResourceForeground': status,
  'gitDecoration.conflictingResourceForeground': status,
  'gitDecoration.ignoredResourceForeground': quiet('sideBar.background'),
  'activityBar.foreground': quiet('activityBar.background'),
  'activityBar.inactiveForeground': quiet('activityBar.background'),
  'activityBarBadge.foreground': text('activityBarBadge.background', 'activityBar.background'),
  'editor.foreground': text('editor.background'),
  'editorLineNumber.foreground': quiet('editorGutter.background', 'editor.background'),
  'editorLineNumber.activeForeground': quiet('editorGutter.background', 'editor.background'),
  'editorInlayHint.foreground': quiet('editorInlayHint.background', 'editor.background'),
  'editorBracketHighlight.foreground1': bracket,
  'editorBracketHighlight.foreground2': bracket,
  'editorBracketHighlight.foreground3': bracket,
  'editorBracketHighlight.foreground4': bracket,
  'editorBracketHighlight.foreground5': bracket,
  'editorBracketHighlight.foreground6': bracket,
  'tab.activeForeground': text('tab.activeBackground', 'editor.background'),
  'tab.inactiveForeground': quiet('tab.inactiveBackground', 'editorGroupHeader.tabsBackground', 'editor.background'),
  'terminal.foreground': text('terminal.background', 'panel.background', 'editor.background'),
  'panelTitle.activeForeground': text('panel.background', 'editor.background'),
  'panelTitle.inactiveForeground': quiet('panel.background', 'editor.background'),
  'titleBar.activeForeground': text('titleBar.activeBackground'),
  'titleBar.inactiveForeground': quiet('titleBar.inactiveBackground'),
  'commandCenter.foreground': text('commandCenter.background', 'titleBar.activeBackground'),
  'statusBar.foreground': text('statusBar.background'),
  'statusBar.debuggingForeground': text('statusBar.debuggingBackground'),
  'statusBarItem.remoteForeground': text('statusBarItem.remoteBackground', 'statusBar.background'),
  'button.foreground': text('button.background'),
  'button.secondaryForeground': text('button.secondaryBackground', 'editor.background'),
  'input.foreground': text('input.background', 'editor.background'),
  'input.placeholderForeground': quiet('input.background', 'editor.background'),
  'dropdown.foreground': text('dropdown.background', 'editor.background'),
  'quickInput.foreground': text('quickInput.background'),
  'notifications.foreground': text('notifications.background'),
  'badge.foreground': text('badge.background'),
};
