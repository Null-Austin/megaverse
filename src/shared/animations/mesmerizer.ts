
import { Debris, Lighting, Players, ReplicatedStorage, RunService, TweenService, Workspace } from "@rbxts/services";
import type { Emote } from "shared/lib/emote-types";

// Both sides load this file. The server runs onStart/onEnd (bottom);
// each client draws the visuals (runClient).

const SKY_SECONDS = 10; // how long the sky takes to become space
const EXIT_SECONDS = 2.5; // how long the rocks take to sink back
const GLOW_A = Color3.fromRGB(150, 70, 255);
const GLOW_B = Color3.fromRGB(80, 220, 255);
const BLACK = new Color3(0, 0, 0);

const localPlayer = Players.LocalPlayer;
const rng = new Random();

const clamp01 = (x: number) => math.clamp(x, 0, 1);
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
// Shoots past the target a little, then settles
const erupt = (x: number) => {
  const t = clamp01(x) - 1;
  return 1 + 2.70158 * t * t * t + 1.70158 * t * t;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function makePart(parent: Instance, size: Vector3, color: Color3, material: Enum.Material) {
  const part = new Instance("Part");
  part.Anchored = true;
  part.CanCollide = false;
  part.CanTouch = false;
  part.CanQuery = false;
  part.CastShadow = false;
  part.Size = size;
  part.Color = color;
  part.Material = material;
  part.Parent = parent;
  return part;
}

// ---------- The ground show (one per performer) ----------

interface Show {
  floor: Vector3;
  endedAt?: number;
  update: (now: number) => number | undefined; // camera shake, or undefined when finished
}

function findGround(position: Vector3, fallbackY: number) {
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  const characters: Instance[] = [];
  for (const other of Players.GetPlayers()) {
    if (other.Character) characters.push(other.Character);
  }
  params.FilterDescendantsInstances = characters;

  const hit = Workspace.Raycast(position.add(new Vector3(0, 6, 0)), new Vector3(0, -30, 0), params);
  if (!hit) {
    return { y: fallbackY, color: Color3.fromRGB(90, 85, 80), material: Enum.Material.Slate as Enum.Material };
  }

  const isTerrain = hit.Instance === Workspace.Terrain;
  const color = isTerrain ? Workspace.Terrain.GetMaterialColor(hit.Material) : hit.Instance.Color;
  let material = hit.Material;
  if (
    material === Enum.Material.Neon ||
    material === Enum.Material.ForceField ||
    material === Enum.Material.Glass
  ) {
    material = Enum.Material.Slate;
  }
  return { y: hit.Position.Y, color, material };
}

function createShow(character: Model): Show | undefined {
  const root = character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
  if (!root) return;

  const fallbackY = root.Position.Y - 3;
  const center = findGround(root.Position, fallbackY);
  const floor = new Vector3(root.Position.X, center.y, root.Position.Z);
  const startedAt = os.clock();

  const folder = new Instance("Folder");
  folder.Name = "MesmerizerEffects";
  folder.Parent = Workspace;

  // Rocks that burst out of the ground, ring by ring
  const rocks: Array<{ part: Part; rest: CFrame; delay: number; depth: number }> = [];
  const dusts: Array<{ emitter: ParticleEmitter; delay: number; done: boolean }> = [];
  const rings = [
    { count: 9, radius: 7, height: 3, delay: 1.3 },
    { count: 12, radius: 12, height: 6, delay: 1.9 },
    { count: 10, radius: 20, height: 12, delay: 2.7 },
  ];

  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const angle = (i / ring.count) * math.pi * 2 + rng.NextNumber(-0.2, 0.2);
      const radius = ring.radius + rng.NextNumber(-1.5, 1.5);
      const spot = floor.add(new Vector3(-math.sin(angle) * radius, 0, -math.cos(angle) * radius));
      const ground = findGround(spot, floor.Y);
      const height = ring.height * rng.NextNumber(0.7, 1.3);
      const delay = ring.delay + rng.NextNumber(0, 0.35);
      const color = ground.color.Lerp(BLACK, 0.3);

      // Leaning away from the performer
      const base = new CFrame(spot.X, ground.y, spot.Z)
        .mul(CFrame.Angles(0, angle, 0))
        .mul(CFrame.Angles(-rng.NextNumber(0.2, 0.55), 0, rng.NextNumber(-0.15, 0.15)));

      // Three overlapping chunks make one jagged rock
      for (let chunk = 0; chunk < 3; chunk++) {
        const scale = chunk === 0 ? 1 : rng.NextNumber(0.45, 0.7);
        const size = new Vector3(height * 0.45, height, height * 0.4).mul(scale);
        const side = chunk === 0 ? 0 : chunk === 1 ? -1 : 1;
        const rest = base
          .mul(new CFrame(side * height * 0.28, height * 0.3 * scale, rng.NextNumber(-0.5, 0.5)))
          .mul(CFrame.Angles(rng.NextNumber(-0.25, 0.25), rng.NextNumber(0, math.pi), side * -0.35));

        const part = makePart(folder, size, color, ground.material);
        part.CastShadow = true;
        part.Transparency = 1;
        part.CFrame = rest;
        rocks.push({ part, rest, delay, depth: height + 3 });
      }

      const anchor = makePart(folder, new Vector3(1, 0.2, 1), color, Enum.Material.SmoothPlastic);
      anchor.Transparency = 1;
      anchor.Position = new Vector3(spot.X, ground.y, spot.Z);

      const emitter = new Instance("ParticleEmitter");
      emitter.Enabled = false;
      emitter.Texture = "rbxasset://textures/particles/smoke_main.dds";
      emitter.Color = new ColorSequence(ground.color);
      emitter.Size = new NumberSequence(height * 0.3, height * 0.9);
      emitter.Transparency = new NumberSequence(0.4, 1);
      emitter.Lifetime = new NumberRange(1.5, 2.5);
      emitter.Speed = new NumberRange(5, 12);
      emitter.SpreadAngle = new Vector2(60, 60);
      emitter.Drag = 3;
      emitter.Parent = anchor;
      dusts.push({ emitter, delay, done: false });
    }
  }

  // Glowing cracks that spread across the floor
  const cracks: Array<{ part: Part; from: Vector3; to: Vector3; delay: number; tint: number }> = [];
  for (let i = 0; i < 10; i++) {
    let angle = (i / 10) * math.pi * 2;
    let from = floor.add(new Vector3(0, 0.08, 0));
    for (let segment = 0; segment < 5; segment++) {
      angle += rng.NextNumber(-0.45, 0.45);
      const length = rng.NextNumber(3, 5);
      const to = from.add(new Vector3(math.sin(angle) * length, 0, math.cos(angle) * length));
      const part = makePart(
        folder,
        new Vector3(0.55 - segment * 0.09, 0.1, 0.1),
        GLOW_A,
        Enum.Material.Neon,
      );
      part.Transparency = 1;
      cracks.push({ part, from, to, delay: segment * 0.25, tint: segment / 4 });
      from = to;
    }
  }

  // Pebbles that lose gravity and drift upward
  const floaters: Array<{
    part: Part;
    angle: number;
    radius: number;
    height: number;
    delay: number;
    speed: number;
    spin: number;
  }> = [];
  for (let i = 0; i < 60; i++) {
    const size = new Vector3(rng.NextNumber(0.4, 1.8), rng.NextNumber(0.4, 1.4), rng.NextNumber(0.4, 1.6));
    const part = makePart(folder, size, center.color.Lerp(BLACK, 0.3), center.material);
    part.Transparency = 1;
    floaters.push({
      part,
      angle: rng.NextNumber(0, math.pi * 2),
      radius: rng.NextNumber(5, 26),
      height: rng.NextNumber(3, 20),
      delay: rng.NextNumber(2, 7),
      speed: rng.NextNumber(0.05, 0.2),
      spin: rng.NextNumber(-0.8, 0.8),
    });
  }

  const wave = makePart(folder, new Vector3(0.2, 1, 1), GLOW_B, Enum.Material.Neon);
  wave.Shape = Enum.PartType.Cylinder;
  wave.Transparency = 1;
  wave.CFrame = new CFrame(floor.add(new Vector3(0, 0.3, 0))).mul(CFrame.Angles(0, 0, math.pi / 2));

  const core = makePart(folder, new Vector3(1, 1, 1), GLOW_A, Enum.Material.Neon);
  core.Transparency = 1;
  core.Position = floor.add(new Vector3(0, 2, 0));
  const light = new Instance("PointLight");
  light.Color = GLOW_A;
  light.Range = 45;
  light.Brightness = 0;
  light.Parent = core;

  let loudness = 0;

  const show: Show = {
    floor,
    update: (now) => {
      const age = now - startedAt;
      const sink = show.endedAt !== undefined ? smooth((now - show.endedAt) / EXIT_SECONDS) : 0;
      if (sink >= 1) {
        folder.Destroy();
        return undefined;
      }
      // Stop building up once the emote has ended
      const built = show.endedAt !== undefined ? show.endedAt - startedAt : age;

      const song = root.FindFirstChild("MesmerizerSong") as Sound | undefined;
      const target = song ? clamp01(song.PlaybackLoudness / 400) : 0;
      loudness = lerp(loudness, target, 0.12);

      for (const rock of rocks) {
        const progress = erupt((built - rock.delay) / 0.9);
        const below = rock.depth * (1 - progress * (1 - sink));
        rock.part.Transparency = built > rock.delay ? 0 : 1;
        rock.part.CFrame = rock.rest.sub(new Vector3(0, below, 0));
      }

      for (const dust of dusts) {
        if (!dust.done && built > dust.delay) {
          dust.done = true;
          dust.emitter.Emit(12);
        }
      }

      for (const crack of cracks) {
        const grown = clamp01((built - crack.delay) / 0.25);
        if (grown <= 0) continue;
        const tip = crack.from.Lerp(crack.to, grown);
        const middle = crack.from.Lerp(tip, 0.5);
        crack.part.Size = new Vector3(crack.part.Size.X, 0.1, tip.sub(crack.from).Magnitude);
        crack.part.CFrame = CFrame.lookAt(middle, crack.to);
        crack.part.Color = GLOW_A.Lerp(GLOW_B, clamp01(crack.tint * 0.5 + loudness * 0.7));
        crack.part.Transparency = sink;
      }

      for (const floater of floaters) {
        const lift = smooth((built - floater.delay) / 6) * (1 - sink);
        const angle = floater.angle + age * floater.speed;
        const bob = math.sin(age * 1.3 + floater.angle * 3) * 0.6;
        const position = floor.add(
          new Vector3(
            math.cos(angle) * floater.radius,
            (floater.height + bob) * lift,
            math.sin(angle) * floater.radius,
          ),
        );
        floater.part.CFrame = new CFrame(position).mul(
          CFrame.Angles(age * floater.spin, age * floater.spin * 0.6, floater.angle),
        );
        floater.part.Transparency = built > floater.delay ? sink : 1;
      }

      const blast = clamp01((age - 1.3) / 1.4);
      const spread = 1 - (1 - blast) ** 4;
      wave.Size = new Vector3(0.2, 4 + spread * 110, 4 + spread * 110);
      wave.Transparency = blast > 0 && blast < 1 ? 0.35 + 0.65 * blast : 1;

      light.Brightness = smooth(built / 2) * (2 + loudness * 5) * (1 - sink);

      // Rumble that builds up, then one big hit as the rocks break through
      const rumble = age < 1.3 ? smooth(age / 1.3) * 0.2 : math.max(0, 0.9 - (age - 1.3) * 0.45);
      return math.max(rumble, loudness * 0.06) * (1 - sink);
    },
  };
  return show;
}

