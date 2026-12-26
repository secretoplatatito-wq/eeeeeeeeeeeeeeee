/**
 * Exportable Roblox Luau modules, Reference Script analysis diff,
 * Rojo project config, and Windows / Android GitHub Actions workflows.
 * All Luau modules are generated dynamically from the user's live COOLEXC state.
 */

import { toRobloxKeyCode } from './inputLogic';
import type { CoolexcState } from './types';

export interface ExportableArtifact {
  id: string;
  filename: string;
  category: 'Luau Module' | 'Studio LocalScript' | 'Architecture' | 'CI Workflow';
  environment: string;
  description: string;
  generate: (state: CoolexcState) => string;
}

export interface ReferenceDiffItem {
  component: string;
  status: 'kept' | 'excluded' | 'improved';
  reason: string;
}

export const REFERENCE_SCRIPT_AUDIT: ReferenceDiffItem[] = [
  { component: 'Players, RunService, UserInputService, TweenService', status: 'kept', reason: 'Standard supported Roblox client services used for local camera and input handling.' },
  { component: 'CurrentCamera, CameraType, CFrame, FieldOfView', status: 'kept', reason: 'Used exclusively for personal FOV, reversible offset, and Studio freecam.' },
  { component: 'ScreenGui, Frame, TextLabel, TextButton, UICorner', status: 'kept', reason: 'Retained for clean, reversible personal HUD and scope reticle overlay.' },
  { component: 'InputChanged, InputBegan, InputEnded', status: 'kept', reason: 'Used for local mouse wheel zoom, touch sensitivity, and custom key bindings.' },
  { component: 'Zoom slider, FOV adjust, sensitivity, smoothing, reset', status: 'improved', reason: 'Refactored with exponential frame-delta damping and atomic safety restoration.' },
  { component: 'findBestTarget()', status: 'excluded', reason: 'Removed completely. Automatic player target acquisition is prohibited.' },
  { component: 'isValidTarget()', status: 'excluded', reason: 'Removed completely. Scanning players for combat/targeting violates safety rules.' },
  { component: 'lockedTarget', status: 'excluded', reason: 'Removed completely. No target locking or camera snapping is permitted.' },
  { component: 'AimAssistRadius & AimAssistStrength', status: 'excluded', reason: 'Removed completely. Scope provides visual magnification only.' },
  { component: 'Nearby transparency manipulation & world-part scanning', status: 'excluded', reason: 'Removed to prevent unauthorized visibility changes or unnecessary frame drops.' },
  { component: 'Excessive camera offsets & unnecessary streaming requests', status: 'excluded', reason: 'Bounded by SafetyPolicy.maxOffsetMagnitude and removed arbitrary streaming calls.' },
];

