-- Omni movement + animations + FOV (R15 only)
-- Put this in: StarterPlayer > StarterCharacterScripts, as a LocalScript named "Animate"
--
-- Sprint: hold Left Shift   (gamepad: click left stick, mobile: Sprint button)
-- Slide:  C while sprinting (gamepad: B)
-- Dive:   V while moving    (gamepad: click right stick)

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local ContextActionService = game:GetService("ContextActionService")

---------------------------------------------------------------- SETTINGS
local CONFIG = {
	WalkSpeed = 16,
	SprintSpeed = 26,
	SlideSpeed = 42,
	SlideTime = 0.75,
	DiveSpeed = 36,
	DiveUp = 38, -- upward speed at the start of a dive
	Cooldown = 0.5, -- wait after a slide or dive
	FOV = 70,
	SprintFOV = 82,
	SlideFOV = 90,
	DiveFOV = 94,
	FaceCamera = true, -- needed to see strafing and backpedaling
}

local IDS = {
	idle = "507766388",
	walk = "507777826",
	run = "507767714",
	jump = "507765000",
	fall = "507767968",
	climb = "507765644",
	sit = "2506281703",
	swim = "507784897",
	swimidle = "507785072",
	toolnone = "507768375",
	toolslash = "522635514",
	toollunge = "522638767",
	wave = "507770239",
	point = "507770453",
	dance = "507771019",
	dance2 = "507776043",
	dance3 = "507777268",
	laugh = "507770818",
	cheer = "507770677",
	slidePose = "2506281703",
	diveFall = "507767968",
}

local EMOTES = { wave = true, point = true, dance = true, dance2 = true, dance3 = true, laugh = true, cheer = true }
local PLAY_ONCE = { jump = true, toolslash = true, toollunge = true, wave = true, point = true, laugh = true, cheer = true }
local PRIORITY = {
	slidePose = Enum.AnimationPriority.Movement,
	diveFall = Enum.AnimationPriority.Movement,
	toolnone = Enum.AnimationPriority.Action,
	toolslash = Enum.AnimationPriority.Action2,
	toollunge = Enum.AnimationPriority.Action2,
}

local State = Enum.HumanoidStateType
local GROUNDED = { [State.Running] = true, [State.RunningNoPhysics] = true, [State.Landed] = true }
local BUSY = {
	[State.Seated] = true,
	[State.Climbing] = true,
	[State.Swimming] = true,
	[State.Physics] = true,
	[State.Ragdoll] = true,
	[State.FallingDown] = true,
	[State.GettingUp] = true,
	[State.PlatformStanding] = true,
	[State.Dead] = true,
}

---------------------------------------------------------------- CHARACTER
local player = Players.LocalPlayer
local character = script.Parent
local humanoid = character:WaitForChild("Humanoid")
local root = character:WaitForChild("HumanoidRootPart")
local animator = humanoid:WaitForChild("Animator")

if humanoid.RigType ~= Enum.HumanoidRigType.R15 then
	warn("Animate: this script only works with R15 avatars")
	return
end

for _, track in animator:GetPlayingAnimationTracks() do
	track:Stop(0)
end

local connections = {}
local action = nil -- nil, "slide", "dive" or "land"
local actionStart, actionDir, airTime = 0, Vector3.zero, 0
local readyAt = 0
local jumpUntil = 0
local jumpWasEnabled = true
local sprintToggle, wasMoving = false, false

---------------------------------------------------------------- ANIMATION TRACKS
local tracks = {}

local function getTrack(name)
	local track = tracks[name]
	if not track then
		local folder = script:FindFirstChild(name) -- uses avatar animation packs if present
		local animation = folder and folder:FindFirstChildOfClass("Animation")
		if not animation then
			animation = Instance.new("Animation")
			animation.AnimationId = "rbxassetid://" .. IDS[name]
		end
		track = animator:LoadAnimation(animation)
		track.Priority = PRIORITY[name] or Enum.AnimationPriority.Core
		track.Looped = not PLAY_ONCE[name]
		tracks[name] = track
	end
	return track
end

-- states that use more than one track (the number is the starting weight)
local SETS = {
	move = { walk = 1, run = 0.001 },
	slide = { slidePose = 1 },
	dive = { diveFall = 1, slidePose = 0.01 },
}

local animState, playing, lastSpeed = nil, {}, nil

