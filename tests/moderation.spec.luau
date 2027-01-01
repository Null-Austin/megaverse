local Harness = require("./harness")

local DEVELOPER = 1583562257

local function server()
	local sim = Harness.new()
	sim.start("server/moderation/service")
	sim.load("server/moderation/service").startModerationService()
	sim.load("shared/game/net").getEffectRemote()
	local roles = sim.load("server/admin/roles")
	local remotes = sim.service("ReplicatedStorage"):FindFirstChild("ModerationRemotes")
	local function join(name, rank, id)
		local player = sim.addPlayer(name, id)
		if rank then
			roles.setTempRole(player, rank, nil, function() end, function() end)
		end
		return player
	end
	local function act(actor, target, kind, extra)
		local request = { targetId = target.UserId, targetName = target.Name, kind = kind, reason = "test" }
		for k, v in extra or {} do
			request[k] = v
		end
		return sim.invoke(remotes:FindFirstChild("StaffQuery"), actor, "act", request)
	end
	return sim, join, act, remotes
end

return {
	{
		"a moderator can't kick an admin or a developer",
		function()
			local sim, join, act = server()
			local mod = join("mod", "moderator")
			local admin = join("boss", "admin")
			local dev = join("dev", nil, DEVELOPER)
			assert(act(mod, admin, "kick").ok == false, "moderator kicked an admin")
			assert(act(mod, dev, "kick").ok == false, "moderator kicked a developer")
			assert(not sim.kicked.boss and not sim.kicked.dev)
			sim.check()
		end,
	},
	{
		"a moderator can still kick a normal player",
		function()
			local sim, join, act = server()
			local mod, kid = join("mod", "moderator"), join("kid")
			assert(act(mod, kid, "kick").ok == true)
			assert(sim.kicked.kid)
			sim.check()
		end,
	},
	{
		"a temp ban with no length is refused instead of becoming permanent",
		function()
			local sim, join, act = server()
			local admin, kid = join("boss", "admin"), join("kid")
			assert(act(admin, kid, "tempban").ok == false)
			assert(act(admin, kid, "tempban", { durationSeconds = 60 }).ok == true)
			sim.check()
		end,
	},
	{
		"made up action types are refused",
		function()
			local sim, join, act = server()
			local admin, kid = join("boss", "admin"), join("kid")
			assert(act(admin, kid, "data_edit").ok == false)
			sim.check()
		end,
	},
	{
		"what staff and players type is filtered before anyone else reads it",
		function()
			local sim, join, _, remotes = server()
			local mod, kid = join("mod", "moderator"), join("kid")
			sim.invoke(remotes:FindFirstChild("SubmitModcall"), kid, "a badword here")
			local seen
			for _, text in sim.banners() do
				if string.find(text, "ModCall") then
					seen = text
				end
			end
			assert(seen, "staff never got the call")
			assert(not string.find(seen, "badword"), seen)
			sim.check()
		end,
	},
}
