local Harness = require("./harness")

local function server()
	local sim = Harness.new()
	sim.makeMap()
	sim.start("server/Teams")
	sim.start("server/game/round.server")
	return sim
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
}
