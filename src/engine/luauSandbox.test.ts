import test from 'node:test';
import assert from 'node:assert/strict';
import { executeControlledScript } from './luauSandbox';
import { createDefaultState } from './storage';

test('executes safe script when capabilities are explicitly granted', () => {
  const state = createDefaultState();
  const code = `
-- @capability CAMERA.FOV
-- @capability CAMERA.SMOOTHING
-- @capability GUI.CROSSHAIR
camera.SetFov(86)
camera.SetSmoothing(0.8)
visuals.SetCrosshairStyle("brackets")
`;
  const res = executeControlledScript('test.luau', code, state, [
    'CAMERA.FOV',
    'CAMERA.SMOOTHING',
    'GUI.CROSSHAIR',
  ]);
  assert.equal(res.status, 'success');
  assert.equal(res.nextState.camera.fov, 86);
  assert.equal(res.nextState.camera.smoothing, 0.8);
  assert.equal(res.nextState.visuals.crosshairStyle, 'brackets');
  // Original snapshot remains unmodified for rollback
  assert.equal(res.previousState.camera.fov, 70);
});

test('rejects script when explicit permission grant is missing', () => {
  const state = createDefaultState();
  const code = `
-- @capability CAMERA.FOV
camera.SetFov(90)
`;
  const res = executeControlledScript('ungranted.luau', code, state, []);
  assert.equal(res.status, 'rejected');
  assert.equal(res.nextState.camera.fov, 70);
});

test('rejects script requesting prohibited API without modifying state', () => {
  const state = createDefaultState();
  const code = `
-- @capability CAMERA.FOV
camera.SetFov(85)
writefile("hack.txt", "nope")
`;
  const res = executeControlledScript('blocked.luau', code, state, ['CAMERA.FOV']);
  assert.equal(res.status, 'rejected');
  assert.equal(res.nextState.camera.fov, 70);
});
