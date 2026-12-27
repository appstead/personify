import { test } from 'node:test';
import assert from 'node:assert/strict';
import { themeSource } from '../src/core/activeTheme';
import type { ThemeKind } from '../src/core/activeTheme';

const KINDS: Readonly<Record<string, ThemeKind>> = { Dark: 'dark', Light: 'light', 'HC Dark': 'hcDark', 'HC Light': 'hcLight' };
const source = (kind: ThemeKind, settings: Record<string, unknown>): string => {
  const { key, follows } = themeSource({ kind, setting: (k) => settings[k], kindOf: (name) => KINDS[String(name)] ?? null });
  return `${key} ${follows ?? '-'}`;
};

test('the user chooses the theme unless VS Code follows the light and dark mode of the system', () => {
  assert.equal(source('dark', { 'workbench.colorTheme': 'Dark' }), 'workbench.colorTheme -');
  const follow = { 'workbench.colorTheme': 'Dark', 'window.autoDetectColorScheme': true };
  assert.equal(source('light', follow), 'workbench.preferredLightColorTheme window.autoDetectColorScheme');
  assert.equal(source('dark', follow), 'workbench.preferredDarkColorTheme window.autoDetectColorScheme');
});

test('high contrast of the system has settings of its own, for each of its two kinds', () => {
  assert.equal(source('hcDark', { 'workbench.colorTheme': 'Dark' }), 'workbench.preferredHighContrastColorTheme window.autoDetectHighContrast');
  assert.equal(source('hcLight', { 'workbench.colorTheme': 'Dark', 'window.autoDetectColorScheme': true }), 'workbench.preferredHighContrastLightColorTheme window.autoDetectHighContrast');
});

test('a high contrast theme the user chose is theirs, and so is any when VS Code does not follow the contrast', () => {
  assert.equal(source('hcDark', { 'workbench.colorTheme': 'HC Dark' }), 'workbench.colorTheme -');
  assert.equal(source('hcDark', { 'workbench.colorTheme': 'Not installed', 'window.autoDetectHighContrast': false }), 'workbench.colorTheme -');
  assert.equal(source('hcDark', { 'workbench.preferredDarkColorTheme': 'HC Dark', 'window.autoDetectColorScheme': true }), 'workbench.preferredDarkColorTheme window.autoDetectColorScheme');
});