// ---------- The sky (shared by all performers) ----------

interface SavedSky {
  clockTime: number;
  brightness: number;
  ambient: Color3;
  outdoorAmbient: Color3;
  fogStart: number;
  fogEnd: number;
  atmosphere?: Atmosphere;
  density: number;
  haze: number;
  glare: number;
}

let saved: SavedSky | undefined;
let spaceAmount = 0;
let spaceFolder: Folder | undefined;
let grade: ColorCorrectionEffect | undefined;
let bloom: BloomEffect | undefined;
let skyParts: Array<{ part: Part; visible: number }> = [];
let meteors: Array<{ part: Part; from: Vector3; velocity: Vector3; born: number }> = [];
let nextMeteor = 0;
let skyCenter = new Vector3();

function buildSpace(center: Vector3) {
  saved = {
    clockTime: Lighting.ClockTime,
    brightness: Lighting.Brightness,
    ambient: Lighting.Ambient,
    outdoorAmbient: Lighting.OutdoorAmbient,
    fogStart: Lighting.FogStart,
    fogEnd: Lighting.FogEnd,
    atmosphere: Lighting.FindFirstChildOfClass("Atmosphere"),
    density: 0,
    haze: 0,
    glare: 0,
  };
  if (saved.atmosphere) {
    saved.density = saved.atmosphere.Density;
    saved.haze = saved.atmosphere.Haze;
    saved.glare = saved.atmosphere.Glare;
  }

  skyCenter = center;
  spaceFolder = new Instance("Folder");
  spaceFolder.Name = "MesmerizerSpace";
  spaceFolder.Parent = Workspace;

  grade = new Instance("ColorCorrectionEffect");
  grade.Parent = Lighting;
  bloom = new Instance("BloomEffect");
  bloom.Intensity = 0;
  bloom.Threshold = 1.4;
  bloom.Parent = Lighting;

  // Stars
  for (let i = 0; i < 220; i++) {
    const around = rng.NextNumber(0, math.pi * 2);
    const up = rng.NextNumber(0.08, 1.45);
    const direction = new Vector3(math.cos(around) * math.cos(up), math.sin(up), math.sin(around) * math.cos(up));
    const size = rng.NextNumber(0.8, 2.6);
    const color = Color3.fromRGB(255, 255, 255).Lerp(GLOW_B, rng.NextNumber(0, 0.6));
    const star = makePart(spaceFolder, new Vector3(size, size, size), color, Enum.Material.Neon);
    star.Shape = Enum.PartType.Ball;
    star.Position = center.add(direction.mul(rng.NextNumber(600, 900)));
    star.Transparency = 1;
    skyParts.push({ part: star, visible: 1 });
  }

  // A ringed planet
  const planetAt = center.add(new Vector3(260, 300, -620));
  const planet = makePart(spaceFolder, new Vector3(190, 190, 190), Color3.fromRGB(70, 40, 130), Enum.Material.Neon);
  planet.Shape = Enum.PartType.Ball;
  planet.Position = planetAt;
  planet.Transparency = 1;
  skyParts.push({ part: planet, visible: 0.9 });

  const halo = makePart(spaceFolder, new Vector3(1, 340, 340), GLOW_B, Enum.Material.Neon);
  halo.Shape = Enum.PartType.Cylinder;
  halo.CFrame = new CFrame(planetAt).mul(CFrame.Angles(0.35, 0.5, 1.25));
  halo.Transparency = 1;
  skyParts.push({ part: halo, visible: 0.2 });
}

