--!strict
-- COOLEXC :: CameraEngine.luau
-- Non-destructive personal camera customization for Roblox Studio and controlled experiences.

local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")

local PermissionManager = require(script.Parent.PermissionManager)

local CameraEngine = {}
local camera = workspace.CurrentCamera
local baselineFov = camera.FieldOfView
local baselineType = camera.CameraType

local config = {
	baseFov = 70,
	zoomLevel = 1.0,
	smoothing = 0.45,
	mouseSensitivity = 1.0,
	offset = Vector3.zero,
	zoomModifier = Enum.KeyCode.J,
	freecamKey = Enum.KeyCode.P,
	resetKey = Enum.KeyCode.R,
}

local freecamEnabled = false
local yaw, pitch = 0, 0
local freecamPos = Vector3.zero
local currentFov = config.baseFov
local zoomModHeld = false
local connections: { RBXScriptConnection } = {}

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
	freecamEnabled = if forceState ~= nil then forceState else not freecamEnabled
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
			yaw -= input.Delta.X * 0.003 * config.mouseSensitivity
			pitch = math.clamp(pitch - input.Delta.Y * 0.003 * config.mouseSensitivity, -1.45, 1.45)
		end
	end))

	table.insert(connections, RunService.RenderStepped:Connect(function(dt)
		local alpha = if config.smoothing <= 0 then 1 else 1 - math.pow(config.smoothing, dt * 60)
		local target = PermissionManager.ClampFov(config.baseFov / math.max(1, config.zoomLevel))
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
