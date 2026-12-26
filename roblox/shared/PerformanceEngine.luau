--!strict
-- COOLEXC :: PerformanceEngine.luau
-- Honest note: Luau cannot synthesize additional rendered GPU frames to raise true engine FPS.
-- This module monitors real RunService.RenderStepped deltas and Stats memory usage.

local RunService = game:GetService("RunService")
local Stats = game:GetService("Stats")

local PerformanceEngine = {}

local windowSize = 90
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
		if ms > worst then
			worst = ms
		end
	end
	local avg = sum / count
	local ok, mem = pcall(function()
		return Stats:GetTotalMemoryUsageMb()
	end)
	return {
		fps = if avg > 0 then math.round(1000 / avg) else 0,
		frameTimeMs = samples[count],
		avgFrameTimeMs = avg,
		worstFrameMs = worst,
		memoryMb = if ok then mem else nil,
	}
end

function PerformanceEngine.Start()
	if connection then
		return
	end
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