function spawnMeteor(now: number) {
  if (!spaceFolder) return;
  const from = skyCenter.add(new Vector3(rng.NextNumber(-400, 400), rng.NextNumber(250, 420), rng.NextNumber(-400, 400)));
  const velocity = new Vector3(rng.NextNumber(-260, 260), rng.NextNumber(-90, -40), rng.NextNumber(-260, 260));
  const part = makePart(spaceFolder, new Vector3(1.2, 1.2, 1.2), new Color3(1, 1, 1), Enum.Material.Neon);
  part.Shape = Enum.PartType.Ball;
  part.Position = from;

  const top = new Instance("Attachment");
  top.Position = new Vector3(0, 0.8, 0);
  top.Parent = part;
  const bottom = new Instance("Attachment");
  bottom.Position = new Vector3(0, -0.8, 0);
  bottom.Parent = part;

  const trail = new Instance("Trail");
  trail.Attachment0 = top;
  trail.Attachment1 = bottom;
  trail.Color = new ColorSequence(GLOW_B, GLOW_A);
  trail.Transparency = new NumberSequence(0, 1);
  trail.Lifetime = 0.5;
  trail.LightEmission = 1;
  trail.FaceCamera = true;
  trail.Parent = part;

  meteors.push({ part, from, velocity, born: now });
}

