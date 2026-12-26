import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBindingMap,
  DEFAULT_KEY_BINDINGS,
  detectBindingConflicts,
  INPUT_PROFILE_PRESETS,
  restoreDefaultBindings,
  toRobloxKeyCode,
} from './inputLogic';

test('default WASD bindings have zero conflicts', () => {
  assert.deepEqual(detectBindingConflicts(DEFAULT_KEY_BINDINGS), []);
});

test('OJKL right-hand preset has zero conflicts', () => {
  const updated = applyBindingMap(DEFAULT_KEY_BINDINGS, INPUT_PROFILE_PRESETS.ojkl.map);
  assert.deepEqual(detectBindingConflicts(updated), []);
  assert.equal(updated.find((b) => b.action === 'forward')?.key, 'O');
  assert.equal(updated.find((b) => b.action === 'left')?.key, 'J');
  assert.equal(updated.find((b) => b.action === 'backward')?.key, 'L');
  assert.equal(updated.find((b) => b.action === 'right')?.key, 'K');
});

test('detects duplicate keybinding conflict accurately', () => {
  const conflicted = applyBindingMap(DEFAULT_KEY_BINDINGS, { forward: 'R' });
  const conflicts = detectBindingConflicts(conflicted);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].key, 'R');
  assert.deepEqual(conflicts[0].actions.sort(), ['cameraReset', 'forward']);
});

test('restoreDefaultBindings reverts custom bindings cleanly', () => {
  const custom = applyBindingMap(DEFAULT_KEY_BINDINGS, { forward: 'O', left: 'J' });
  const restored = restoreDefaultBindings(custom);
  assert.equal(restored.find((b) => b.action === 'forward')?.key, 'W');
  assert.equal(restored.find((b) => b.action === 'left')?.key, 'A');
});

test('converts key names to valid Roblox Enum.KeyCode strings', () => {
  assert.equal(toRobloxKeyCode('j'), 'Enum.KeyCode.J');
  assert.equal(toRobloxKeyCode('ArrowUp'), 'Enum.KeyCode.Up');
  assert.equal(toRobloxKeyCode('Space'), 'Enum.KeyCode.Space');
  assert.equal(toRobloxKeyCode('Shift'), 'Enum.KeyCode.LeftShift');
});
