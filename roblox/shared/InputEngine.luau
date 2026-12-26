--!strict
-- COOLEXC :: InputEngine.luau
-- Local key mappings with default restoration. Note: games overriding PlayerModule may supersede remaps.

local UserInputService = game:GetService("UserInputService")

local InputEngine = {}

InputEngine.Bindings = {
	forward = Enum.KeyCode.W,
	left = Enum.KeyCode.A,
	backward = Enum.KeyCode.S,
	right = Enum.KeyCode.D,
	zoomModifier = Enum.KeyCode.J,
	freecamToggle = Enum.KeyCode.P,
	cameraReset = Enum.KeyCode.R,
	scopeToggle = Enum.KeyCode.V,
	hudToggle = Enum.KeyCode.H,
	jump = Enum.KeyCode.Space,
	sprint = Enum.KeyCode.LeftShift,
}

function InputEngine.RestoreDefaults()
	InputEngine.Bindings.forward = Enum.KeyCode.W
	InputEngine.Bindings.left = Enum.KeyCode.A
	InputEngine.Bindings.backward = Enum.KeyCode.S
	InputEngine.Bindings.right = Enum.KeyCode.D
	InputEngine.Bindings.zoomModifier = Enum.KeyCode.J
	InputEngine.Bindings.freecamToggle = Enum.KeyCode.P
	InputEngine.Bindings.cameraReset = Enum.KeyCode.R
	InputEngine.Bindings.scopeToggle = Enum.KeyCode.V
	InputEngine.Bindings.hudToggle = Enum.KeyCode.H
	InputEngine.Bindings.jump = Enum.KeyCode.Space
	InputEngine.Bindings.sprint = Enum.KeyCode.LeftShift
end

function InputEngine.IsActionPressed(actionName: string): boolean
	local keyCode = InputEngine.Bindings[actionName]
	if not keyCode then
		return false
	end
	return UserInputService:IsKeyDown(keyCode)
end

return InputEngine
