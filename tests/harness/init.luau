-- A small fake Roblox, just enough to load the compiled server scripts and play rounds in them.
-- It is not the engine: no physics, no rendering. It exists to catch logic mistakes
-- (who wins, what gets saved, who is allowed to do what) without opening Studio.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local roblox = require("@lune/roblox")
local serde = require("@lune/serde")
local Scheduler = require("@self/scheduler")

local Harness = {}

-- lune's fs yields to lune's own scheduler, which would strand our fake threads.
-- so every compiled file is read up front, once
local SOURCES = {}
local function gather(folder)
	for _, name in fs.readDir(folder) do
		local path = folder .. "/" .. name
		if fs.isDir(path) then
			gather(path)
		elseif string.match(name, "%.luau$") then
			SOURCES[path] = fs.readFile(path)
		end
	end
end
gather("out/server")
gather("out/shared")

local SIGNALS = {
	Died = true, Touched = true, Triggered = true, Event = true, OnServerEvent = true, Heartbeat = true,
	PlayerAdded = true, PlayerRemoving = true, CharacterAdded = true, CharacterRemoving = true,
	CharacterAppearanceLoaded = true, ChildAdded = true, Destroying = true, Changed = true, Ended = true,
	Activated = true, PromptGamePassPurchaseFinished = true, AncestryChanged = true, MouseClick = true, DescendantAdded = true,
}

local ISA = {
	Part = { "BasePart", "PVInstance" },
	SpawnLocation = { "BasePart", "Part", "PVInstance" },
	MeshPart = { "BasePart", "PVInstance" },
	Model = { "PVInstance" },
	PointLight = { "Light" },
	Tool = { "Model" },
}