function updateSky(dt: number, now: number) {
  if (!saved) return;
  const k = smooth(spaceAmount);
  const night = saved.clockTime < 12 ? 0 : 24;

  Lighting.ClockTime = lerp(saved.clockTime, night, k);
  Lighting.Brightness = lerp(saved.brightness, 1, k);
  Lighting.Ambient = saved.ambient.Lerp(Color3.fromRGB(60, 45, 100), k);
  Lighting.OutdoorAmbient = saved.outdoorAmbient.Lerp(Color3.fromRGB(75, 60, 120), k);
  Lighting.FogStart = lerp(saved.fogStart, 1000, k);
  Lighting.FogEnd = lerp(saved.fogEnd, 100000, k);
  if (saved.atmosphere) {
    saved.atmosphere.Density = lerp(saved.density, 0, k);
    saved.atmosphere.Haze = lerp(saved.haze, 0, k);
    saved.atmosphere.Glare = lerp(saved.glare, 0, k);
  }
  if (grade) {
    grade.TintColor = new Color3(1, 1, 1).Lerp(Color3.fromRGB(205, 195, 255), k);
    grade.Contrast = 0.18 * k;
    grade.Saturation = 0.2 * k;
  }
  if (bloom) {
    bloom.Intensity = 0.9 * k;
    bloom.Size = 24 + 20 * k;
  }

  // Stars and planet fade in during the second half
  const fade = smooth((spaceAmount - 0.4) / 0.6);
  for (const item of skyParts) item.part.Transparency = 1 - item.visible * fade;

  if (spaceAmount > 0.8 && now > nextMeteor) {
    nextMeteor = now + rng.NextNumber(0.6, 2);
    spawnMeteor(now);
  }
  meteors = meteors.filter((meteor) => {
    const age = now - meteor.born;
    if (age > 2) {
      meteor.part.Destroy();
      return false;
    }
    meteor.part.Position = meteor.from.add(meteor.velocity.mul(age));
    meteor.part.Transparency = smooth((age - 1.4) / 0.6);
    return true;
  });
}