local function setState(name, fade)
	if animState == name then
		return
	end
	local new = {}
	if name and name ~= "emote" then
		new = SETS[name] or { [name] = 1 }
	end
	for trackName in playing do
		if not new[trackName] then
			tracks[trackName]:Stop(fade)
		end
	end
	for trackName, weight in new do
		getTrack(trackName):Play(fade, weight)
	end
	animState, playing, lastSpeed = name, new, nil
end

local function setSpeed(speed, ...)
	if lastSpeed and math.abs(speed - lastSpeed) < 0.02 then
		return
	end
	lastSpeed = speed
	for _, name in { ... } do
		getTrack(name):AdjustSpeed(speed)
	end
end

local emoteTrack = nil

local function stopEmote()
	if emoteTrack then
		emoteTrack:Stop(0.1)
		emoteTrack = nil
	end
end

---------------------------------------------------------------- BODY POSE (hips, lean, slide, dive)
-- Runs for every player on this screen, so everyone sees each other's omni movement.
local records = setmetatable({}, { __mode = "k" })

local function getRecord(model)
	local record = records[model]
	if not record then
		record = {
			root = CFrame.identity,
			waist = CFrame.identity,
			dir = Vector3.new(0, 0, -1),
			reversed = false,
			saved = {},
		}
		records[model] = record
	end
	return record
end

local function findJoint(model, partName, jointName)
	local part = model:FindFirstChild(partName)
	if not part then
		return nil
	end
	for _, child in part:GetChildren() do
		-- new rigs use AnimationConstraint, old rigs use Motor6D
		if child.Name == jointName and (child:IsA("AnimationConstraint") or child:IsA("Motor6D")) then
			return child
		end
	end
	return nil
end

local function same(a, b)
	return (a.Position - b.Position).Magnitude < 1e-4
		and (a.XVector - b.XVector).Magnitude < 1e-4
		and (a.YVector - b.YVector).Magnitude < 1e-4
end

-- Adds our offset on top of the animation without ever stacking it twice
local function applyOffset(record, joint, offset)
	if not joint then
		return
	end
	local current = joint.Transform
	local saved = record.saved[joint]
	local base = current
	if saved and same(current, saved.written) then
		base = saved.base -- the animator did not update this frame
	end
	local written = offset * base
	joint.Transform = written
	record.saved[joint] = { base = base, written = written }
end

local function targetPose(record, rootPart, mode, grounded, drop, landed)
	local velocity = rootPart.CFrame:VectorToObjectSpace(rootPart.AssemblyLinearVelocity)
	local flat = Vector3.new(velocity.X, 0, velocity.Z)
	local speed = flat.Magnitude
	if speed > 1 then
		record.dir = flat.Unit
	end

	local dir = record.dir
	local angle = math.atan2(dir.X, -dir.Z) -- 0 = forward, positive = right
	local tiltAxis = Vector3.yAxis:Cross(dir) -- positive tilt moves the head toward dir

	if mode == "slide" then
		local hips = CFrame.new(0, -drop, 0) * CFrame.fromAxisAngle(tiltAxis, math.rad(-25)) * CFrame.Angles(0, -angle, 0)
		return hips, CFrame.Angles(0, math.clamp(angle, -1.2, 1.2), 0)
	elseif mode == "dive" then
		local hips = CFrame.new(0, if landed then -drop else 0, 0) * CFrame.fromAxisAngle(tiltAxis, math.rad(80))
		return hips, CFrame.identity
	elseif grounded and speed > 1 then
		if math.abs(angle) > math.rad(110) then
			record.reversed = true
		elseif math.abs(angle) < math.rad(80) then
			record.reversed = false
		end
		local legs = angle
		if record.reversed then
			legs = angle - math.sign(angle) * math.pi
		end
		legs = math.clamp(legs, -1.4, 1.4)
		local lean = if speed > CONFIG.WalkSpeed + 3 then 12 else 4
		local hips = CFrame.fromAxisAngle(tiltAxis, math.rad(lean)) * CFrame.Angles(0, -legs, 0)
		return hips, CFrame.Angles(0, legs, 0) -- chest stays facing forward
	end

	record.reversed = false
	return CFrame.identity, CFrame.identity
end

