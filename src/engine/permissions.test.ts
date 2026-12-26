import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SAFETY_POLICY,
  extractDeclaredCapabilities,
  validateScriptSecurity,
} from './permissions';

test('allows clean script with declared safe capabilities', () => {
  const code = `
-- @capability CAMERA.FOV
-- @capability CAMERA.SMOOTHING
local targetFov = 80
camera.SetFov(targetFov)
camera.SetSmoothing(0.75)
print("done")
`;
  const res = validateScriptSecurity(code, DEFAULT_SAFETY_POLICY);
  assert.equal(res.valid, true);
  assert.equal(res.syntaxErrors.length, 0);
  assert.equal(res.securityViolations.length, 0);
  assert.deepEqual(res.declaredCapabilities, ['CAMERA.FOV', 'CAMERA.SMOOTHING']);
});

test('ignores prohibited words inside comments and string literals', () => {
  const code = `
-- @capability GUI.OVERLAY
-- Excluded from reference: findBestTarget(), loadstring(), FireServer
print("Never call lockedTarget or AimAssistRadius")
visuals.SetScopeEnabled(true)
`;
  const res = validateScriptSecurity(code, DEFAULT_SAFETY_POLICY);
  assert.equal(res.valid, true);
  assert.equal(res.securityViolations.length, 0);
});

test('rejects aim assist and targeting logic outside comments', () => {
  const code = `
-- @capability CAMERA.FOV
local function findBestTarget()
  return nil
end
local lockedTarget = findBestTarget()
`;
  const res = validateScriptSecurity(code, DEFAULT_SAFETY_POLICY);
  assert.equal(res.valid, false);
  assert.ok(res.securityViolations.some((v) => v.code === 'SEC_TARGETING'));
});

test('rejects exploit execution and remote event calls', () => {
  const code = `
loadstring("print(1)")()
event:FireServer("bad")
`;
  const res = validateScriptSecurity(code, DEFAULT_SAFETY_POLICY);
  assert.equal(res.valid, false);
  assert.ok(res.securityViolations.some((v) => v.code === 'SEC_DYNAMIC_EXEC'));
  assert.ok(res.securityViolations.some((v) => v.code === 'SEC_REMOTE_EVENT'));
});

test('rejects unauthorized declared capability headers', () => {
  const code = `
-- @capability SERVER.MODIFY
-- @capability CAMERA.FOV
camera.SetFov(75)
`;
  const res = validateScriptSecurity(code, DEFAULT_SAFETY_POLICY);
  assert.equal(res.valid, false);
  assert.deepEqual(res.unauthorizedCapabilities, ['SERVER.MODIFY']);
});

test('enforces numeric bounds on FOV and offset magnitude', () => {
  const code = `
-- @capability CAMERA.FOV
-- @capability CAMERA.OFFSET
camera.SetFov(160)
camera.SetOffset(20, 20, 0)
`;
  const res = validateScriptSecurity(code, DEFAULT_SAFETY_POLICY);
  assert.equal(res.valid, false);
  assert.ok(res.numericViolations.some((v) => v.code === 'LIM_FOV_BOUNDS'));
  assert.ok(res.numericViolations.some((v) => v.code === 'LIM_OFFSET_BOUNDS'));
});

test('detects unclosed Luau blocks and brackets', () => {
  const code = `
if true then
  print("missing end")
`;
  const res = validateScriptSecurity(code, DEFAULT_SAFETY_POLICY);
  assert.equal(res.valid, false);
  assert.ok(res.syntaxErrors.some((e) => e.code === 'SYN_UNCLOSED_BLOCK'));
});

test('extracts declared capability headers in uppercase', () => {
  const caps = extractDeclaredCapabilities('-- @capability camera.fov\n-- @capability input.bindings');
  assert.deepEqual(caps, ['CAMERA.FOV', 'INPUT.BINDINGS']);
});
