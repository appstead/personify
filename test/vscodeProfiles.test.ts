import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as path from 'node:path';
import { DEFAULT_PROFILE, parseVscodeProfiles, profileChoice } from '../src/core/vscodeProfiles';

const DIR = path.join(path.sep, 'u', 'User');
const file = (...parts: string[]): string => path.join(DIR, ...parts, 'keybindings.json');
const storage = {
  userDataProfiles: [
    { name: 'Work', location: '-abc123' },
    { name: 'Agents', location: 'builtin/agents', useDefaultFlags: { keybindings: true } },
  ],
  profileAssociations: { workspaces: { 'file:///work': '-abc123', 'file:///home': DEFAULT_PROFILE, 'file:///agents': 'builtin/agents' } },
};

test('a profile has its own keybindings.json unless it shares the default one', () => {
  assert.deepEqual(parseVscodeProfiles(storage, DIR).list, [
    { id: DEFAULT_PROFILE, name: 'Default', file: file() },
    { id: '-abc123', name: 'Work', file: file('profiles', '-abc123') },
    { id: 'builtin/agents', name: 'Agents', file: file() },
  ]);
});

test('an unknown format means only the default profile, and a location never leads out of profiles/', () => {
  const only = [{ id: DEFAULT_PROFILE, name: 'Default', file: file() }];
  for (const raw of [null, [], { userDataProfiles: 'x' }, { userDataProfiles: [{ name: 'x' }, { location: 'y' }, 5] }, { userDataProfiles: [{ name: 'evil', location: '../../etc' }, { name: 'self', location: '.' }] }]) {
    assert.deepEqual(parseVscodeProfiles(raw, DIR).list, only);
  }
});

test('the profile of the window is suggested only when its file is not the one being edited', () => {
  const profiles = parseVscodeProfiles(storage, DIR);
  const at = (workspace: string | null, edited: string) => profileChoice(profiles, { file: edited, workspace });
  const options = [{ id: DEFAULT_PROFILE, name: 'Default' }, { id: '-abc123', name: 'Work' }];
  assert.deepEqual(at('file:///work', file()), { options, current: DEFAULT_PROFILE, suggested: '-abc123' });
  assert.deepEqual(at('file:///work', file('profiles', '-abc123')), { options, current: '-abc123', suggested: null });
  assert.equal(at('file:///home', file())?.suggested, null);
  assert.equal(at('file:///agents', file())?.suggested, null, 'it shares the default file');
  assert.deepEqual(at(null, '/dotfiles/keybindings.json'), { options, current: null, suggested: null });
});

test('there is nothing to choose while every profile shares one file', () => {
  assert.equal(profileChoice(parseVscodeProfiles({ userDataProfiles: [storage.userDataProfiles[1]] }, DIR), { file: file(), workspace: null }), null);
});