export const EXPORTABLE_ARTIFACTS: ExportableArtifact[] = [
  {
    id: 'permission-manager',
    filename: 'PermissionManager.luau',
    category: 'Luau Module',
    environment: 'Roblox Studio / ReplicatedStorage',
    description: 'Explicit capability-based gatekeeper controlling Camera, Input, GUI, and Performance APIs.',
    generate: (state) => `--!strict
-- COOLEXC :: PermissionManager.luau
-- Explicit capability-based permission layer for controlled LocalScript environments.

local PermissionManager = {}

export type AllowedCapability =
	"CAMERA.READ" | "CAMERA.FOV" | "CAMERA.OFFSET" | "CAMERA.SENSITIVITY" | "CAMERA.SMOOTHING" | "CAMERA.PRESETS"
	| "INPUT.BINDINGS" | "INPUT.SENSITIVITY" | "INPUT.DISPLAY" | "INPUT.SHORTCUTS"
	| "GUI.OVERLAY" | "GUI.HUD" | "GUI.CROSSHAIR" | "GUI.SCALE"
	| "PERFORMANCE.MONITOR" | "PERFORMANCE.FRAMETIME" | "PERFORMANCE.SMOOTHING" | "PERFORMANCE.DIAGNOSTICS"

local ALLOWED: { [string]: boolean } = {
	["CAMERA.READ"] = ${state.safety.allowedGroups.CAMERA},
	["CAMERA.FOV"] = ${state.safety.allowedGroups.CAMERA},
	["CAMERA.OFFSET"] = ${state.safety.allowedGroups.CAMERA},
	["CAMERA.SENSITIVITY"] = ${state.safety.allowedGroups.CAMERA},
	["CAMERA.SMOOTHING"] = ${state.safety.allowedGroups.CAMERA},
	["CAMERA.PRESETS"] = ${state.safety.allowedGroups.CAMERA},
	["INPUT.BINDINGS"] = ${state.safety.allowedGroups.INPUT},
	["INPUT.SENSITIVITY"] = ${state.safety.allowedGroups.INPUT},
	["INPUT.DISPLAY"] = ${state.safety.allowedGroups.INPUT},
	["INPUT.SHORTCUTS"] = ${state.safety.allowedGroups.INPUT},
	["GUI.OVERLAY"] = ${state.safety.allowedGroups.GUI},
	["GUI.HUD"] = ${state.safety.allowedGroups.GUI},
	["GUI.CROSSHAIR"] = ${state.safety.allowedGroups.GUI},
	["GUI.SCALE"] = ${state.safety.allowedGroups.GUI},
	["PERFORMANCE.MONITOR"] = ${state.safety.allowedGroups.PERFORMANCE},
	["PERFORMANCE.FRAMETIME"] = ${state.safety.allowedGroups.PERFORMANCE},
	["PERFORMANCE.SMOOTHING"] = ${state.safety.allowedGroups.PERFORMANCE},
	["PERFORMANCE.DIAGNOSTICS"] = ${state.safety.allowedGroups.PERFORMANCE},
}

PermissionManager.Limits = {
	FovMin = ${state.safety.fovMinLimit},
	FovMax = ${state.safety.fovMaxLimit},
	MaxOffsetMagnitude = ${state.safety.maxOffsetMagnitude},
	StrictMode = ${state.safety.strictMode},
}

function PermissionManager.IsAllowed(capability: string): boolean
	return ALLOWED[capability] == true
end

function PermissionManager.AssertCapability(granted: { [string]: boolean }, required: string)
	if not PermissionManager.IsAllowed(required) then
		error(("[COOLEXC] Capability '%s' is prohibited or disabled by policy."):format(required), 2)
	end
	if PermissionManager.Limits.StrictMode and not granted[required] then
		error(("[COOLEXC] Script did not receive explicit grant for '%s'."):format(required), 2)
	end
end

function PermissionManager.ClampFov(fov: number): number
	return math.clamp(fov, PermissionManager.Limits.FovMin, PermissionManager.Limits.FovMax)
end

function PermissionManager.ClampOffset(offset: Vector3): Vector3
	local mag = offset.Magnitude
	if mag > PermissionManager.Limits.MaxOffsetMagnitude then
		return offset.Unit * PermissionManager.Limits.MaxOffsetMagnitude
	end
	return offset
end

return table.freeze(PermissionManager)
`,
  },
  {
    id: 'camera-engine',
    filename: 'CameraEngine.luau',
    category: 'Luau Module',
    environment: 'Roblox Studio / Compatible LocalScript',
    description: 'Legitimate personal camera controller with FOV, zoom, smoothing, offset, and reversible freecam.',
    generate: (state) => {
      const zoomKey = toRobloxKeyCode(state.input.bindings.find((b) => b.action === 'zoomModifier')?.key ?? 'J');
      const freecamKey = toRobloxKeyCode(state.input.bindings.find((b) => b.action === 'freecamToggle')?.key ?? 'P');
      const resetKey = toRobloxKeyCode(state.input.bindings.find((b) => b.action === 'cameraReset')?.key ?? 'R');
      return `--!strict
-- COOLEXC :: CameraEngine.luau
-- Non-destructive personal camera customization.
-- Strictly excludes aim assist, target acquisition, player locking, or world scanning.

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")

local PermissionManager = require(script.Parent.PermissionManager)

local CameraEngine = {}
local camera = workspace.CurrentCamera

local baselineFov = camera.FieldOfView
local baselineType = camera.CameraType

local config = {
	baseFov = ${state.camera.baseFov},
	zoomLevel = ${state.camera.zoomLevel.toFixed(2)},
	smoothing = ${state.camera.smoothing.toFixed(2)},
	mouseSensitivity = ${state.camera.mouseSensitivity.toFixed(2)},
	touchSensitivity = ${state.camera.touchSensitivity.toFixed(2)},
	freecamSpeed = ${state.camera.freecamSpeed.toFixed(2)},
	offset = Vector3.new(${state.camera.offsetX.toFixed(2)}, ${state.camera.offsetY.toFixed(2)}, ${state.camera.offsetZ.toFixed(2)}),
	invertY = ${state.camera.invertY},
	zoomModifier = ${zoomKey},
	freecamKey = ${freecamKey},
	resetKey = ${resetKey},
}

local freecamEnabled = false
local yaw, pitch = 0, 0
local freecamPos = Vector3.zero
local currentFov = config.baseFov
local zoomModHeld = false
local connections: { RBXScriptConnection } = {}

local function getTargetFov(): number
	return PermissionManager.ClampFov(config.baseFov / math.max(1, config.zoomLevel))
end

function CameraEngine.SetFov(fov: number)
	config.baseFov = PermissionManager.ClampFov(fov)
end

function CameraEngine.SetZoom(zoom: number)
	config.zoomLevel = math.clamp(zoom, 1, 6)
end

function CameraEngine.SetSmoothing(value: number)
	config.smoothing = math.clamp(value, 0, 0.95)
end

function CameraEngine.SetOffset(offset: Vector3)
	config.offset = PermissionManager.ClampOffset(offset)
end

function CameraEngine.ToggleFreecam(forceState: boolean?)
	local nextState = if forceState ~= nil then forceState else not freecamEnabled
	freecamEnabled = nextState
	if freecamEnabled then
		local cf = camera.CFrame
		freecamPos = cf.Position
		local ry, rx = cf:ToEulerAnglesYXZ()
		pitch = ry
		yaw = rx
		camera.CameraType = Enum.CameraType.Scriptable
	else
		camera.CameraType = baselineType
	end
end

function CameraEngine.Reset()
	freecamEnabled = false
	config.zoomLevel = 1
	config.offset = Vector3.zero
	camera.CameraType = baselineType
	TweenService:Create(
		camera,
		TweenInfo.new(0.22, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
		{ FieldOfView = baselineFov }
	):Play()
	currentFov = baselineFov
end

function CameraEngine.Start()
	table.insert(connections, UserInputService.InputBegan:Connect(function(input, processed)
		if processed then return end
		if input.KeyCode == config.zoomModifier then
			zoomModHeld = true
		elseif input.KeyCode == config.freecamKey then
			CameraEngine.ToggleFreecam()
		elseif input.KeyCode == config.resetKey then
			CameraEngine.Reset()
		end
	end))

	table.insert(connections, UserInputService.InputEnded:Connect(function(input)
		if input.KeyCode == config.zoomModifier then
			zoomModHeld = false
		end
	end))

	table.insert(connections, UserInputService.InputChanged:Connect(function(input, processed)
		if processed then return end
		if input.UserInputType == Enum.UserInputType.MouseWheel and zoomModHeld then
			CameraEngine.SetZoom(config.zoomLevel + input.Position.Z * 0.35)
		elseif freecamEnabled and input.UserInputType == Enum.UserInputType.MouseMovement then
			local dir = if config.invertY then 1 else -1
			yaw -= input.Delta.X * 0.003 * config.mouseSensitivity
			pitch = math.clamp(pitch + input.Delta.Y * 0.003 * config.mouseSensitivity * dir, -1.45, 1.45)
		end
	end))

	table.insert(connections, RunService.RenderStepped:Connect(function(dt)
		-- Frame-delta-aware exponential smoothing (legitimate motion damping, NOT fake FPS)
		local alpha = if config.smoothing <= 0 then 1 else 1 - math.pow(config.smoothing, dt * 60)
		local target = getTargetFov()
		currentFov += (target - currentFov) * alpha
		camera.FieldOfView = PermissionManager.ClampFov(currentFov)

		if freecamEnabled then
			local rot = CFrame.Angles(0, yaw, 0) * CFrame.Angles(pitch, 0, 0)
			camera.CFrame = CFrame.new(freecamPos + config.offset) * rot
		end
	end))
end

function CameraEngine.Destroy()
	for _, conn in ipairs(connections) do
		conn:Disconnect()
	end
	table.clear(connections)
	CameraEngine.Reset()
end

return CameraEngine
`;
    },
  },
  {
    id: 'sniper-scope-overlay',
    filename: 'SniperScopeOverlay.client.luau',
    category: 'Studio LocalScript',
    environment: 'StarterPlayerScripts (Visual-Only)',
    description: 'Refactored from reference script: retains Scope UI, Zoom slider, FOV, sensitivity & reset. Removes all targeting.',
    generate: (state) => `--!strict
-- COOLEXC :: SniperScopeOverlay.client.luau
-- Refactored from reference SniperScopeHUD.
-- EXCLUSIONS: findBestTarget, isValidTarget, lockedTarget, AimAssistRadius, AimAssistStrength,
-- nearby transparency changes, world-part scanning, excessive offsets, and streaming requests.

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")

local localPlayer = Players.LocalPlayer
local playerGui = localPlayer:WaitForChild("PlayerGui")
local camera = workspace.CurrentCamera

local baseFov = ${state.camera.baseFov}
local zoomLevel = ${state.camera.zoomLevel.toFixed(2)}
local scopeActive = ${state.camera.scopeEnabled}

local screenGui = Instance.new("ScreenGui")
screenGui.Name = "COOLEXC_ScopeOverlay"
screenGui.IgnoreGuiInset = true
screenGui.ResetOnSpawn = false
screenGui.Enabled = scopeActive
screenGui.Parent = playerGui

local vignette = Instance.new("Frame")
vignette.Size = UDim2.fromScale(1, 1)
vignette.BackgroundColor3 = Color3.fromRGB(8, 7, 13)
vignette.BackgroundTransparency = ${(1 - state.visuals.scopeVignette * 0.65).toFixed(2)}
vignette.Parent = screenGui

local reticle = Instance.new("Frame")
reticle.AnchorPoint = Vector2.new(0.5, 0.5)
reticle.Position = UDim2.fromScale(0.5, 0.5)
reticle.Size = UDim2.fromOffset(320, 320)
reticle.BackgroundTransparency = 1
reticle.Parent = screenGui

local ringCorner = Instance.new("UICorner")
ringCorner.CornerRadius = UDim.new(1, 0)
ringCorner.Parent = reticle

local ringStroke = Instance.new("UIStroke")
ringStroke.Thickness = ${state.visuals.scopeRingThickness}
ringStroke.Color = Color3.fromRGB(167, 139, 250)
ringStroke.Transparency = ${(1 - state.visuals.scopeReticleOpacity).toFixed(2)}
ringStroke.Parent = reticle

local magLabel = Instance.new("TextLabel")
magLabel.AnchorPoint = Vector2.new(0.5, 0)
magLabel.Position = UDim2.new(0.5, 0, 0.5, 176)
magLabel.Size = UDim2.fromOffset(120, 26)
magLabel.BackgroundTransparency = 1
magLabel.Font = Enum.Font.Code
magLabel.TextSize = 14
magLabel.TextColor3 = Color3.fromRGB(237, 233, 246)
magLabel.Text = string.format("%.1fx", zoomLevel)
magLabel.Visible = ${state.visuals.scopeShowMagnification}
magLabel.Parent = screenGui

local resetBtn = Instance.new("TextButton")
resetBtn.AnchorPoint = Vector2.new(1, 1)
resetBtn.Position = UDim2.new(1, -24, 1, -24)
resetBtn.Size = UDim2.fromOffset(120, 34)
resetBtn.BackgroundColor3 = Color3.fromRGB(22, 18, 36)
resetBtn.TextColor3 = Color3.fromRGB(237, 233, 246)
resetBtn.Font = Enum.Font.GothamMedium
resetBtn.TextSize = 13
resetBtn.Text = "Reset Camera"
resetBtn.Parent = screenGui

local btnCorner = Instance.new("UICorner")
btnCorner.CornerRadius = UDim.new(0, 8)
btnCorner.Parent = resetBtn

local function applyZoom(nextZoom: number)
	zoomLevel = math.clamp(nextZoom, 1, 6)
	magLabel.Text = string.format("%.1fx", zoomLevel)
	local targetFov = math.clamp(baseFov / zoomLevel, ${state.safety.fovMinLimit}, ${state.safety.fovMaxLimit})
	TweenService:Create(
		camera,
		TweenInfo.new(0.16, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
		{ FieldOfView = targetFov }
	):Play()
end

resetBtn.MouseButton1Click:Connect(function()
	scopeActive = false
	screenGui.Enabled = false
	applyZoom(1)
end)

UserInputService.InputBegan:Connect(function(input, processed)
	if processed then return end
	if input.KeyCode == ${toRobloxKeyCode(state.input.bindings.find((b) => b.action === 'scopeToggle')?.key ?? 'V')} then
		scopeActive = not scopeActive
		screenGui.Enabled = scopeActive
		applyZoom(if scopeActive then 2.5 else 1)
	elseif input.KeyCode == ${toRobloxKeyCode(state.input.bindings.find((b) => b.action === 'cameraReset')?.key ?? 'R')} then
		scopeActive = false
		screenGui.Enabled = false
		applyZoom(1)
	end
end)

UserInputService.InputChanged:Connect(function(input, processed)
	if processed or not scopeActive then return end
	if input.UserInputType == Enum.UserInputType.MouseWheel then
		applyZoom(zoomLevel + input.Position.Z * ${state.input.wheelZoomStep.toFixed(2)})
	end
end)

RunService.RenderStepped:Connect(function()
	-- Visual telemetry only; zero targeting or locking.
	magLabel.Text = string.format("%.1fx  |  %.0f°", zoomLevel, camera.FieldOfView)
end)
`,
  },
  {
    id: 'performance-engine',
    filename: 'PerformanceEngine.luau',
    category: 'Luau Module',
    environment: 'Roblox Studio / Compatible LocalScript',
    description: 'Genuine RenderStepped frame-time monitor with honest frame interpolation documentation.',
    generate: (state) => `--!strict
-- COOLEXC :: PerformanceEngine.luau
-- Profile: ${state.performance.profile}
-- HONEST TECHNICAL NOTE:
-- Luau cannot synthesize or insert additional rendered GPU frames into the Roblox engine.
-- Frame interpolation that increases true engine FPS is NOT possible through supported APIs.
-- Instead, this module provides real RenderStepped frame-time profiling, consistency metrics,
-- and legitimate delta-aware camera motion smoothing without adding input latency.

local RunService = game:GetService("RunService")
local Stats = game:GetService("Stats")

local PerformanceEngine = {}

local windowSize = ${state.performance.sampleWindow}
local samples: { number } = {}
local connection: RBXScriptConnection? = nil

export type MetricsSnapshot = {
	fps: number,
	frameTimeMs: number,
	avgFrameTimeMs: number,
	worstFrameMs: number,
	memoryMb: number?,
}

function PerformanceEngine.GetMetrics(): MetricsSnapshot
	local count = #samples
	if count == 0 then
		return { fps = 0, frameTimeMs = 0, avgFrameTimeMs = 0, worstFrameMs = 0, memoryMb = nil }
	end
	local sum = 0
	local worst = 0
	for _, ms in ipairs(samples) do
		sum += ms
		if ms > worst then worst = ms end
	end
	local avg = sum / count
	local last = samples[count]
	local ok, mem = pcall(function()
		return Stats:GetTotalMemoryUsageMb()
	end)
	return {
		fps = if avg > 0 then math.round(1000 / avg) else 0,
		frameTimeMs = last,
		avgFrameTimeMs = avg,
		worstFrameMs = worst,
		memoryMb = if ok then mem else nil,
	}
end

function PerformanceEngine.Start()
	if connection then return end
	connection = RunService.RenderStepped:Connect(function(dt)
		table.insert(samples, dt * 1000)
		if #samples > windowSize then
			table.remove(samples, 1)
		end
	end)
end

function PerformanceEngine.Stop()
	if connection then
		connection:Disconnect()
		connection = nil
	end
	table.clear(samples)
end

return PerformanceEngine
`,
  },
  {
    id: 'input-engine',
    filename: 'InputEngine.luau',
    category: 'Luau Module',
    environment: 'Roblox Studio / Compatible LocalScript',
    description: 'User-selectable key mappings exported directly from your current COOLEXC Controls tab.',
    generate: (state) => {
      const mappingLines = state.input.bindings
        .map((b) => `\t${b.action} = ${toRobloxKeyCode(b.key)}, -- default: ${b.defaultKey} (${b.compatibility})`)
        .join('\n');
      return `--!strict
-- COOLEXC :: InputEngine.luau
-- Profile: ${state.input.activeInputProfileName}
-- Note: Experiences using custom ContextActionService or overridden PlayerModule bindings
-- may supersede local movement remappings.

local UserInputService = game:GetService("UserInputService")

local InputEngine = {}

InputEngine.Bindings = {
${mappingLines}
}

function InputEngine.RestoreDefaults()
${state.input.bindings.map((b) => `\tInputEngine.Bindings.${b.action} = ${toRobloxKeyCode(b.defaultKey)}`).join('\n')}
end

function InputEngine.IsActionPressed(actionName: string): boolean
	local keyCode = InputEngine.Bindings[actionName]
	if not keyCode then return false end
	return UserInputService:IsKeyDown(keyCode)
end

return InputEngine
`;
    },
  },
  {
    id: 'safety-system',
    filename: 'SafetySystem.luau',
    category: 'Luau Module',
    environment: 'Roblox Studio / ReplicatedStorage',
    description: 'Captures baseline client state and provides guaranteed atomic rollback.',
    generate: () => `--!strict
-- COOLEXC :: SafetySystem.luau
-- Atomic restoration system ensuring every client customization is reversible.

local SafetySystem = {}

local camera = workspace.CurrentCamera
local baseline = {
	FieldOfView = camera.FieldOfView,
	CameraType = camera.CameraType,
	CFrame = camera.CFrame,
}

local snapshots: { { label: string, fov: number, cameraType: Enum.CameraType } } = {}

function SafetySystem.Capture(label: string)
	table.insert(snapshots, {
		label = label,
		fov = camera.FieldOfView,
		cameraType = camera.CameraType,
	})
end

function SafetySystem.RollbackLast(): boolean
	local last = table.remove(snapshots)
	if not last then return false end
	camera.FieldOfView = last.fov
	camera.CameraType = last.cameraType
	return true
end

function SafetySystem.RestoreBaseline()
	camera.FieldOfView = baseline.FieldOfView
	camera.CameraType = baseline.CameraType
	table.clear(snapshots)
end

return SafetySystem
`,
  },
  {
    id: 'rojo-project',
    filename: 'default.project.json',
    category: 'Architecture',
    environment: 'Rojo / Roblox Studio Sync',
    description: 'Rojo project definition mapping COOLEXC modules into ReplicatedStorage and StarterPlayerScripts.',
    generate: () => `{
  "name": "COOLEXC",
  "tree": {
    "$className": "DataModel",
    "ReplicatedStorage": {
      "COOLEXC": {
        "$path": "src/shared"
      }
    },
    "StarterPlayer": {
      "StarterPlayerScripts": {
        "COOLEXC_Client": {
          "$path": "src/client"
        }
      }
    }
  }
}
`,
  },
  {
    id: 'gh-windows',
    filename: 'build-windows.yml',
    category: 'CI Workflow',
    environment: 'GitHub Actions (Windows Portable .exe)',
    description: 'GitHub Actions workflow compiling COOLEXC-1.0.0.exe on windows-latest and publishing it to Releases and Artifacts.',
    generate: () => `name: Build COOLEXC Windows EXE

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-windows-exe:
    runs-on: windows-latest
    env:
      CSC_IDENTITY_AUTO_DISCOVERY: 'false'
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Install dependencies
        run: npm install --no-audit --no-fund

      - name: Run type check
        run: npm run lint

      - name: Run logic unit tests
        run: npm test

      - name: Build production web bundle
        run: npm run build

      - name: Install Electron packager
        run: npm install --no-audit --no-fund --no-save electron electron-builder

      - name: Build Windows portable executable (.exe)
        shell: pwsh
        run: |
          $electronVer = node -p "require('./node_modules/electron/package.json').version"
          npx electron-builder --win portable --x64 --publish never --config electron-builder.yml "-c.electronVersion=$electronVer"

      - name: Upload Windows .exe artifact
        uses: actions/upload-artifact@v4
        with:
          name: COOLEXC-Windows-EXE
          path: release/*.exe
          if-no-files-found: error

      - name: Publish downloadable GitHub Release
        if: github.event_name != 'pull_request'
        uses: softprops/action-gh-release@v2
        with:
          tag_name: latest-windows
          name: COOLEXC Windows (.exe)
          body: "Automated portable Windows executable build of COOLEXC."
          files: release/*.exe
          make_latest: 'true'
`,
  },
  {
    id: 'gh-android',
    filename: 'build-android.yml',
    category: 'CI Workflow',
    environment: 'GitHub Actions (Android Kotlin APK)',
    description: 'GitHub Actions workflow template for compiling the Kotlin Android companion APK.',
    generate: () => `# COOLEXC — Android Kotlin CI Workflow (.github/workflows/build-android.yml)
# NOTE: Configure android/ Gradle wrapper in your repository before triggering release builds.
name: Build COOLEXC Android

on:
  push:
    branches: [ main ]
  workflow_dispatch:

jobs:
  build-android:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup JDK 21
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21

      - name: Setup Android SDK
        uses: android-actions/setup-android@v3

      - name: Build debug APK
        working-directory: android
        run: ./gradlew assembleDebug

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: coolexc-android-debug-apk
          path: android/app/build/outputs/apk/debug/*.apk
`,
  },
];

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
