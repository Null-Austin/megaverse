local __ROTOR_BUNDLE = { cache = {}, loading = {} }
do
	local function impl_0(...)
-- Compiled with rotor v2.3.0
local TS = require(game:GetService("ReplicatedStorage"):WaitForChild("rbxts_include"):WaitForChild("RuntimeLib"))
local React = TS.import(script, game:GetService("ReplicatedStorage"), "rbxts_include", "node_modules", "@rbxts", "react")
local createRoot = TS.import(script, game:GetService("ReplicatedStorage"), "rbxts_include", "node_modules", "@rbxts", "react-roblox").createRoot
local Players = TS.import(script, game:GetService("ReplicatedStorage"), "rbxts_include", "node_modules", "@rbxts", "services").Players
local EmoteWheel = TS.import(script, script.Parent, "components", "emote-wheel").default
local VersionGui = TS.import(script, script.Parent, "components", "gui-version").VersionGui
local function App()
	return React.createElement(React.Fragment, nil, React.createElement(EmoteWheel), React.createElement(VersionGui))
end
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
local root = createRoot(playerGui)
root:render(React.createElement(App))
	end
	function __ROTOR_BUNDLE.load_0()
		local cached = __ROTOR_BUNDLE.cache[0]
		if cached ~= nil then return cached.value end
		if __ROTOR_BUNDLE.loading[0] then error("Requested module was required recursively", 2) end
		__ROTOR_BUNDLE.loading[0] = true
		local value = impl_0()
		__ROTOR_BUNDLE.loading[0] = nil
		__ROTOR_BUNDLE.cache[0] = { value = value }
		return value
	end
end
return __ROTOR_BUNDLE.load_0()
