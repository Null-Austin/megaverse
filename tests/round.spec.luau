local Harness = require("./harness")

local function server()
	local sim = Harness.new()
	sim.makeMap()
	sim.start("server/Teams")
	sim.start("server/game/round.server")
	return sim
end

local function inRound(names)
	local sim = server()
	local players = {}
	for _, name in names do
		table.insert(players, sim.addPlayer(name))
	end
	assert(sim.sched.advanceUntil(function()
		return sim.phase() == "round"
	end, 120), "never reached the round")
	-- past the spawn protection
	sim.sched.advance(5)
	local killer, survivors = nil, {}
	for _, p in players do
		if p:GetAttribute("Role") == "killer" then
			killer = p
		else
			table.insert(survivors, p)
		end
	end
	return sim, killer, survivors
end

local function attr(sim, name)
	return sim.match():GetAttribute(name)
end

local function timeOut(sim)
	sim.match():SetAttribute("EndsAt", sim.sched.now)
	sim.sched.advance(0.5)
end

local function headline(sim)
	for _, message in sim.sent do
		if message.args[1] == "results" then
			return message.args[2].headline
		end
	end
	return nil
end

local function escape(sim, player)
	local zone = sim.service("Workspace"):FindFirstChild("Test Page"):FindFirstChild("ExitZones"):GetChildren()[1]
	zone.Touched:Fire(player.Character:FindFirstChild("HumanoidRootPart"))
	sim.sched.advance(1)
end

local function die(sim, player)
	player.Character:FindFirstChild("Humanoid").Health = 0
	sim.sched.advance(1)
end

return {
	{
		"a two player round starts and gives both of them a body and a role",
		function()
			local sim = server()
			local a, b = sim.addPlayer("ana"), sim.addPlayer("bo")
			assert(sim.sched.advanceUntil(function()
				return sim.phase() == "round"
			end, 120), "never reached the round, phase=" .. tostring(sim.phase()))
			sim.check()
			local roles = { a:GetAttribute("Role"), b:GetAttribute("Role") }
			table.sort(roles)
			assert(roles[1] == "killer" and roles[2] == "survivor", `roles were {roles[1]}, {roles[2]}`)
		end,
	},
	{
		"running out the clock opens a last chance instead of handing survivors the win",
		function()
			local sim = inRound({ "ana", "bo", "cy" })
			timeOut(sim)
			assert(sim.phase() == "round", "round ended straight away")
			assert(attr(sim, "LastChance") == true and attr(sim, "ExitsOpen") == true)
			timeOut(sim)
			assert(sim.phase() == "results")
			local line = headline(sim)
			assert(line and string.find(line, "got everyone"), "hiding still won: " .. tostring(line))
			sim.check()
		end,
	},
	{
		"one person getting out during the last chance wins it",
		function()
			local sim, _, survivors = inRound({ "ana", "bo", "cy" })
			timeOut(sim)
			escape(sim, survivors[1])
			timeOut(sim)
			assert(headline(sim) == "Survivors win", tostring(headline(sim)))
			sim.check()
		end,
	},
	{
		"a kill gives the killer more time, but never more than a full round",
		function()
			local sim, _, survivors = inRound({ "ana", "bo", "cy", "di" })
			sim.match():SetAttribute("EndsAt", sim.sched.now + 60)
			local before = attr(sim, "EndsAt")
			die(sim, survivors[1])
			assert(math.abs(attr(sim, "EndsAt") - before - 20) < 1.5, attr(sim, "EndsAt") - before)
			sim.match():SetAttribute("EndsAt", sim.sched.now + attr(sim, "MaxRoundTime"))
			die(sim, survivors[2])
			assert(attr(sim, "EndsAt") <= sim.sched.now + attr(sim, "MaxRoundTime") + 0.1)
			sim.check()
		end,
	},
	{
		"a one on one has last man standing abilities from the start and keeps its clock",
		function()
			local sim = inRound({ "ana", "bo" })
			assert(attr(sim, "LMS") == true)
			assert(attr(sim, "EndsAt") - sim.sched.now > 100, "clock was cut to the LMS timer")
			sim.check()
		end,
	},
	{
		"the killer is pinged toward the last survivor",
		function()
			local sim, killer = inRound({ "ana", "bo" })
			sim.sched.advance(8)
			local pinged = false
			for _, message in sim.sent do
				if message.args[1] == "ping" and message.to == killer and message.args[3] == "prey" then
					pinged = true
				end
			end
			assert(pinged)
			sim.check()
		end,
	},
}