-- Works out what other players are doing from the animations they are playing
local function remoteMode(otherHumanoid, otherRoot)
	local otherAnimator = otherHumanoid:FindFirstChildOfClass("Animator")
	if not otherAnimator then
		return nil
	end
	local sitting, falling = false, false
	for _, track in otherAnimator:GetPlayingAnimationTracks() do
		local id = track.Animation and string.match(track.Animation.AnimationId, "%d+$")
		if id == IDS.slidePose then
			sitting = true
		elseif id == IDS.diveFall then
			falling = true
		end
	end
	if not sitting then
		return nil
	elseif falling then
		return "dive"
	end
	local v = otherRoot.AssemblyLinearVelocity
	return if Vector3.new(v.X, 0, v.Z).Magnitude > 5 then "slide" else nil
end

local function poseStep(dt)
	local alpha = 1 - math.exp(-14 * dt)
	for _, other in Players:GetPlayers() do
		local model = other.Character
		local otherHumanoid = model and model:FindFirstChildOfClass("Humanoid")
		local otherRoot = model and model:FindFirstChild("HumanoidRootPart")
		if not (otherHumanoid and otherRoot) or otherHumanoid.Health <= 0 then
			continue
		end
		if otherHumanoid.RigType ~= Enum.HumanoidRigType.R15 then
			continue
		end

		local record = getRecord(model)
		local hips, waist = CFrame.identity, CFrame.identity

		if not otherHumanoid.SeatPart and not BUSY[otherHumanoid:GetState()] then
			local mode, grounded, landed
			if model == character then
				if action == "slide" then
					mode = "slide"
				elseif action then
					mode = "dive"
				end
				grounded = GROUNDED[otherHumanoid:GetState()]
				landed = action == "land"
			else
				mode = remoteMode(otherHumanoid, otherRoot)
				local rise = math.abs(otherRoot.AssemblyLinearVelocity.Y)
				grounded = rise < 6
				landed = rise < 2
			end
			hips, waist = targetPose(record, otherRoot, mode, grounded, otherHumanoid.HipHeight * 0.75, landed)
		end

		record.root = record.root:Lerp(hips, alpha)
		record.waist = record.waist:Lerp(waist, alpha)
		applyOffset(record, findJoint(model, "LowerTorso", "Root"), record.root)
		applyOffset(record, findJoint(model, "UpperTorso", "Waist"), record.waist)
	end
end

---------------------------------------------------------------- SPRINT / SLIDE / DIVE
local function wantsSprint()
	if sprintToggle then
		return true
	end
	if UserInputService:GetFocusedTextBox() then
		return false
	end
	return UserInputService:IsKeyDown(Enum.KeyCode.LeftShift)
end

local function endAction()
	if action == "dive" or action == "land" then
		humanoid:SetStateEnabled(State.Jumping, jumpWasEnabled)
	end
	action = nil
	readyAt = os.clock() + CONFIG.Cooldown
end

local function startSlide()
	local dir = humanoid.MoveDirection
	if action or os.clock() < readyAt or humanoid.Health <= 0 then
		return
	end
	if not GROUNDED[humanoid:GetState()] or not wantsSprint() or dir.Magnitude < 0.1 then
		return
	end
	stopEmote()
	action, actionStart, actionDir, airTime = "slide", os.clock(), dir.Unit, 0
end

local function startDive()
	local dir = humanoid.MoveDirection
	if action == "dive" or action == "land" or (not action and os.clock() < readyAt) then
		return
	end
	if humanoid.Health <= 0 or BUSY[humanoid:GetState()] or dir.Magnitude < 0.1 then
		return
	end
	stopEmote()
	action, actionStart, actionDir = "dive", os.clock(), dir.Unit
	jumpWasEnabled = humanoid:GetStateEnabled(State.Jumping)
	humanoid:SetStateEnabled(State.Jumping, false)
	humanoid:ChangeState(State.Freefall)
	root.AssemblyLinearVelocity = actionDir * CONFIG.DiveSpeed + Vector3.new(0, CONFIG.DiveUp, 0)
end

local function bindButton(name, title, callback, ...)
	ContextActionService:BindAction(name, function(_, inputState)
		if inputState == Enum.UserInputState.Begin then
			callback()
		end
		return Enum.ContextActionResult.Sink -- stops gamepad R3 also zooming the camera
	end, true, ...)
	ContextActionService:SetTitle(name, title)
end

bindButton("OmniSprint", "Sprint", function()
	sprintToggle = not sprintToggle
end, Enum.KeyCode.ButtonL3)
bindButton("OmniSlide", "Slide", startSlide, Enum.KeyCode.C, Enum.KeyCode.ButtonB)
-- bindButton("OmniDive", "Dive", startDive, Enum.KeyCode.V, Enum.KeyCode.ButtonR3)