function Harness.new()
	local sched = Scheduler.new()
	local sim = { sched = sched, task = sched.task, sent = {}, kicked = {}, warnings = {} }

	----------------------------------------------------------------- signals
	local function newSignal()
		local signal = { listeners = {} }
		function signal:Connect(f)
			local entry = { f = f }
			table.insert(self.listeners, entry)
			local connection = { Connected = true }
			function connection:Disconnect()
				self.Connected = false
				local i = table.find(signal.listeners, entry)
				if i then
					table.remove(signal.listeners, i)
				end
			end
			return connection
		end
		function signal:Once(f)
			local connection
			connection = self:Connect(function(...)
				connection:Disconnect()
				f(...)
			end)
			return connection
		end
		function signal:Wait()
			local thread = coroutine.running()
			self:Once(function(...)
				sched.task.spawn(thread, ...)
			end)
			return coroutine.yield()
		end
		function signal:Fire(...)
			for _, entry in table.clone(self.listeners) do
				sched.task.spawn(entry.f, ...)
			end
		end
		return signal
	end
	sim.newSignal = newSignal

	----------------------------------------------------------------- instances
	local methods = {}
	local Meta = {}

	local function new(className, name, parent)
		local state = { class = className, name = name or className, children = {}, attributes = {}, attrSignals = {}, props = {}, signals = {} }
		local inst = setmetatable({ __state = state }, Meta)
		local p = state.props
		if className == "Part" or className == "SpawnLocation" or className == "MeshPart" then
			p.CFrame = roblox.CFrame.new()
			p.Size = roblox.Vector3.new(2, 1, 4)
			p.Transparency = 0
			p.CanCollide = true
			p.Anchored = false
			p.AssemblyLinearVelocity = roblox.Vector3.new()
			p.AssemblyAngularVelocity = roblox.Vector3.new()
			p.AssemblyMass = 10
			p.Color = roblox.Color3.new(1, 1, 1)
			p.Material = "SmoothPlastic"
		elseif className == "Humanoid" then
			p.Health = 100
			p.MaxHealth = 100
			p.WalkSpeed = 16
			p.MoveDirection = roblox.Vector3.new()
			p.FloorMaterial = "Plastic"
			p.HipHeight = 2
		elseif className == "SelectionBox" then
			p.Visible = true
		elseif className == "PointLight" or className == "Highlight" then
			p.Enabled = true
		elseif className == "ProximityPrompt" then
			p.Enabled = true
		elseif className == "BillboardGui" then
			p.Enabled = true
		end
		if parent then
			inst.Parent = parent
		end
		return inst
	end
	sim.new = new

	local function isInstance(value)
		return type(value) == "table" and getmetatable(value) == Meta
	end

	Meta.__index = function(inst, key)
		local state = inst.__state
		if methods[key] then
			return methods[key]
		end
		if key == "Name" then
			return state.name
		elseif key == "ClassName" then
			return state.class
		elseif key == "Parent" then
			return state.parent
		elseif key == "Position" and state.props.CFrame then
			return state.props.CFrame.Position
		end
		if SIGNALS[key] then
			if not state.signals[key] then
				state.signals[key] = newSignal()
			end
			return state.signals[key]
		end
		if state.props[key] ~= nil then
			return state.props[key]
		end
		return methods.FindFirstChild(inst, key)
	end

	Meta.__newindex = function(inst, key, value)
		local state = inst.__state
		if key == "Name" then
			state.name = value
		elseif key == "Parent" then
			local old = state.parent
			if old == value then
				return
			end
			if old then
				local i = table.find(old.__state.children, inst)
				if i then
					table.remove(old.__state.children, i)
				end
			end
			state.parent = value
			if value then
				table.insert(value.__state.children, inst)
				if value.__state.signals.ChildAdded then
					value.__state.signals.ChildAdded:Fire(inst)
				end
				local at = value
				while at do
					if at.__state.signals.DescendantAdded then
						at.__state.signals.DescendantAdded:Fire(inst)
					end
					at = at.__state.parent
				end
			end
		elseif key == "Position" and state.props.CFrame then
			state.props.CFrame = state.props.CFrame.Rotation + value
		elseif key == "Health" and state.class == "Humanoid" then
			local before = state.props.Health
			state.props.Health = math.clamp(value, 0, state.props.MaxHealth)
			if before > 0 and state.props.Health <= 0 then
				inst.Died:Fire()
			end
		elseif type(value) == "function" and (key == "OnServerInvoke" or key == "ProcessReceipt") then
			state.props[key] = value
		else
			state.props[key] = value
		end
	end

	function methods.IsA(self, class)
		local mine = self.__state.class
		return mine == class or class == "Instance" or (ISA[mine] and table.find(ISA[mine], class) ~= nil) or false
	end
	function methods.GetChildren(self)
		return table.clone(self.__state.children)
	end
	function methods.GetDescendants(self)
		local out = {}
		local function walk(at)
			for _, child in at.__state.children do
				table.insert(out, child)
				walk(child)
			end
		end
		walk(self)
		return out
	end
	function methods.FindFirstChild(self, name, recursive)
		for _, child in self.__state.children do
			if child.__state.name == name then
				return child
			end
		end
		if recursive then
			for _, child in methods.GetDescendants(self) do
				if child.__state.name == name then
					return child
				end
			end
		end
		return nil
	end
	function methods.WaitForChild(self, name, timeout)
		local waited = 0
		while true do
			local found = methods.FindFirstChild(self, name)
			if found then
				return found
			end
			if waited > (timeout or 30) then
				return nil
			end
			waited += sched.task.wait(0.05)
		end
	end
	function methods.FindFirstChildOfClass(self, class)
		for _, child in self.__state.children do
			if child.__state.class == class then
				return child
			end
		end
		return nil
	end
	function methods.FindFirstChildWhichIsA(self, class)
		for _, child in self.__state.children do
			if methods.IsA(child, class) then
				return child
			end
		end
		return nil
	end
	function methods.FindFirstAncestorOfClass(self, class)
		local at = self.__state.parent
		while at do
			if at.__state.class == class then
				return at
			end
			at = at.__state.parent
		end
		return nil
	end
	function methods.IsDescendantOf(self, other)
		local at = self.__state.parent
		while at do
			if at == other then
				return true
			end
			at = at.__state.parent
		end
		return false
	end
	function methods.Destroy(self)
		if self.__state.destroyed then
			return
		end
		self.__state.destroyed = true
		if self.__state.signals.Destroying then
			self.__state.signals.Destroying:Fire()
		end
		for _, child in table.clone(self.__state.children) do
			methods.Destroy(child)
		end
		self.Parent = nil
	end
	function methods.ClearAllChildren(self)
		for _, child in table.clone(self.__state.children) do
			methods.Destroy(child)
		end
	end
	function methods.Clone(self)
		local copy = new(self.__state.class, self.__state.name)
		copy.__state.props = table.clone(self.__state.props)
		copy.__state.attributes = table.clone(self.__state.attributes)
		for _, child in self.__state.children do
			methods.Clone(child).Parent = copy
		end
		return copy
	end
	function methods.SetAttribute(self, name, value)
		if self.__state.attributes[name] == value then
			return
		end
		self.__state.attributes[name] = value
		if self.__state.attrSignals[name] then
			self.__state.attrSignals[name]:Fire()
		end
	end
	function methods.GetAttribute(self, name)
		return self.__state.attributes[name]
	end
	function methods.GetAttributeChangedSignal(self, name)
		if not self.__state.attrSignals[name] then
			self.__state.attrSignals[name] = newSignal()
		end
		return self.__state.attrSignals[name]
	end
	function methods.GetPivot(self)
		local root = methods.FindFirstChild(self, "HumanoidRootPart")
		return (root or self).__state.props.CFrame or roblox.CFrame.new()
	end
	function methods.PivotTo(self, cf)
		local from = methods.GetPivot(self)
		for _, part in methods.GetDescendants(self) do
			if part.__state.props.CFrame then
				part.__state.props.CFrame = cf * from:ToObjectSpace(part.__state.props.CFrame)
			end
		end
	end
	function methods.TakeDamage(self, amount)
		self.Health = self.__state.props.Health - amount
	end
	function methods.Fire(self, ...)
		self.Event:Fire(...)
	end
	function methods.FireClient(self, player, ...)
		table.insert(sim.sent, { remote = self.Name, to = player, args = { ... } })
	end
	function methods.FireAllClients(self, ...)
		table.insert(sim.sent, { remote = self.Name, to = "all", args = { ... } })
	end
	function methods.Play() end
	function methods.Emit() end
	function methods.ApplyImpulse() end
	function methods.ApplyAngularImpulse() end
	function methods.SetNetworkOwner() end
	function methods.GetMass()
		return 10
	end
	function methods.Stop() end
	function methods.LoadAnimation()
		return { Play = function() end, Stop = function() end }
	end

	----------------------------------------------------------------- datatypes the engine has and lune lacks
	local function anything(label)
		local cache = {}
		return setmetatable({}, {
			__index = function(_, key)
				if not cache[key] then
					cache[key] = anything(label .. "." .. tostring(key))
				end
				return cache[key]
			end,
			__call = function()
				return anything(label .. "()")
			end,
			__tostring = function()
				return label
			end,
		})
	end

	----------------------------------------------------------------- services
	local game = new("DataModel", "game")
	local services = {}
	local function service(name)
		if not services[name] then
			services[name] = new(name, name, game)
		end
		return services[name]
	end
	rawset(game, "GetService", function(_, name)
		return service(name)
	end)
	rawset(game, "BindToClose", function(_, f)
		sim.onClose = f
	end)
	game.JobId = "job-a"
	game.GameId = 1
	game.CreatorId = 0
	game.PlaceId = 1
	sim.game = game
	sim.service = service

	local workspace = service("Workspace")
	rawset(workspace, "GetServerTimeNow", function()
		return sched.now
	end)
	rawset(workspace, "Raycast", function()
		return sim.raycast and sim.raycast() or nil
	end)
	workspace.Gravity = 196.2

	service("HttpService").Name = "HttpService"
	local http = service("HttpService")
	rawset(http, "JSONEncode", function(_, value)
		return serde.encode("json", value)
	end)
	rawset(http, "JSONDecode", function(_, text)
		return serde.decode("json", text)
	end)
	local guid = 0
	rawset(http, "GenerateGUID", function()
		guid += 1
		return string.format("%08x-0000", guid)
	end)

	sim.stores = {}
	local function store(name)
		local data = sim.stores[name] or {}
		sim.stores[name] = data
		local object = {}
		function object:GetAsync(key)
			return data[key]
		end
		function object:SetAsync(key, value)
			data[key] = value
		end
		function object:UpdateAsync(key, f)
			local result = f(data[key])
			if result ~= nil then
				data[key] = result
			end
			return result
		end
		function object:RemoveAsync(key)
			data[key] = nil
		end
		function object:GetSortedAsync(ascending, pageSize)
			local rows = {}
			for key, value in data do
				table.insert(rows, { key = key, value = value })
			end
			table.sort(rows, function(a, b)
				if ascending then
					return a.value < b.value
				end
				return a.value > b.value
			end)
			while #rows > pageSize do
				table.remove(rows)
			end
			return { GetCurrentPage = function() return rows end }
		end
		return object
	end
	local datastores = service("DataStoreService")
	rawset(datastores, "GetDataStore", function(_, name)
		return store(name)
	end)
	rawset(datastores, "GetOrderedDataStore", function(_, name)
		return store("ordered:" .. name)
	end)

	local run = service("RunService")
	rawset(run, "IsServer", function()
		return true
	end)
	rawset(run, "IsClient", function()
		return false
	end)
	rawset(run, "IsStudio", function()
		return false
	end)
	table.insert(sched.heartbeats, run.Heartbeat)

	local market = service("MarketplaceService")
	rawset(market, "UserOwnsGamePassAsync", function()
		return false
	end)
	rawset(market, "PromptProductPurchase", function() end)

	local messaging = service("MessagingService")
	rawset(messaging, "SubscribeAsync", function() end)
	rawset(messaging, "PublishAsync", function() end)

	local tween = service("TweenService")
	rawset(tween, "Create", function(_, target, info, goals)
		return {
			TweenInfo = info,
			Play = function()
				for key, value in goals do
					target[key] = value
				end
			end,
			Cancel = function() end,
		}
	end)

	local debris = service("Debris")
	rawset(debris, "AddItem", function(_, item, after)
		sched.task.delay(after, function()
			item:Destroy()
		end)
	end)

	local textService = service("TextService")
	rawset(textService, "FilterStringAsync", function(_, text)
		local clean = string.gsub(text, "badword", "#######")
		local result = {
			GetNonChatStringForBroadcastAsync = function()
				return clean
			end,
			GetNonChatStringForUserAsync = function()
				return clean
			end,
		}
		return result
	end)

	-- every compiled file begins by waiting for these
	new("ModuleScript", "RuntimeLib", new("Folder", "rbxts_include", service("ReplicatedStorage")))

	----------------------------------------------------------------- players
	local players = service("Players")
	players.RespawnTime = 3
	local byId = {}
	rawset(players, "GetPlayers", function()
		local out = {}
		for _, child in players:GetChildren() do
			if child.ClassName == "Player" then
				table.insert(out, child)
			end
		end
		return out
	end)
	rawset(players, "GetPlayerByUserId", function(_, id)
		local p = byId[id]
		return p and p.Parent and p or nil
	end)
	rawset(players, "GetPlayerFromCharacter", function(_, model)
		for _, p in players:GetPlayers() do
			if p.Character == model then
				return p
			end
		end
		return nil
	end)
	rawset(players, "GetNameFromUserIdAsync", function(_, id)
		return byId[id] and byId[id].Name or ("user " .. id)
	end)

	local function makeCharacter(player)
		local character = new("Model", player.Name)
		local root = new("Part", "HumanoidRootPart", character)
		root.Size = roblox.Vector3.new(2, 2, 1)
		local head = new("Part", "Head", character)
		head.Size = roblox.Vector3.new(1, 1, 1)
		new("Part", "Torso", character)
		new("Humanoid", "Humanoid", character)
		new("Script", "Health", character)
		character.PrimaryPart = root
		return character
	end

	local nextId = 100
	function sim.addPlayer(name, userId)
		nextId += 1
		local id = userId or nextId
		local player = new("Player", name)
		player.UserId = id
		player.DisplayName = name
		player.AccountAge = 100
		rawset(player, "LoadCharacterAsync", function(self)
			local old = self.Character
			if old then
				self.CharacterRemoving:Fire(old)
				old:Destroy()
			end
			local character = makeCharacter(self)
			character.Parent = workspace
			self.Character = character
			self.CharacterAdded:Fire(character)
		end)
		rawset(player, "LoadCharacter", player.LoadCharacterAsync)
		rawset(player, "HasAppearanceLoaded", function()
			return true
		end)
		rawset(player, "Kick", function(self, reason)
			sim.kicked[self.Name] = reason
			sim.removePlayer(self)
		end)
		byId[id] = player
		player.Parent = players
		player:LoadCharacterAsync()
		players.PlayerAdded:Fire(player)
		return player
	end
	function sim.removePlayer(player)
		if not player.Parent then
			return
		end
		players.PlayerRemoving:Fire(player)
		if player.Character then
			player.Character:Destroy()
		end
		player.Parent = nil
	end

	----------------------------------------------------------------- module loading
	-- the same mapping default.project.json uses
	local roots = { [service("ServerScriptService")] = "server", [service("ReplicatedStorage")] = "shared" }
	local cache = {}

	local load

	local servicesTable = setmetatable({}, {
		__index = function(_, key)
			return service(key)
		end,
	})

	local TS = {}
	function TS.import(_, root, ...)
		local parts = { ... }
		if parts[1] == "rbxts_include" then
			if table.find(parts, "services") then
				return servicesTable
			end
			-- UI packages: server code only ever drags these in by accident of a shared file
			return anything(parts[#parts])
		end
		local base = roots[root]
		if not base then
			-- roblox-ts emits relative imports as script.Parent chains
			base = root.__path
		end
		assert(base, "import from somewhere unexpected: " .. tostring(root and root.__path))
		return load(base .. "/" .. table.concat(parts, "/"))
	end
	-- an instance per compiled module, laid out the way rojo would, so `script` behaves
	local modules = {}
	local function moduleAt(path)
		if modules[path] then
			return modules[path]
		end
		local top, name = string.match(path, "^(.*)/([^/]*)$")
		local inst
		if not top then
			inst = service(path == "server" and "ServerScriptService" or "ReplicatedStorage")
		else
			local parent = moduleAt(top)
			local file = SOURCES[`out/{path}.luau`] or SOURCES[`out/{path}/init.luau`]
			inst = new(file and "ModuleScript" or "Folder", name, parent)
		end
		rawset(inst, "__path", path)
		modules[path] = inst
		return inst
	end
	local ordered = {}
	for file in SOURCES do
		table.insert(ordered, (file:gsub("^out/", ""):gsub("%.luau$", ""):gsub("/init$", "")))
	end
	table.sort(ordered)
	for _, path in ordered do
		moduleAt(path)
	end

	local Enum = anything("Enum")

	local fakeGlobals = {
		game = game,
		workspace = workspace,
		task = sched.task,
		Enum = Enum,
		BrickColor = roblox.BrickColor,
		NumberSequence = { new = function() return {} end },
		NumberRange = { new = function() return {} end },
		ColorSequence = { new = function() return {} end },
		NumberSequenceKeypoint = { new = function() return {} end },
		ColorSequenceKeypoint = { new = function() return {} end },
		PhysicalProperties = { new = function() return {} end },
		Vector3 = roblox.Vector3,
		Vector2 = roblox.Vector2,
		CFrame = roblox.CFrame,
		Color3 = roblox.Color3,
		UDim = roblox.UDim,
		UDim2 = roblox.UDim2,
		TweenInfo = {
			new = function(time)
				return { Time = time }
			end,
		},
		RaycastParams = {
			new = function()
				return {}
			end,
		},
		Random = {
			new = function(seed)
				local rng = {}
				function rng:NextInteger(a, b)
					return math.random(a, b)
				end
				function rng:NextNumber(a, b)
					return (a or 0) + math.random() * ((b or 1) - (a or 0))
				end
				return rng
			end,
		},
		Instance = {
			new = function(class)
				return new(class)
			end,
		},
		typeof = function(value)
			if isInstance(value) then
				return "Instance"
			end
			return typeof(value)
		end,
		os = {
			clock = function()
				return sched.now
			end,
			time = function()
				return 1800000000 + math.floor(sched.now)
			end,
			date = os.date,
		},
		warn = function(...)
			local parts = {}
			for _, v in { ... } do
				table.insert(parts, tostring(v))
			end
			table.insert(sim.warnings, table.concat(parts, " "))
		end,
		print = function() end,
		tostring = tostring,
		require = function(target)
			local path = rawget(target or {}, "__path")
			if path then
				return load(path)
			end
			return TS
		end,
	}
	-- every chunk gets its own `script` so relative imports resolve.
	-- lune copies the environment rather than following metatables, so it has to be flat
	function load(path)
		if cache[path] then
			return table.unpack(cache[path])
		end
		local file
		for _, candidate in { `out/{path}.luau`, `out/{path}/init.luau` } do
			if SOURCES[candidate] then
				file = candidate
				break
			end
		end
		assert(file, "no compiled module for " .. path)
		local own = table.clone(fakeGlobals)
		own.script = moduleAt(path)
		local chunk = luau.load(SOURCES[file], { debugName = file, environment = own })
		local results = table.pack(chunk())
		cache[path] = { table.unpack(results, 1, math.max(results.n, 1)) }
		return table.unpack(cache[path])
	end
	sim.load = load

	-- boot a server script the way the engine would: in its own thread, so a yield doesn't take the test with it
	function sim.start(path)
		sched.task.spawn(load, path)
		sim.check()
	end

	sim.enum = Enum
	sim.roblox = roblox

	----------------------------------------------------------------- helpers for tests
	function sim.child(parent, class, name)
		local found = parent:FindFirstChild(name)
		if found then
			return found
		end
		return new(class, name, parent)
	end

	-- a client firing a RemoteEvent
	function sim.fire(remote, player, ...)
		remote.OnServerEvent:Fire(player, ...)
	end
	-- a client invoking a RemoteFunction
	function sim.invoke(remote, player, ...)
		local handler = remote.__state.props.OnServerInvoke
		assert(handler, remote.Name .. " has no handler")
		local args = table.pack(...)
		local result
		sched.task.spawn(function()
			result = handler(player, table.unpack(args, 1, args.n))
		end)
		return result
	end

	function sim.check()
		assert(#sched.errors == 0, "script errors:\n" .. table.concat(sched.errors, "\n"))
	end

	-- a tiny map in ServerStorage so rounds can actually start
	function sim.makeMap()
		local maps = sim.child(service("ServerStorage"), "Folder", "Maps")
		local map = new("Model", "Test Page", maps)
		local function folder(name, count, partName, y)
			local f = new("Folder", name, map)
			for i = 1, count do
				local part = new("Part", partName or (name .. i), f)
				part.Position = roblox.Vector3.new(i * 12, y or 5, 0)
				part.Anchored = true
			end
			return f
		end
		local spawns = folder("Spawns", 6, "Survivor")
		local killer = new("Part", "Killer", spawns)
		killer.Position = roblox.Vector3.new(0, 5, 60)
		folder("Tokens", 8)
		folder("ExitDoors", 1)
		folder("ExitZones", 1)
		folder("ItemSpots", 10)
		return map
	end

	function sim.match()
		return service("ReplicatedStorage"):FindFirstChild("Match")
	end
	function sim.phase()
		local m = sim.match()
		return m and m:GetAttribute("Phase")
	end

	function sim.banners()
		local out = {}
		for _, message in sim.sent do
			if message.remote == "Effect" and message.args[1] == "banner" then
				table.insert(out, message.args[2])
			end
		end
		return out
	end

	return sim
end

return Harness
