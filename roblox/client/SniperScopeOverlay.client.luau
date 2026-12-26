--!strict
-- COOLEXC :: SniperScopeOverlay.client.luau
-- Visual-only scope overlay refactored from SniperScopeHUD.
-- Explicitly excludes aim assist, target locking, player scanning, transparency changes, and streaming requests.

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")

local localPlayer = Players.LocalPlayer
local playerGui = localPlayer:WaitForChild("PlayerGui")
local camera = workspace.CurrentCamera

local baseFov = 70
local zoomLevel = 1.0
local scopeActive = false

local screenGui = Instance.new("ScreenGui")
screenGui.Name = "COOLEXC_ScopeOverlay"
screenGui.IgnoreGuiInset = true
screenGui.ResetOnSpawn = false
screenGui.Enabled = false
screenGui.Parent = playerGui

local vignette = Instance.new("Frame")
vignette.Size = UDim2.fromScale(1, 1)
vignette.BackgroundColor3 = Color3.fromRGB(8, 7, 13)
vignette.BackgroundTransparency = 0.49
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
ringStroke.Thickness = 2
ringStroke.Color = Color3.fromRGB(167, 139, 250)
ringStroke.Parent = reticle

local magLabel = Instance.new("TextLabel")
magLabel.AnchorPoint = Vector2.new(0.5, 0)
magLabel.Position = UDim2.new(0.5, 0, 0.5, 176)
magLabel.Size = UDim2.fromOffset(140, 26)
magLabel.BackgroundTransparency = 1
magLabel.Font = Enum.Font.Code
magLabel.TextSize = 14
magLabel.TextColor3 = Color3.fromRGB(237, 233, 246)
magLabel.Text = "1.0x"
magLabel.Parent = screenGui

local resetBtn = Instance.new("TextButton")
resetBtn.AnchorPoint = Vector2.new(1, 1)
resetBtn.Position = UDim2.new(1, -24, 1, -24)
resetBtn.Size = UDim2.fromOffset(124, 34)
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
	local targetFov = math.clamp(baseFov / zoomLevel, 20, 120)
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
	if input.KeyCode == Enum.KeyCode.V then
		scopeActive = not scopeActive
		screenGui.Enabled = scopeActive
		applyZoom(if scopeActive then 2.5 else 1)
	elseif input.KeyCode == Enum.KeyCode.R then
		scopeActive = false
		screenGui.Enabled = false
		applyZoom(1)
	end
end)

UserInputService.InputChanged:Connect(function(input, processed)
	if processed or not scopeActive then return end
	if input.UserInputType == Enum.UserInputType.MouseWheel then
		applyZoom(zoomLevel + input.Position.Z * 0.35)
	end
end)

RunService.RenderStepped:Connect(function()
	if scopeActive then
		magLabel.Text = string.format("%.1fx  |  %.0f°", zoomLevel, camera.FieldOfView)
	end
end)
