local Harness = require("./harness")

return {
	{
		"invisibility hides outlines added while it's running, and brings everything back",
		function()
			local sim = Harness.new()
			local status = sim.load("server/game/status")
			local player = sim.addPlayer("hay")
			local body = player.Character
			local head = body:FindFirstChild("Head")
			status.setInvisible(body, 2)
			assert(head.Transparency == 1)
			local outline = sim.new("SelectionBox", "Outline", head)
			assert(outline.Visible == false, "Grid outline still shows on an invisible Haylo")
			sim.sched.advance(2.5)
			assert(head.Transparency == 0 and outline.Visible == true)
			sim.check()
		end,
	},
}
