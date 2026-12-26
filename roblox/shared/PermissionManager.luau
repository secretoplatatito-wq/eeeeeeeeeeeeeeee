--!strict
-- COOLEXC :: PermissionManager.luau
-- Explicit capability-based permission layer for controlled LocalScript environments.

local PermissionManager = {}

export type AllowedCapability =
	"CAMERA.READ" | "CAMERA.FOV" | "CAMERA.OFFSET" | "CAMERA.SENSITIVITY" | "CAMERA.SMOOTHING" | "CAMERA.PRESETS"
	| "INPUT.BINDINGS" | "INPUT.SENSITIVITY" | "INPUT.DISPLAY" | "INPUT.SHORTCUTS"
	| "GUI.OVERLAY" | "GUI.HUD" | "GUI.CROSSHAIR" | "GUI.SCALE"
	| "PERFORMANCE.MONITOR" | "PERFORMANCE.FRAMETIME" | "PERFORMANCE.SMOOTHING" | "PERFORMANCE.DIAGNOSTICS"

local ALLOWED: { [string]: boolean } = {
	["CAMERA.READ"] = true,
	["CAMERA.FOV"] = true,
	["CAMERA.OFFSET"] = true,
	["CAMERA.SENSITIVITY"] = true,
	["CAMERA.SMOOTHING"] = true,
	["CAMERA.PRESETS"] = true,
	["INPUT.BINDINGS"] = true,
	["INPUT.SENSITIVITY"] = true,
	["INPUT.DISPLAY"] = true,
	["INPUT.SHORTCUTS"] = true,
	["GUI.OVERLAY"] = true,
	["GUI.HUD"] = true,
	["GUI.CROSSHAIR"] = true,
	["GUI.SCALE"] = true,
	["PERFORMANCE.MONITOR"] = true,
	["PERFORMANCE.FRAMETIME"] = true,
	["PERFORMANCE.SMOOTHING"] = true,
	["PERFORMANCE.DIAGNOSTICS"] = true,
}

PermissionManager.Limits = {
	FovMin = 20,
	FovMax = 120,
	MaxOffsetMagnitude = 15,
	StrictMode = true,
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
