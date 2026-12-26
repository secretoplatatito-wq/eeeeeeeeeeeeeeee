--!strict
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
	if not last then
		return false
	end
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