function removeSpace() {
  spaceFolder?.Destroy();
  grade?.Destroy();
  bloom?.Destroy();
  spaceFolder = undefined;
  grade = undefined;
  bloom = undefined;
  saved = undefined;
  skyParts = [];
  meteors = [];
}

// ---------- Client: watch for shows ----------


const groundShows = new Map<Instance, Show>();
let shaking = false;

function addShow(marker: Instance) {
  if (marker.Name !== "MesmerizerShow" || !marker.IsA("ObjectValue")) return;
  const character = marker.Value;
  if (!character || !character.IsA("Model")) return;

  const show = createShow(character);
  if (!show) return;
  groundShows.set(marker, show);
  if (!saved) buildSpace(show.floor);
}

function runClient() {
  ReplicatedStorage.ChildAdded.Connect(addShow);
  ReplicatedStorage.ChildRemoved.Connect((marker) => {
    const show = groundShows.get(marker);
    if (show) show.endedAt = os.clock();
  });
  for (const child of ReplicatedStorage.GetChildren()) addShow(child);

  RunService.RenderStepped.Connect((dt) => {
    const now = os.clock();
    const humanoid = localPlayer.Character?.FindFirstChildOfClass("Humanoid");
    const root = localPlayer.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;

    let playing = false;
    let shake = 0;
    for (const [marker, show] of groundShows) {
      if (show.endedAt === undefined) playing = true;
      const strength = show.update(now);
      if (strength === undefined) {
        groundShows.delete(marker);
      } else if (root && root.Position.sub(show.floor).Magnitude < 80) {
        shake = math.max(shake, strength);
      }
    }

    spaceAmount = clamp01(spaceAmount + (playing ? dt : -dt * 2) / SKY_SECONDS);
    updateSky(dt, now);
    if (!playing && spaceAmount === 0) removeSpace(); // original sky is back

    if (humanoid && (shake > 0.005 || shaking)) {
      shaking = shake > 0.005;
      humanoid.CameraOffset = shaking
        ? new Vector3(math.noise(now * 17, 0.5), math.noise(0.5, now * 17), 0).mul(shake * 1.6)
        : new Vector3();
    }
  });
}

// ---------- Server: start and stop ----------

const shows = new Map<Player, { song: Sound; marker: ObjectValue }>();

function endShow(player: Player) {
  const show = shows.get(player);
  if (!show) return;
  shows.delete(player);

  show.marker.Destroy();
  TweenService.Create(show.song, new TweenInfo(2), { Volume: 0 }).Play();
  Debris.AddItem(show.song, 2.1);
}

if (RunService.IsClient()) runClient();

const emote: Emote = {
  id: "mesmerizer",
  price: 80,
  text: "Mesmerizer",
  animationId: "rbxassetid://88061279235432",
  order: 4,

  onStart: (player, character) => {
    endShow(player);

    const root = character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (!root) return;

    const song = new Instance("Sound");
    song.Name = "MesmerizerSong";
    song.SoundId = "rbxassetid://106334146234143";
    song.Volume = 0.8;
    song.Looped = true;
    song.RollOffMinDistance = 20;
    song.RollOffMaxDistance = 150;
    song.Parent = root;
    song.Play();

    // Clients watch for this to appear and disappear
    const marker = new Instance("ObjectValue");
    marker.Name = "MesmerizerShow";
    marker.Value = character;
    marker.Parent = ReplicatedStorage;

    shows.set(player, { song, marker });
  },

  onEnd: (player) => endShow(player),
};

export = emote;