---------------------------------------------------------------- FACE THE CAMERA
local attachment = Instance.new("Attachment")
attachment.Name = "OmniFacing"
attachment.Parent = root

local align = Instance.new("AlignOrientation")
align.Mode = Enum.OrientationAlignmentMode.OneAttachment
align.Attachment0 = attachment
align.RigidityEnabled = true
align.Enabled = false
align.Parent = root

---------------------------------------------------------------- TOOLS
local holdingTool = false

local function updateTools()
	local tool = character:FindFirstChildOfClass("Tool")
	local holding = tool ~= nil and tool:FindFirstChild("Handle") ~= nil

	if holding ~= holdingTool then
		holdingTool = holding
		if holding then
			getTrack("toolnone"):Play(0.1)
		else
			for _, name in { "toolnone", "toolslash", "toollunge" } do
				if tracks[name] then
					tracks[name]:Stop(0.1)
				end
			end
		end
	end

	-- classic sword tools ask for swings with a "toolanim" StringValue
	local request = holding and tool:FindFirstChild("toolanim")
	if request and request:IsA("StringValue") then
		if request.Value == "Slash" then
			getTrack("toolslash"):Play(0)
		elseif request.Value == "Lunge" then
			getTrack("toollunge"):Play(0)
		end
		request:Destroy()
	end
end

---------------------------------------------------------------- MAIN LOOP
local function update(dt)
	local camera = workspace.CurrentCamera
	local alpha = 1 - math.exp(-10 * dt)

	if humanoid.Health <= 0 then
		setState(nil, 0.1)
		stopEmote()
		align.Enabled = false
		camera.FieldOfView += (CONFIG.FOV - camera.FieldOfView) * alpha
		return
	end

	local now = os.clock()
	local humanoidState = humanoid:GetState()
	local grounded = GROUNDED[humanoidState]
	local moving = humanoid.MoveDirection.Magnitude > 0.1
	if wasMoving and not moving then
		sprintToggle = false
	end
	wasMoving = moving
	local sprinting = wantsSprint()

	-- movement
	local walkSpeed = if sprinting then CONFIG.SprintSpeed else CONFIG.WalkSpeed
	if action then
		local t = now - actionStart
		if BUSY[humanoidState] then
			endAction()
		elseif action == "slide" then
			airTime = if grounded then 0 else airTime + dt
			if t >= CONFIG.SlideTime or airTime > 0.15 then
				endAction()
			else
				walkSpeed = CONFIG.SlideSpeed + (CONFIG.SprintSpeed - CONFIG.SlideSpeed) * (t / CONFIG.SlideTime)
				humanoid:Move(actionDir)
			end
		elseif action == "dive" then
			walkSpeed = CONFIG.DiveSpeed
			humanoid:Move(actionDir)
			if (t > 0.2 and humanoid.FloorMaterial ~= Enum.Material.Air) or t > 1.5 then
				action, actionStart = "land", now
			end
		elseif action == "land" then
			walkSpeed = 6
			if t > 0.35 then
				endAction()
			end
		end
	end
	humanoid.WalkSpeed = walkSpeed

	-- pick the animation
	local velocity = root.AssemblyLinearVelocity
	local speed = Vector3.new(velocity.X, 0, velocity.Z).Magnitude
	local heightScale = math.max(humanoid.HipHeight / 2, 0.2)
	local wanted, fade = "idle", 0.2

	if action == "slide" then
		wanted, fade = "slide", 0.1
	elseif action then
		wanted, fade = "dive", 0.1
	elseif humanoidState == State.Seated then
		wanted = "sit"
	elseif humanoidState == State.Climbing then
		wanted, fade = "climb", 0.1
	elseif humanoidState == State.Swimming then
		wanted, fade = if velocity.Magnitude > 2 then "swim" else "swimidle", 0.3
	elseif humanoidState == State.Jumping or humanoidState == State.Freefall then
		wanted = if now < jumpUntil then "jump" else "fall"
		fade = 0.15
	elseif moving and speed > 0.75 * heightScale then
		wanted = "move"
	end

	if emoteTrack then
		if wanted == "idle" and emoteTrack.IsPlaying then
			wanted = "emote"
		else
			stopEmote()
		end
	end
	setState(wanted, fade)

	if wanted == "move" then
		-- blend walk into run, and play backwards when backpedaling
		local x = speed / 16 * 1.25 / heightScale
		local walkWeight, runWeight, rate = 0.0001, 0.0001, 1
		if x <= 0.5 then
			walkWeight, rate = 1, x / 0.5
		elseif x < 1 then
			runWeight = (x - 0.5) / 0.5
			walkWeight = 1 - runWeight
		else
			runWeight, rate = 1, x
		end
		if getRecord(character).reversed then
			rate = -rate
		end
		getTrack("walk"):AdjustWeight(walkWeight)
		getTrack("run"):AdjustWeight(runWeight)
		setSpeed(rate, "walk", "run")
	elseif wanted == "climb" then
		setSpeed(velocity.Y / (5 * heightScale), "climb")
	elseif wanted == "swim" then
		setSpeed(velocity.Magnitude / (10 * heightScale), "swim")
	end

	updateTools()

	-- camera
	local fov = CONFIG.FOV
	local cameraDrop = 0
	if action == "slide" then
		fov, cameraDrop = CONFIG.SlideFOV, humanoid.HipHeight * 0.7
	elseif action then
		fov, cameraDrop = CONFIG.DiveFOV, humanoid.HipHeight * 0.7
	elseif sprinting and moving then
		fov = CONFIG.SprintFOV
	end
	camera.FieldOfView += (fov - camera.FieldOfView) * alpha
	humanoid.CameraOffset = humanoid.CameraOffset:Lerp(Vector3.new(0, -cameraDrop, 0), alpha)

	-- facing
	local face = CONFIG.FaceCamera and camera.CameraType == Enum.CameraType.Custom and not BUSY[humanoidState]
	if face then
		local forward = Vector3.yAxis:Cross(camera.CFrame.RightVector)
		if forward.Magnitude > 0.01 then
			align.CFrame = CFrame.lookAt(Vector3.zero, forward)
		end
	end
	align.Enabled = face
	humanoid.AutoRotate = not face
