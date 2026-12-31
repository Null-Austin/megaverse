-- NukeServer : put this Script in ServerScriptService
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterPack = game:GetService("StarterPack")

local TOOL_NAME = "Nuke - *gulp*" -- rename to match your tool
local COOLDOWN = 35 -- the full event lasts 28s
local TARGET_DISTANCE = 200
local DEAL_DAMAGE = true

local CONFIG = {
	impactDelay = 6,
	blastRadius = 140,
	shockSpeed = 260, -- studs per second
}

local remote = ReplicatedStorage:FindFirstChild("NukeFX") or Instance.new("RemoteEvent")
remote.Name = "NukeFX"
remote.Parent = ReplicatedStorage

local busy = false
local lastUsed = {}

local function findGround(character)
	local root = character:FindFirstChild("HumanoidRootPart")
	if not root then
		return nil
	end
	local look = root.CFrame.LookVector * Vector3.new(1, 0, 1)
	look = if look.Magnitude > 0.1 then look.Unit else Vector3.new(0, 0, -1)
	local ahead = root.Position + look * TARGET_DISTANCE

	local ignore = {}
	for _, p in Players:GetPlayers() do
		if p.Character then
			table.insert(ignore, p.Character)
		end
	end
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = ignore

	local hit = workspace:Raycast(ahead + Vector3.new(0, 200, 0), Vector3.new(0, -600, 0), params)
	return if hit then hit.Position else ahead - Vector3.new(0, 3, 0)
end

-- Damage lands when the shockwave actually reaches each player
local function runShockwave(origin, attacker)
	if not DEAL_DAMAGE then
		return
	end
	local start = os.clock()
	local hitAlready = {}
	local connection
	connection = RunService.Heartbeat:Connect(function()
		local radius = (os.clock() - start) * CONFIG.shockSpeed
		for _, player in Players:GetPlayers() do
			local char = player.Character
			local root = char and char:FindFirstChild("HumanoidRootPart")
			local hum = char and char:FindFirstChildOfClass("Humanoid")
			if root and hum and not hitAlready[player] then
				local dist = (root.Position - origin).Magnitude
				if dist <= radius and dist <= CONFIG.blastRadius then
					hitAlready[player] = true
					local falloff = 1 - math.clamp(dist / CONFIG.blastRadius, 0, 0.85)
					local scale = if player == attacker then 0.35 else 1
					hum:TakeDamage(hum.MaxHealth * falloff * scale)
				end
			end
		end
		if radius > CONFIG.blastRadius then
			connection:Disconnect()
		end
	end)
end

local function launch(player, character)
	local now = os.clock()
	if busy or now - (lastUsed[player.UserId] or -math.huge) < COOLDOWN then
		return
	end
	local target = findGround(character)
	if not target then
		return
	end

	busy = true
	lastUsed[player.UserId] = now
	remote:FireAllClients(target, workspace:GetServerTimeNow(), CONFIG)

	task.delay(CONFIG.impactDelay, runShockwave, target, player)
	task.delay(CONFIG.impactDelay + 23, function()
		busy = false
	end)
end

local hooked = setmetatable({}, { __mode = "k" })

local function hookTool(tool)
	if not (tool:IsA("Tool") and tool.Name == TOOL_NAME) or hooked[tool] then
		return
	end
	hooked[tool] = true
	tool.Activated:Connect(function()
		local character = tool.Parent
		local player = character and Players:GetPlayerFromCharacter(character)
		if player then
			launch(player, character)
		end
	end)
end

-- Makes a big red button tool if you don't already have one. Hand it out with the admin "give" command.
local ServerStorage = game:GetService("ServerStorage")
local toolsFolder = ServerStorage:FindFirstChild("tools") or ServerStorage:FindFirstChild("Tools")
if not toolsFolder then
	toolsFolder = Instance.new("Folder")
	toolsFolder.Name = "Tools"
	toolsFolder.Parent = ServerStorage
end

if not StarterPack:FindFirstChild(TOOL_NAME) and not toolsFolder:FindFirstChild(TOOL_NAME) then
	local tool = Instance.new("Tool")
	tool.Name = TOOL_NAME
	tool.CanBeDropped = false

	-- a hand detonator: yellow box, hazard stripes, one very tempting button
	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Size = Vector3.new(0.5, 1, 0.5)
	handle.Color = Color3.fromRGB(40, 36, 44)
	handle.Parent = tool

	local function piece(size, offset, color, material, shape)
		local p = Instance.new("Part")
		p.Size = size
		p.Color = color
		p.Material = material or Enum.Material.SmoothPlastic
		if shape then
			p.Shape = shape
		end
		p.CanCollide = false
		p.Massless = true
		p.CFrame = handle.CFrame * offset
		local weld = Instance.new("WeldConstraint")
		weld.Part0 = handle
		weld.Part1 = p
		weld.Parent = p
		p.Parent = tool
	end
	local upright = CFrame.Angles(0, 0, math.rad(90))
	piece(Vector3.new(1.3, 0.7, 0.9), CFrame.new(0, 0.85, 0), Color3.fromRGB(240, 190, 40), Enum.Material.Metal)
	for i = -1, 1 do
		piece(Vector3.new(0.16, 0.72, 0.92), CFrame.new(i * 0.42, 0.85, 0) * CFrame.Angles(0, 0, math.rad(20)), Color3.fromRGB(28, 24, 32))
	end
	piece(Vector3.new(0.18, 0.66, 0.66), CFrame.new(0, 1.28, 0) * upright, Color3.fromRGB(150, 156, 170), Enum.Material.Metal, Enum.PartType.Cylinder)
	piece(Vector3.new(0.3, 0.48, 0.48), CFrame.new(0, 1.45, 0) * upright, Color3.fromRGB(220, 30, 30), Enum.Material.Neon, Enum.PartType.Cylinder)
	piece(Vector3.new(0.08, 0.9, 0.08), CFrame.new(0.55, 1.6, 0.3), Color3.fromRGB(150, 156, 170), Enum.Material.Metal)

	tool.Parent = toolsFolder
end

local function onPlayer(player)
	local function onCharacter(character)
		character.ChildAdded:Connect(hookTool)
		for _, child in character:GetChildren() do
			hookTool(child)
		end
	end
	player.CharacterAdded:Connect(onCharacter)
	if player.Character then
		onCharacter(player.Character)
	end
end

Players.PlayerAdded:Connect(onPlayer)
for _, player in Players:GetPlayers() do
	onPlayer(player)
end
