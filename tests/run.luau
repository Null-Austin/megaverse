-- runs every tests/*.spec.luau. `npm test` builds first, then calls this
local fs = require("@lune/fs")
local process = require("@lune/process")

local failures, total = {}, 0
local files = fs.readDir("tests")
table.sort(files)

for _, file in files do
	local name = string.match(file, "^(.*)%.spec%.luau$")
	if not name then
		continue
	end
	local cases = require("./" .. name .. ".spec")
	for _, case in cases do
		total += 1
		local ok, err = pcall(case[2])
		if ok then
			print(`  ok    {name}: {case[1]}`)
		else
			print(`  FAIL  {name}: {case[1]}`)
			table.insert(failures, `{name}: {case[1]}\n{err}`)
		end
	end
end

print(`\n{total - #failures}/{total} passed`)
if #failures > 0 then
	print("\n" .. table.concat(failures, "\n\n"))
	process.exit(1)
end
