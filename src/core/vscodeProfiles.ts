// VS Code's own profiles, read from its globalStorage/storage.json: extensions have no API for them.
// The format is not documented, so anything unexpected means "no profiles".
import * as path from 'path';
import { isRecord, records, str } from './json';
import type { ProfileChoice } from './types';

export const DEFAULT_PROFILE = '__default__profile__';

export interface VscodeProfile {
  readonly id: string;
  readonly name: string;
  /** The keybindings.json it reads. */
  readonly file: string;
}

export interface VscodeProfiles {
  /** The default profile first. */
  readonly list: readonly VscodeProfile[];
  /** Workspace URI → the id of the profile it was last opened with. */
  readonly byWorkspace: Readonly<Record<string, string>>;
}

const FILE = 'keybindings.json';

export function parseVscodeProfiles(raw: unknown, userDir: string): VscodeProfiles {
  const root = isRecord(raw) ? raw : {};
  const main: VscodeProfile = { id: DEFAULT_PROFILE, name: 'Default', file: path.join(userDir, FILE) };
  const home = path.join(userDir, 'profiles');
  const others = records(root.userDataProfiles).flatMap((p): VscodeProfile[] => {
    const name = str(p.name);
    const location = str(p.location);
    if (!name || !location) return [];
    const dir = path.join(home, location);
    // The name of a folder inside profiles/; anything that leads out of it is not one.
    if (!dir.startsWith(home + path.sep)) return [];
    const shared = isRecord(p.useDefaultFlags) && p.useDefaultFlags.keybindings === true;
    return [{ id: location, name, file: shared ? main.file : path.join(dir, FILE) }];
  });
  const associations = isRecord(root.profileAssociations) ? root.profileAssociations.workspaces : undefined;
  const byWorkspace = Object.fromEntries(Object.entries(isRecord(associations) ? associations : {}).flatMap(([uri, id]) => (typeof id === 'string' ? [[uri, id]] : [])));
  return { list: [main, ...others], byWorkspace };
}

export function profileChoice(profiles: VscodeProfiles, { file, workspace }: { file: string; workspace: string | null }): ProfileChoice | null {
  const main = profiles.list[0];
  const separate = profiles.list.filter((p) => p === main || p.file !== main?.file);
  if (separate.length < 2) return null;
  const used = profiles.list.find((p) => p.id === (workspace === null ? undefined : profiles.byWorkspace[workspace]));
  const usedFile = separate.find((p) => p.file === used?.file);
  return {
    options: separate.map(({ id, name }) => ({ id, name })),
    current: separate.find((p) => p.file === file)?.id ?? null,
    suggested: usedFile && usedFile.file !== file ? usedFile.id : null,
  };
}