end

---------------------------------------------------------------- EMOTES
local emoteFunction = script:FindFirstChild("PlayEmote")
if not emoteFunction then
	emoteFunction = Instance.new("BindableFunction")
	emoteFunction.Name = "PlayEmote"
	emoteFunction.Parent = script
end

emoteFunction.OnInvoke = function(emote)
	if action or humanoid.MoveDirection.Magnitude > 0.1 or not GROUNDED[humanoid:GetState()] then
		return false
	end
	local track
	if type(emote) == "string" and EMOTES[emote] then
		track = getTrack(emote)
	elseif typeof(emote) == "Instance" and emote:IsA("Animation") then
		track = animator:LoadAnimation(emote)
	else
		return false
	end
	stopEmote()
	setState("emote", 0.1)
	emoteTrack = track
	track:Play(0.1)
	return true, track
end

---------------------------------------------------------------- START + CLEANUP (respawning)
local cleanedUp = false

local function cleanup()
	if cleanedUp then
		return
	end
	cleanedUp = true
	for _, connection in connections do
		connection:Disconnect()
	end
	RunService:UnbindFromRenderStep("OmniMove")
	for _, name in { "OmniSprint", "OmniSlide", "OmniDive" } do
		ContextActionService:UnbindAction(name)
	end
	if workspace.CurrentCamera then
		workspace.CurrentCamera.FieldOfView = CONFIG.FOV
	end
end

table.insert(connections, humanoid.StateChanged:Connect(function(_, new)
	if new == State.Jumping then
		jumpUntil = os.clock() + 0.31
		if action == "slide" then
			endAction() -- jumping cancels a slide
		end
	end
end))
table.insert(connections, player.CharacterRemoving:Connect(function(removed)
	if removed == character then
		cleanup()
	end
end))
script.Destroying:Connect(cleanup)

-- runs right after Roblox reads your input, so slides and dives can override it
RunService:BindToRenderStep("OmniMove", Enum.RenderPriority.Input.Value + 1, update)

local fixedSimulation = false
pcall(function()
	fixedSimulation = workspace.UseFixedSimulation
end)
if fixedSimulation then
	table.insert(connections, RunService:BindToSimulation(poseStep, Enum.StepFrequency.Hz60))
else
	table.insert(connections, RunService.PreSimulation:Connect(poseStep))
end

setState("idle", 0.1)