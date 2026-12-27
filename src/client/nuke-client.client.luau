--!native
--!optimize 2
-- NukeClient : LocalScript in StarterPlayer > StarterPlayerScripts
local AssetService = game:GetService("AssetService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local Lighting = game:GetService("Lighting")
local UserInputService = game:GetService("UserInputService")

local player = Players.LocalPlayer
local remote = ReplicatedStorage:WaitForChild("NukeFX")

local QUALITY = if UserInputService.TouchEnabled then 0.6 else 1 -- smoke sprite count
local UP = Vector3.yAxis
local TAU = math.pi * 2
local rng = Random.new(7)

local exp, sqrt, abs, floor, min, max = math.exp, math.sqrt, math.abs, math.floor, math.min, math.max
local clamp, noise, atan2 = math.clamp, math.noise, math.atan2

local function rand(a, b)
	return rng:NextNumber(a, b)
end
local function easeOut(x)
	x = clamp(x, 0, 1)
	return 1 - (1 - x) ^ 3
end
local function smooth(a, b, x)
	x = clamp((x - a) / (b - a), 0, 1)
	return x * x * (3 - 2 * x)
end

---------------------------------------------------------------- IMAGE HELPERS
local function newImage(w, h)
	local image = AssetService:CreateEditableImage({ Size = Vector2.new(w, h) })
	assert(image, "EditableImage budget is full")
	return { image = image, w = w, h = h, pixels = buffer.create(w * h * 4) }
end

local function put(buf, offset, r, g, b, a)
	buffer.writeu32(buf, offset, floor(clamp(r, 0, 255)) + floor(clamp(g, 0, 255)) * 256
		+ floor(clamp(b, 0, 255)) * 65536 + floor(clamp(a, 0, 255)) * 16777216)
end

local function upload(canvas)
	canvas.image:WritePixelsBuffer(Vector2.zero, Vector2.new(canvas.w, canvas.h), canvas.pixels)
end

-- fn(x, y) with x, y in -1..1 returns r, g, b, a
local function paint(size, fn)
	local canvas = newImage(size, size)
	for j = 0, size - 1 do
		for i = 0, size - 1 do
			local r, g, b, a = fn((i + 0.5) / size * 2 - 1, (j + 0.5) / size * 2 - 1)
			put(canvas.pixels, (j * size + i) * 4, r, g, b, a)
		end
		if j % 32 == 31 then
			task.wait()
		end
	end
	upload(canvas)
	return canvas
end

local function fbm(x, y, z)
	return noise(x, y, z) + 0.5 * noise(x * 2.1, y * 2.1, z) + 0.25 * noise(x * 4.3, y * 4.3, z) + 0.125 * noise(x * 8.7, y * 8.7, z)
end

-- billowing smoke with lighting baked in from the upper left
local function smokePuff(seed)
	local function height(x, y)
		local wx = x + 0.28 * noise(x * 1.7, y * 1.7, seed)
		local wy = y + 0.28 * noise(x * 1.7, y * 1.7, seed + 9.4)
		local lumps = noise(wx * 2.6, wy * 2.6, seed) + 0.45 * noise(wx * 5.3, wy * 5.3, seed + 3.1)
		return 1 - sqrt(wx * wx + wy * wy) + 0.42 * lumps + 0.07 * noise(x * 11, y * 11, seed)
	end
	return paint(128, function(x, y)
		local h = height(x, y)
		local dx, dy = height(x + 0.11, y) - h, height(x, y + 0.11) - h
		local light = clamp(0.74 + (dx + dy) * 0.75 - y * 0.2 + 0.1 * noise(x * 4, y * 4, seed + 1.7), 0.35, 1)
		local alpha = smooth(0.02, 0.85, h) * (1 - smooth(0.6, 0.98, sqrt(x * x + y * y)))
		local v = 255 * light
		return v, v, v, alpha * 225
	end)
end

local function makeRock(seed)
	local mesh = AssetService:CreateEditableMesh()
	local g = (1 + sqrt(5)) / 2
	local base = {
		{ -1, g, 0 }, { 1, g, 0 }, { -1, -g, 0 }, { 1, -g, 0 }, { 0, -1, g }, { 0, 1, g },
		{ 0, -1, -g }, { 0, 1, -g }, { g, 0, -1 }, { g, 0, 1 }, { -g, 0, -1 }, { -g, 0, 1 },
	}
	local faces = {
		{ 1, 12, 6 }, { 1, 6, 2 }, { 1, 2, 8 }, { 1, 8, 11 }, { 1, 11, 12 }, { 2, 6, 10 }, { 6, 12, 5 },
		{ 12, 11, 3 }, { 11, 8, 7 }, { 8, 2, 9 }, { 4, 10, 5 }, { 4, 5, 3 }, { 4, 3, 7 }, { 4, 7, 9 },
		{ 4, 9, 10 }, { 5, 10, 6 }, { 3, 5, 12 }, { 7, 3, 11 }, { 9, 7, 8 }, { 10, 9, 2 },
	}
	local r = Random.new(seed)
	local points = {}
	for i, v in base do
		points[i] = Vector3.new(v[1], v[2], v[3]).Unit * r:NextNumber(0.6, 1.6)
	end
	-- separate vertices per face keeps the edges sharp
	for _, f in faces do
		mesh:AddTriangle(mesh:AddVertex(points[f[1]]), mesh:AddVertex(points[f[2]]), mesh:AddVertex(points[f[3]]))
	end
	return AssetService:CreateMeshPartAsync(Content.fromObject(mesh))
end

---------------------------------------------------------------- RIFTS
-- A rift is a flat image. For every pixel inside the tear we fire a ray from
-- your eye through that pixel and find where it hits a tunnel behind the plane,
-- so it has true depth and parallax from any angle.
local function buildRift(resX, resY, width, tall, seed, hasEye)
	local rift = newImage(resX, resY)
	rift.width, rift.tall, rift.hasEye = width, tall, hasEye
	rift.plane = { width * 2, tall * 1.2 }
	local half = width * 0.5
	rift.half = half

	local rows = {}
	for j = 0, resY - 1 do
		local y = (0.5 - (j + 0.5) / resY) * rift.plane[2]
		local v = y / (tall * 0.5)
		local c = clamp(v, -1, 1)
		local centre = half * (1.1 * noise(c * 2.4, seed, 0.3) + 0.35 * noise(c * 11, seed, 0.7))
		local hw = 0
		if abs(v) < 1 then
			hw = half * (1 - v * v) ^ 0.9 * (1 + 0.7 * noise(c * 7, seed, 1.3) + 0.45 * noise(c * 23, seed, 2.1))
		end
		rows[j] = { y = y, centre = centre, hw = max(hw, 0), beyond = max(abs(v) - 1, 0) * tall * 0.5 }
	end
	rift.rows = rows

	-- hairline fractures splitting off the main tear
	local segments = {}
	local r = Random.new(seed * 100)
	for k = 1, 9 do
		local row = rows[r:NextInteger(floor(resY * 0.15), floor(resY * 0.85))]
		local side = if k % 2 == 0 then 1 else -1
		local x, y = row.centre + side * row.hw * 0.8, row.y
		for _ = 1, 4 do
			local nx = x + side * r:NextNumber(0.06, 0.2) * width
			local ny = y + r:NextNumber(-0.09, 0.09) * tall
			table.insert(segments, { x, y, nx, ny })
			x, y = nx, ny
		end
	end
	local cracks = table.create(resX * resY, math.huge)
	for j = 0, resY - 1 do
		for i = 0, resX - 1 do
			local x = ((i + 0.5) / resX - 0.5) * rift.plane[1]
			local y = rows[j].y
			local best = math.huge
			for _, s in segments do
				local ax, ay = s[3] - s[1], s[4] - s[2]
				local t = clamp(((x - s[1]) * ax + (y - s[2]) * ay) / (ax * ax + ay * ay), 0, 1)
				local dx, dy = x - s[1] - ax * t, y - s[2] - ay * t
				best = min(best, dx * dx + dy * dy)
			end
			cracks[j * resX + i + 1] = sqrt(best)
		end
		if j % 24 == 23 then
			task.wait()
		end
	end
	rift.cracks = cracks

	-- bend the sample position so the torn edge is ragged in every direction
	local source = table.create(resX * resY, 0)
	for j = 0, resY - 1 do
		for i = 0, resX - 1 do
			local x = ((i + 0.5) / resX - 0.5) * rift.plane[1] / half
			local y = rows[j].y / half
			local warp = 1.5 * noise(x * 3.1, y * 3.1, seed + 0.5) + 0.5 * noise(x * 7.3, y * 7.3, seed + 0.2)
			source[j * resX + i + 1] = clamp(floor(j + warp * resY / 128 * 3 + 0.5), 0, resY - 1)
		end
	end
	rift.source = source
	rift.mask = table.create(resX * resY, 0)
	rift.soft = table.create(resX * resY, 0)
	rift.temp = table.create(resX * resY, 0)
	return rift
end

-- one pass of a box blur; running it twice each way is close to a true Gaussian
local function blurPass(from, to, lines, length, lineStep, step, radius)
	local scale = 1 / (radius * 2 + 1)
	for line = 0, lines - 1 do
		local start = line * lineStep + 1
		local sum = 0
		for k = 0, min(radius, length - 1) do
			sum += from[start + k * step]
		end
		for k = 0, length - 1 do
			to[start + k * step] = sum * scale
			local add, drop = k + radius + 1, k - radius
			if add < length then
				sum += from[start + add * step]
			end
			if drop >= 0 then
				sum -= from[start + drop * step]
			end
		end
	end
end

local function renderRift(rift, camLocal, t, open, eyeOpen)
	local resX, resY = rift.w, rift.h
	local pw = rift.plane[1]
	local half, tall = rift.half, rift.tall
	local buf, cracks = rift.pixels, rift.cracks
	local camX, camY, camZ = camLocal.X, camLocal.Y, camLocal.Z
	local dz = -0.1 - camZ
	if dz <= 0 then
		return -- viewer is behind the tear
	end
	local a, b = half * 2.3, tall * 0.62 -- funnel mouth
	local length = tall * 2.4 -- how far down it goes before closing to a point
	local eyeDepth = tall * 0.6
	local eyeW, eyeH = half * 2.1, half * 1.05
	local irisR = eyeH * 0.82
	local gaze = clamp(-camX * 0.12, -eyeW * 0.3, eyeW * 0.3)

	-- 1. cut the hole
	local mask, soft, temp = rift.mask, rift.soft, rift.temp
	local pixel = pw / resX
	for j = 0, resY - 1 do
		for i = 0, resX - 1 do
			local index = j * resX + i + 1
			local row = rift.rows[rift.source[index]]
			local hw = max(min(row.hw * open, half * 1.75 - abs(row.centre)), 0)
			local x = ((i + 0.5) / resX - 0.5) * pw
			mask[index] = if hw > 0 then clamp(0.5 - (abs(x - row.centre) - hw) / pixel, 0, 1) else 0
		end
	end

	-- 2. Gaussian glow from the blurred hole
	local radius = floor(resX * 0.055)
	blurPass(mask, temp, resY, resX, resX, 1, radius)
	blurPass(temp, soft, resX, resY, 1, resX, radius)
	blurPass(soft, temp, resY, resX, resX, 1, radius)
	blurPass(temp, soft, resX, resY, 1, resX, radius)

	-- 3. look down the hole
	for j = 0, resY - 1 do
		local py = rift.rows[j].y
		for i = 0, resX - 1 do
			local index = j * resX + i
			local x = ((i + 0.5) / resX - 0.5) * pw -- viewer's right
			local cover = mask[index + 1]
			local blurred = soft[index + 1]

			local glow = min(blurred * 2.1, 1)
			local crack = cracks[index + 1]
			local line = if crack < 4 then exp(-(crack * crack) / 0.7) * min(open * 2, 1) * 0.85 else 0
			local hot = glow * glow * glow
			-- fade out before the image border so no rectangle ever shows
			local border = min(1, (0.5 - abs((i + 0.5) / resX - 0.5)) * 8, (0.5 - abs((j + 0.5) / resY - 0.5)) * 10)
			local r, g, bl = 255, 25 + hot * 170 + line * 150, 105 + hot * 130 + line * 130
			local alpha = max(glow ^ 1.4 * 245, line * 230) * border

			if cover > 0 then
				local px = -x -- the part's local X points to the viewer's left
				local dx, dy = px - camX, py - camY
				local nx, ny = px / a, py / b
				local ex, ey = dx / a, dy / b
				-- ray against an elliptical cone: (n + s*e)^2 = (1 - s*k)^2
				local k = dz / length
				local A = ex * ex + ey * ey - k * k
				local B = 2 * (nx * ex + ny * ey + k)
				local C = min(nx * nx + ny * ny - 1, -0.02)
				local s = 2 * C / (-B - sqrt(max(B * B - 4 * A * C, 0)))
				local depth = clamp(s * dz, 0, length * 0.995)
				local shrink = 1 - depth / length
				local hx, hy = (nx + s * ex) / shrink, (ny + s * ey) / shrink

				-- twist with depth so the walls spiral away
				local twist = depth / length * 2.2 + t * 0.18
				local ct, st = math.cos(twist), math.sin(twist)
				local ux, uy = hx * ct - hy * st, hx * st + hy * ct

				local rock = noise(ux * 2.2, uy * 2.2, depth * 0.008 - t * 0.2)
				local vein = 1 - abs(noise(ux * 3 + rock, uy * 3 - rock, depth * 0.012 - t * 0.5)) * 3.4
				vein = if vein > 0 then vein * vein * vein else 0
				-- ledges of rock stepping down forever, sliding inward
				local band = (depth / (length * 0.105) - t * 0.6 + rock * 0.35) % 1
				local shelf = (1 - band) ^ 7
				local fog = exp(-depth / (length * 0.36)) * smooth(0.04, 0.3, shrink)
				local stone = (0.55 + rock) * (0.15 + 0.5 * band)
				local ir = (stone * 70 + shelf * 265 + vein * 190) * fog
				local ig = (stone * 8 + shelf * 55 + vein * 35) * fog
				local ib = (stone * 100 + shelf * 235 + vein * 150) * fog

				if eyeOpen > 0 then
					local se = eyeDepth / dz
					if se < s then
						local ix, iy = -(camX + dx * (1 + se)), camY + dy * (1 + se)
						local u = ix / eyeW
						local lid = eyeH * eyeOpen * (1 - u * u)
						if abs(u) < 1 and abs(iy) < lid then
							local qx, qy = ix - gaze, iy
							local rr = sqrt(qx * qx + qy * qy) / irisR
							local shade = smooth(0, 0.35, (lid - abs(iy)) / eyeH)
							local blood = max(1 - abs(noise(ix * 0.09, iy * 0.09, 4.2)) * 4, 0)
							ir, ig, ib = 85 + blood * 110, 18, 22
							if rr < 1 then
								local ang = atan2(qy, qx)
								local fibre = 0.65 + 0.7 * noise(math.cos(ang) * 14, math.sin(ang) * 14, rr * 2.5)
								local ring = smooth(1, 0.72, rr)
								ir = 255 * fibre * (0.35 + 0.65 * ring)
								ig = 170 * fibre * ring * (1.15 - rr)
								ib = 20 * ring
								local slit = 0.13 * max(1 - (qy / irisR) ^ 2, 0) * (1 + 0.15 * math.sin(t * 2.3))
								if abs(qx / irisR) < slit then
									ir, ig, ib = 4, 0, 2
								end
								local gx, gy = qx / irisR + 0.3, qy / irisR - 0.34
								local glint = exp(-(gx * gx + gy * gy) * 90) * 255
								ir, ig, ib = ir + glint, ig + glint, ib + glint
							end
							ir, ig, ib = ir * shade, ig * shade, ib * shade
						end
					end
				end

				-- burning lip where reality is torn
				local lip = clamp((1 - blurred) * 2.1 - 0.6, 0, 1)
				lip *= lip * 0.55
				ir, ig, ib = ir + lip * 255, ig + lip * 120, ib + lip * 220
				r, g, bl = r + (ir - r) * cover, g + (ig - g) * cover, bl + (ib - bl) * cover
				alpha += (255 - alpha) * cover
			end
			put(buf, index * 4, r, g, bl, alpha)
		end
	end
	upload(rift)
end

---------------------------------------------------------------- PREBUILD
local assets
task.spawn(function()
	local ok, err = pcall(function()
		local puffs = {}
		for i = 1, 4 do
			puffs[i] = smokePuff(i * 7.31 + 0.45)
		end
		local rocks = {}
		for i = 1, 3 do
			rocks[i] = makeRock(i)
		end
		assets = {
			puffs = puffs,
			rocks = rocks,
			glow = paint(64, function(x, y)
				local r2 = x * x + y * y
				return 255, 255, 255, 255 * exp(-r2 * 4.5) * (1 - smooth(0.8, 1, sqrt(r2)))
			end),
			ring = paint(256, function(x, y)
				local r = sqrt(x * x + y * y)
				local w = r - 0.82 + 0.04 * fbm(x * 7, y * 7, 2.2)
				return 255, 255, 255, 230 * exp(-(w * w) / 0.004) * (0.7 + 0.5 * fbm(x * 9, y * 9, 5.5)) * (1 - smooth(0.9, 1, r))
			end),
			char = paint(256, function(x, y)
				local r = sqrt(x * x + y * y)
				local n = fbm(x * 5, y * 5, 8.1)
				local a = 1 - smooth(0.25, 0.9, r + 0.22 * n)
				local v = 14 + 12 * n
				return v, v * 0.8, v * 0.7, a * 250
			end),
			cracks = paint(256, function(x, y)
				local r = sqrt(x * x + y * y)
				local ang = atan2(y, x) + 0.35 * fbm(x * 4, y * 4, 3.3)
				local d = abs(math.sin(ang * 5.5)) * r / 5.5
				local branch = abs(noise(x * 7 + 0.3, y * 7 + 0.7, 1.9)) * 0.14
				local line = max(exp(-(d * d) / 0.00012), 0.8 * exp(-(branch * branch) / 0.00004))
				local fade = 1 - smooth(0.35, 0.95, r)
				local core = exp(-(r * r) / 0.02)
				local heat = max(line * fade, core)
				return 255, 60 + 150 * heat * heat, 15 + 40 * core, 255 * heat
			end),
			rifts = {
				buildRift(128, 176, 70, 210, 3, true),
				buildRift(72, 128, 40, 130, 5, false),
				buildRift(72, 128, 34, 110, 9, false),
			},
		}
	end)
	if not ok then
		warn("[Nuke] Couldn't build effects. Published games need Game Settings > Security > Allow Mesh / Image APIs. " .. tostring(err))
	end
end)

---------------------------------------------------------------- SEQUENCE
local running = false

local function sequence(target, startTime, cfg)
	if running or not assets then
		return
	end
	running = true

	local camera = workspace.CurrentCamera
	local IMPACT = cfg.impactDelay
	local START_FOV = camera.FieldOfView

	local folder = Instance.new("Folder")
	folder.Name = "NukeLocalFX"
	folder.Parent = workspace

	local jobs, events = {}, {}
	local function at(time, fn)
		table.insert(events, { time = time, fn = fn })
	end
	local function every(fn)
		table.insert(jobs, fn)
	end

	local function holder(size, cf)
		local p = Instance.new("Part")
		p.Anchored = true
		p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = false, false, false, false
		p.Transparency = 1
		p.Size, p.CFrame = size, cf
		p.Parent = folder
		return p
	end
	local anchor = holder(Vector3.one, CFrame.new(target))

	-- a soft camera-facing image
	local function sprite(canvas, position)
		local attachment = Instance.new("Attachment")
		attachment.Position = position - target
		attachment.Parent = anchor
		local board = Instance.new("BillboardGui")
		board.LightInfluence = 0
		board.MaxDistance = math.huge
		board.ClipsDescendants = false
		board.Size = UDim2.fromScale(1, 1)
		board.Parent = attachment
		local label = Instance.new("ImageLabel")
		label.BackgroundTransparency = 1
		label.AnchorPoint = Vector2.new(0.5, 0.5)
		label.Position = UDim2.fromScale(0.5, 0.5)
		label.Size = UDim2.fromScale(0.72, 0.72)
		label.ImageContent = Content.fromObject(canvas.image)
		label.ImageTransparency = 1
		label.Parent = board
		local s = { attachment = attachment, board = board, label = label }
		function s.set(offset, size, color, transparency, brightness)
			attachment.Position = offset
			board.Size = UDim2.fromScale(size * 1.39, size * 1.39)
			board.Brightness = brightness or 1
			label.ImageColor3 = color
			label.ImageTransparency = transparency
		end
		return s
	end

	-- an image lying flat or standing in the world
	local function surface(canvas, cf, size, face)
		local p = holder(Vector3.new(size, 0.1, size), cf)
		local ui = Instance.new("SurfaceGui")
		ui.Face = face or Enum.NormalId.Top
		ui.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
		ui.CanvasSize = Vector2.new(canvas.w, canvas.h)
		ui.LightInfluence = 0
		ui.MaxDistance = 3000
		ui.Parent = p
		local label = Instance.new("ImageLabel")
		label.BackgroundTransparency = 1
		label.Size = UDim2.fromScale(1, 1)
		label.ImageContent = Content.fromObject(canvas.image)
		label.Parent = ui
		return p, label, ui
	end

	local rayParams = RaycastParams.new()
	rayParams.FilterType = Enum.RaycastFilterType.Exclude
	rayParams.FilterDescendantsInstances = { folder, player.Character }
	local function ground(pos)
		local hit = workspace:Raycast(pos + UP * 60, UP * -200, rayParams)
		return if hit then hit.Position else Vector3.new(pos.X, target.Y, pos.Z)
	end

	---------- lighting
	local saved = {
		ClockTime = Lighting.ClockTime,
		Brightness = Lighting.Brightness,
		Ambient = Lighting.Ambient,
		OutdoorAmbient = Lighting.OutdoorAmbient,
		ExposureCompensation = Lighting.ExposureCompensation,
	}
	local oldAtmosphere = Lighting:FindFirstChildOfClass("Atmosphere")
	if oldAtmosphere then
		oldAtmosphere.Parent = nil
	end
	local function effect(className)
		local e = Instance.new(className)
		e.Name = "Nuke" .. className
		e.Parent = Lighting
		return e
	end
	local atmosphere = effect("Atmosphere")
	atmosphere.Density = 0
	local grade = effect("ColorCorrectionEffect")
	local bloom = effect("BloomEffect")
	bloom.Intensity, bloom.Size, bloom.Threshold = 0.7, 40, 1.1
	local blur = effect("BlurEffect")
	blur.Size = 0

	local gui = Instance.new("ScreenGui")
	gui.IgnoreGuiInset = true
	gui.ResetOnSpawn = false
	gui.DisplayOrder = 100
	gui.Parent = player:WaitForChild("PlayerGui")
	local flash = Instance.new("Frame")
	flash.Size = UDim2.fromScale(1, 1)
	flash.BackgroundColor3 = Color3.fromRGB(255, 250, 240)
	flash.BackgroundTransparency = 1
	flash.BorderSizePixel = 0
	flash.Parent = gui

	local function tween(object, time, props)
		TweenService:Create(object, TweenInfo.new(time, Enum.EasingStyle.Sine), props):Play()
	end

	---------- camera shake
	local trauma, rumble = 0, 0
	local shakeOffset = CFrame.identity
	RunService:BindToRenderStep("NukeUnshake", Enum.RenderPriority.Camera.Value - 1, function()
		camera.CFrame = camera.CFrame * shakeOffset:Inverse()
		shakeOffset = CFrame.identity
	end)

	local toPlayer = (camera.CFrame.Position - target) * Vector3.new(1, 0, 1)
	local away = if toPlayer.Magnitude > 1 then -toPlayer.Unit else Vector3.new(0, 0, -1)
	local sideways = away:Cross(UP)

	---------- rifts
	local riftsClosing = IMPACT + 13
	local live = {}
	local layout = { -- sideways, height, tilt, opens at
		{ -175, 125, 0.22, 0.6 },
		{ 170, 115, -0.5, 1.7 },
		{ 70, 215, 1.15, 2.8 },
	}
	for i, spot in layout do
		local rift = assets.rifts[i]
		local position = target + away * 90 + sideways * spot[1] + UP * spot[2]
		local eyeLevel = Vector3.new(camera.CFrame.Position.X, position.Y - 30, camera.CFrame.Position.Z)
		local cf = CFrame.lookAt(position, eyeLevel) * CFrame.Angles(0, 0, spot[3])
		local p, label, ui = surface(rift, cf, 1, Enum.NormalId.Front)
		p.Size = Vector3.new(rift.plane[1], rift.plane[2], 0.2)
		ui.Brightness = 1.8
		label.Visible = false
		live[i] = { rift = rift, part = p, label = label, opens = spot[4], position = position }
		at(spot[4], function()
			trauma = max(trauma, 0.4)
		end)
	end

	local turn = 0
	local order = { 1, 2, 1, 3 } -- the big one redraws most often
	every(function(t)
		turn = turn % #order + 1
		local entry = live[order[turn]]
		if t < entry.opens or t > riftsClosing + 1 then
			entry.label.Visible = false
			return false
		end
		entry.label.Visible = true
		local opening = easeOut((t - entry.opens) / 1.6)
		-- stutters as it rips
		local jerk = if opening < 1 then 0.12 * noise(t * 17, entry.opens, 0.5) else 0.05 * math.sin(t * 5 + entry.opens)
		local open = max(opening + jerk, 0) * (1 - easeOut((t - riftsClosing) / 0.8))
		local eyeOpen = 0
		if entry.rift.hasEye and t > IMPACT + 7 then
			local age = t - (IMPACT + 7)
			open *= 1 + 0.9 * easeOut(age / 2) -- pries wider
			eyeOpen = easeOut((age - 1) / 1.4)
			if age > 3.6 and age < 3.8 then
				eyeOpen = 0.04
			end
		end
		renderRift(entry.rift, entry.part.CFrame:PointToObjectSpace(camera.CFrame.Position), t, open, eyeOpen)
		return false
	end)

	---------- lightning
	local function lightning(from, to)
		local previous = Instance.new("Attachment")
		previous.Position = from - target
		previous.Parent = anchor
		local made = { previous }
		for i = 1, 14 do
			local p = from:Lerp(to, i / 14)
			if i < 14 then
				p += Vector3.new(rand(-11, 11), rand(-7, 7), rand(-11, 11))
			end
			local node = Instance.new("Attachment")
			node.Position = p - target
			node.Parent = anchor
			local beam = Instance.new("Beam")
			beam.Attachment0, beam.Attachment1 = previous, node
			beam.FaceCamera = true
			beam.LightEmission = 1
			beam.LightInfluence = 0
			beam.Brightness = 6
			beam.Color = ColorSequence.new(Color3.fromRGB(225, 190, 255))
			beam.Transparency = NumberSequence.new(0)
			beam.Width0, beam.Width1 = 1.6 - i * 0.09, 1.5 - i * 0.09
			beam.Parent = anchor
			table.insert(made, node)
			table.insert(made, beam)
			previous = node
		end
		grade.Brightness = 0.2
		tween(grade, 0.3, { Brightness = 0 })
		task.delay(0.13, function()
			for _, object in made do
				object:Destroy()
			end
		end)
	end

	---------- incoming warhead: a re-entry streak, like real footage
	local from = target + Vector3.new(90, 650, 40)
	local head = sprite(assets.glow, from)
	local headCore = sprite(assets.glow, from)
	local lastSmoke = 0
	every(function(t)
		local p = (t - 1.5) / (IMPACT - 1.5)
		if p < 0 then
			return false
		end
		if p >= 1 then
			head.attachment:Destroy()
			headCore.attachment:Destroy()
			return true
		end
		local position = from:Lerp(target, p ^ 1.5)
		head.set(position - target, rand(34, 42), Color3.fromRGB(255, 130, 50), 0.15, 3)
		headCore.set(position - target, 10, Color3.new(1, 1, 1), 0, 5)
		if t - lastSmoke > 0.04 then
			lastSmoke = t
			local puff = sprite(assets.puffs[rng:NextInteger(1, 4)], position)
			local born = t
			every(function(now)
				local age = now - born
				local heat = easeOut(age / 0.5)
				puff.set(position - target + Vector3.new(age * 2, age, 0), 6 + age * 6,
					Color3.fromRGB(255, 180, 90):Lerp(Color3.fromRGB(90, 80, 82), heat), clamp(0.15 + age / 5, 0, 1), 3 - 2 * heat)
				if age > 4 then
					puff.attachment:Destroy()
					return true
				end
				return false
			end)
		end
		return false
	end)

	---------- mushroom cloud
	local function mushroom()
		local puffs = {}
		local function add(kind, data)
			data.kind = kind
			data.shade = rand(0.78, 1.15)
			data.spin = rand(-4, 4)
			data.sprite = sprite(assets.puffs[rng:NextInteger(1, 4)], target)
			data.sprite.label.Rotation = rand(-25, 25)
			table.insert(puffs, data)
		end
		local function count(n)
			return floor(n * QUALITY)
		end
		local big = 1 / sqrt(QUALITY)
		for i = 1, count(130) do
			add("cap", { theta = i * 2.39996, phi = rand(0, TAU), size = rand(34, 52) * big })
		end
		for _ = 1, count(46) do
			add("core", { theta = rand(0, TAU), r = sqrt(rand(0, 1)), size = rand(46, 66) * big })
		end
		for i = 1, count(90) do
			add("stem", { theta = i * 2.39996, h = i / count(90), r = rand(0.2, 0.9), size = rand(28, 42) * big })
		end
		for i = 1, count(70) do
			add("surge", { theta = i / count(70) * TAU + rand(-0.05, 0.05), r = rand(0.7, 1.12), size = rand(26, 46) * big })
		end

		local white = Color3.fromRGB(255, 246, 214)
		local orange = Color3.fromRGB(255, 128, 32)
		local red = Color3.fromRGB(148, 48, 22)
		local ash = Color3.fromRGB(98, 82, 74)

		every(function(t)
			local a = t - IMPACT
			if a < 0 then
				return false
			end
			local rise = 190 * easeOut(a / 10) + a * 1.4
			local ring = 16 + 90 * easeOut(a / 8)
			local tube = 8 + 22 * easeOut(a / 7)
			local fade = clamp((a - 15) / 6, 0, 1)
			local roll = 7.5 * (1 - exp(-a / 5))

			for _, p in puffs do
				local out = Vector3.new(math.cos(p.theta), 0, math.sin(p.theta))
				local offset, size = nil, p.size
				local heat: number, under: number = 0, 0
				local thin = 0.04
				if p.kind == "cap" then
					local phi = p.phi - roll -- vortex: out over the top, back in underneath
					local s = math.sin(phi)
					offset = out * (ring + tube * math.cos(phi)) + UP * (rise + tube * s * 0.55)
					size *= 0.25 + 0.75 * easeOut(a / 3)
					under = max(-s, 0)
					heat = a / (5 + 5 * under)
				elseif p.kind == "core" then
					offset = out * ring * p.r * 0.9 + UP * (rise + tube * 1.25 * (1 - p.r * p.r))
					size *= 0.25 + 0.75 * easeOut(a / 3)
					heat = a / 5
					under = 0.2
				elseif p.kind == "stem" then
					local h = (p.h + a * 0.085) % 1
					local waist = 8 + 30 * (1 - h) ^ 3 + 13 * h ^ 4
					local swirl = p.theta + a * 0.55
					offset = Vector3.new(math.cos(swirl), 0, math.sin(swirl)) * waist * p.r + UP * h * rise
					size *= (0.55 + waist / 45) * easeOut(a / 1.5)
					heat = a / 6.5 + h * 0.3
					under = 1 - h
				else
					local reach = 205 * easeOut(a / 7) * p.r
					offset = out * reach + UP * (5 + 5 * math.sin(p.theta * 5 + a))
					size *= 0.3 + easeOut(a / 5)
					heat = a / 1.8
					thin = clamp(a / 11, 0.25, 1)
				end

				local color
				if heat < 0.25 then
					color = white:Lerp(orange, heat * 4)
				elseif heat < 0.6 then
					color = orange:Lerp(red, (heat - 0.25) / 0.35)
				else
					color = red:Lerp(ash, clamp((heat - 0.6) / 0.6, 0, 1))
				end
				-- cooled smoke is lit from below by the fire and shadowed on the far side
				local glow = under * clamp(1.4 - a / 11, 0, 1) * clamp(heat :: any, 0, 1)
				color = color:Lerp(orange, glow * 0.65)
				-- tops catch the light, so the billows read as solid shapes
				local v = p.shade * (0.9 + 0.1 * out:Dot(-away))
				if p.kind == "cap" then
					v *= 0.95 + 0.4 * math.sin(p.phi - roll)
				end
				color = Color3.new(min(color.R * v, 1), min(color.G * v, 1), min(color.B * v, 1))

				p.sprite.set(offset, max(size, 0.1), color, max(fade, thin), 1 + 2.5 * max(0, 0.5 - heat))
			end
			return false
		end)
	end

	---------- the detonation
	local function detonate()
		-- real nukes flash twice
		flash.BackgroundTransparency = 0
		tween(flash, 0.12, { BackgroundTransparency = 0.6 })
		task.delay(0.16, function()
			flash.BackgroundTransparency = 0
			tween(flash, 2.4, { BackgroundTransparency = 1 })
		end)
		bloom.Intensity, bloom.Threshold = 2.2, 0.8
		tween(bloom, 4, { Intensity = 0.9, Threshold = 1.1 })
		grade.TintColor = Color3.fromRGB(255, 228, 196)
		grade.Saturation = 0.1
		tween(grade, 5, { TintColor = Color3.fromRGB(255, 172, 140), Saturation = -0.25 })
		tween(Lighting, 0.1, { ExposureCompensation = 1.3 })
		task.delay(0.35, tween, Lighting, 3, { ExposureCompensation = -0.2 })

		local halo = sprite(assets.glow, target)
		local fire = sprite(assets.glow, target)
		local billows = {}
		for i = 1, 18 do
			billows[i] = {
				sprite = sprite(assets.puffs[(i % 4) + 1], target),
				dir = Vector3.new(rand(-1, 1), rand(0, 1), rand(-1, 1)).Unit,
			}
		end
		local light = Instance.new("PointLight")
		light.Color = Color3.fromRGB(255, 160, 70)
		light.Range = 60
		light.Parent = anchor

		local shock, shockLabel = surface(assets.ring, CFrame.new(target + UP * 2), 1)
		local cloudRing, cloudLabel = surface(assets.ring, CFrame.new(target + UP * 110), 1)
		local under, cloudUnder = surface(assets.ring, CFrame.new(target + UP * 110), 1, Enum.NormalId.Bottom)

		every(function(t)
			local a = t - IMPACT
			local lift = UP * (16 + 24 * a)
			halo.set(lift, 260 + 120 * easeOut(a / 1.5), Color3.fromRGB(255, 130, 50), clamp(0.25 + a / 5, 0, 1), 2)
			fire.set(lift, 20 + 150 * easeOut(a / 0.8), Color3.fromRGB(255, 244, 215), clamp((a - 0.6) / 1.8, 0, 1), 6)
			for _, b in billows do
				local heat = clamp(a / 2.6, 0, 1)
				b.sprite.set(lift + b.dir * 62 * easeOut(a / 1.1), 24 + 58 * easeOut(a / 1.3),
					Color3.fromRGB(255, 225, 150):Lerp(Color3.fromRGB(210, 62, 18), heat), clamp((a - 1.8) / 1.5, 0, 1), 4 - 3 * heat)
			end
			light.Brightness = max(0, 14 - a * 3.5)

			local radius = max(a * cfg.shockSpeed, 1)
			local width = min(radius * 2.44, 2000)
			shock.Size = Vector3.new(width, 0.1, width)
			shockLabel.ImageTransparency = clamp(a / 2.6, 0, 1)
			-- condensation ring punched out of the air
			local ringSize = min(60 + a * 210, 900)
			cloudRing.Size = Vector3.new(ringSize, 0.1, ringSize)
			under.Size = cloudRing.Size
			local mist = clamp(1 - a / 0.5, 0, 1) + clamp((a - 1) / 2.5, 0, 1)
			cloudLabel.ImageTransparency = min(0.25 + mist, 1)
			cloudUnder.ImageTransparency = cloudLabel.ImageTransparency

			if a > 4 then
				for _, b in billows do
					b.sprite.attachment:Destroy()
				end
				halo.attachment:Destroy()
				fire.attachment:Destroy()
				return true
			end
			return false
		end)

		local _, char = surface(assets.char, CFrame.new(target + UP * 0.2), 150)
		local _, hot = surface(assets.cracks, CFrame.new(target + UP * 0.35), 260)
		char.ImageTransparency = 0
		every(function(t)
			local a = t - IMPACT
			hot.ImageTransparency = clamp((a - 12) / 8, 0, 1) + 0.12 * noise(t * 3, 0.4, 0.2)
			char.ImageTransparency = clamp((a - 18) / 4, 0, 1)
			return false
		end)

		for i = 1, floor(90 * QUALITY) do
			local rock = assets.rocks[i % 3 + 1]:Clone()
			local s = rand(0.8, 3.5)
			rock.Size = rock.Size * (s / 2) * Vector3.new(1, rand(0.5, 1), 1)
			rock.CFrame = CFrame.new(target + Vector3.new(rand(-22, 22), rand(4, 14), rand(-22, 22)))
				* CFrame.Angles(rand(0, TAU), rand(0, TAU), 0)
			local burning = i % 6 == 0
			rock.Color = if burning then Color3.fromRGB(190, 66, 18) else Color3.fromRGB(48, 40, 35)
			rock.Material = if burning then Enum.Material.CrackedLava else Enum.Material.Basalt
			rock.Anchored = false
			rock.Parent = folder
			local dir = Vector3.new(rand(-1, 1), 0, rand(-1, 1)).Unit
			rock.AssemblyLinearVelocity = dir * rand(40, 160) + UP * rand(60, 200)
			rock.AssemblyAngularVelocity = Vector3.new(rand(-12, 12), rand(-12, 12), rand(-12, 12))
			if burning then
				local smoke = Instance.new("ParticleEmitter")
				smoke.Texture = "rbxasset://textures/particles/smoke_main.dds"
				smoke.Color = ColorSequence.new(Color3.fromRGB(255, 120, 30), Color3.fromRGB(35, 30, 30))
				smoke.Size = NumberSequence.new(2, 7)
				smoke.Transparency = NumberSequence.new(0.35, 1)
				smoke.Lifetime = NumberRange.new(0.8, 1.8)
				smoke.Speed = NumberRange.new(0, 2)
				smoke.Rate = 20
				smoke.Parent = rock
			end
		end
	end

	---------- the pressure wave reaches YOU
	local function hitPlayer()
		local distance = (camera.CFrame.Position - target).Magnitude
		local strength = clamp(1.35 - distance / 600, 0.4, 1)
		trauma = strength * 1.6
		rumble = 0.3 * strength
		blur.Size = 30 * strength
		tween(blur, 2.5, { Size = 0 })
		camera.FieldOfView = START_FOV + 18 * strength
		tween(camera, 1.4, { FieldOfView = START_FOV })

		-- wall of dust rushing past the lens
		for _ = 1, 16 do
			local offset = Vector3.new(rand(-45, 45), rand(-12, 25), rand(-45, 45))
			local puff = sprite(assets.puffs[rng:NextInteger(1, 4)], target)
			local start = nil
			every(function(t)
				start = start or t
				local age = t - start
				local push = -away * (age * 90 - 40)
				puff.set(camera.CFrame.Position - target + offset + push, 26 + age * 14,
					Color3.fromRGB(128, 96, 76), clamp(0.45 + age / 2, 0, 1))
				if age > 1.2 then
					puff.attachment:Destroy()
					return true
				end
				return false
			end)
		end

		local character = player.Character
		local root = character and character:FindFirstChild("HumanoidRootPart")
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if root and humanoid and humanoid.Health > 0 then
			local push = (root.Position - target) * Vector3.new(1, 0, 1)
			local d = push.Magnitude
			if d > 0.1 and d < cfg.blastRadius * 1.8 then
				local power = 130 * (1 - d / (cfg.blastRadius * 1.8))
				humanoid:ChangeState(Enum.HumanoidStateType.FallingDown)
				root.AssemblyLinearVelocity = push.Unit * power + UP * power * 0.7
			end
		end
	end

	---------- TIMELINE
	tween(Lighting, 2.5, { ClockTime = 0, Brightness = 0.6, Ambient = Color3.fromRGB(45, 15, 20), OutdoorAmbient = Color3.fromRGB(70, 30, 40) })
	tween(grade, 2.5, { TintColor = Color3.fromRGB(255, 160, 158), Contrast = 0.22, Saturation = -0.3 })
	tween(atmosphere, 3, { Density = 0.3, Color = Color3.fromRGB(105, 38, 40), Decay = Color3.fromRGB(38, 0, 24), Haze = 2 })

	for _, time in { 0.9, 2.1, 3.3, 4.4, IMPACT + 4, IMPACT + 8, IMPACT + 9.5, IMPACT + 12.8 } do
		at(time, function()
			local entry = live[rng:NextInteger(1, #live)]
			lightning(entry.position, ground(target + Vector3.new(rand(-130, 130), 0, rand(-130, 130))))
		end)
	end

	-- the world holds its breath
	at(IMPACT - 0.45, function()
		tween(grade, 0.4, { Saturation = -0.9, Brightness = -0.14 })
	end)
	at(IMPACT, function()
		grade.Brightness = 0
		detonate()
	end)
	mushroom()
	at(IMPACT + (camera.CFrame.Position - target).Magnitude / cfg.shockSpeed, hitPlayer)

	at(IMPACT + 3, function()
		local cloud = holder(Vector3.new(130, 1, 130), camera.CFrame)
		local ash = Instance.new("ParticleEmitter")
		ash.Texture = "rbxasset://textures/particles/smoke_main.dds"
		ash.Color = ColorSequence.new(Color3.fromRGB(130, 118, 110))
		ash.Size = NumberSequence.new(0.3)
		ash.Lifetime = NumberRange.new(5, 7)
		ash.Speed = NumberRange.new(5, 9)
		ash.EmissionDirection = Enum.NormalId.Bottom
		ash.SpreadAngle = Vector2.new(25, 25)
		ash.Rate = 140
		ash.Parent = cloud
		every(function()
			cloud.Position = camera.CFrame.Position + UP * 35
			return false
		end)
	end)

	at(IMPACT + 8, function()
		trauma = max(trauma, 0.6)
	end)
	at(IMPACT + 13, function()
		trauma = max(trauma, 0.8)
	end)
	at(IMPACT + 16, function()
		rumble = 0
		tween(Lighting, 5.5, saved)
		tween(grade, 5.5, { TintColor = Color3.new(1, 1, 1), Saturation = 0, Contrast = 0 })
		tween(atmosphere, 5.5, { Density = 0 })
	end)

	local function finish()
		RunService:UnbindFromRenderStep("NukeFX")
		RunService:UnbindFromRenderStep("NukeUnshake")
		camera.CFrame = camera.CFrame * shakeOffset:Inverse()
		camera.FieldOfView = START_FOV
		for key, value in saved do
			Lighting[key] = value
		end
		atmosphere:Destroy()
		grade:Destroy()
		bloom:Destroy()
		blur:Destroy()
		gui:Destroy()
		folder:Destroy()
		if oldAtmosphere then
			oldAtmosphere.Parent = Lighting
		end
		running = false
	end

	RunService:BindToRenderStep("NukeFX", Enum.RenderPriority.Camera.Value + 1, function(dt)
		local t = workspace:GetServerTimeNow() - startTime
		for i = #events, 1, -1 do
			local event = events[i]
			if t >= event.time then
				table.remove(events, i)
				task.spawn(event.fn)
			end
		end
		for i = #jobs, 1, -1 do
			if jobs[i](t) then
				table.remove(jobs, i)
			end
		end

		trauma = max(0, trauma - dt * 0.55)
		rumble = max(0, rumble - dt * 0.015)
		local amount = min(1.6, trauma + rumble) ^ 2
		local clock = os.clock() * 28
		shakeOffset = CFrame.new(noise(clock, 1) * amount * 1.6, noise(clock, 2) * amount * 1.6, 0)
			* CFrame.Angles(noise(clock, 3) * amount * 0.07, noise(clock, 4) * amount * 0.07, noise(clock, 5) * amount * 0.1)
		camera.CFrame *= shakeOffset

		if t > IMPACT + 22 then
			finish()
		end
	end)
end

remote.OnClientEvent:Connect(sequence)