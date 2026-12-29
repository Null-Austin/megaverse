import { InsertService } from "@rbxts/services";
import { applySkin, getSkin, getSkinTemplate, type SkinDef } from "shared/game/skins";

/**
 * Full server-side cosmetic identity pipeline.
 * Applies:
 *   1. Color & material swaps (via shared `applySkin`)
 *   2. Classic Shirt / Pants / T-Shirt overrides
 *   3. Physical Studio templates from `Workspace.characters.<Char>.Skins.<SkinId>`
 *      (accessories, welded props, or custom replacement heads)
 *   4. Marketplace accessories via InsertService (graceful pcall fallback)
 *   5. Animation ID attributes consumed by Animate.client.ts
 *   6. Lightweight aura / trail VFX and sound metadata attributes
 */

function stripClothing(model: Model) {
  for (const child of model.GetChildren()) {
    if (child.IsA("Shirt") || child.IsA("Pants") || child.IsA("ShirtGraphic")) {
      child.Destroy();
    }
  }
}

function stripHairAccessories(model: Model) {
  for (const child of model.GetChildren()) {
    if (!child.IsA("Accessory")) continue;
    const isHair =
      child.AccessoryType === Enum.AccessoryType.Hair ||
      child.Name.lower().find("hair")[0] !== undefined;
    if (isHair) child.Destroy();
  }
}

function hideDefaultHead(model: Model) {
  const head = model.FindFirstChild("Head") as BasePart | undefined;
  if (!head) return;
  head.Transparency = 1;
  for (const desc of head.GetDescendants()) {
    if (desc.IsA("Decal")) desc.Transparency = 1;
    if (desc.IsA("SurfaceAppearance")) desc.Destroy();
  }
}

const R6_LIMB_FALLBACK: Record<string, string> = {
  UpperTorso: "Torso",
  LowerTorso: "Torso",
  RightHand: "Right Arm",
  RightLowerArm: "Right Arm",
  RightUpperArm: "Right Arm",
  LeftHand: "Left Arm",
  LeftLowerArm: "Left Arm",
  LeftUpperArm: "Left Arm",
  RightFoot: "Right Leg",
  RightLowerLeg: "Right Leg",
  RightUpperLeg: "Right Leg",
  LeftFoot: "Left Leg",
  LeftLowerLeg: "Left Leg",
  LeftUpperLeg: "Left Leg",
};

function resolveLimb(model: Model, preferred: string): BasePart | undefined {
  const direct = model.FindFirstChild(preferred);
  if (direct && direct.IsA("BasePart")) return direct;
  const fallback = R6_LIMB_FALLBACK[preferred];
  if (fallback) {
    const found = model.FindFirstChild(fallback);
    if (found && found.IsA("BasePart")) return found;
  }
  return undefined;
}

function weldPartToLimb(model: Model, template: Instance, limbName: string, offset?: [number, number, number]) {
  const limb = resolveLimb(model, limbName);
  if (!limb) return;

  const clone = template.Clone();
  const shift = offset ? new CFrame(offset[0], offset[1], offset[2]) : CFrame.identity;

  if (clone.IsA("BasePart")) {
    clone.CanCollide = false;
    clone.CanQuery = false;
    clone.Massless = true;
    clone.CFrame = limb.CFrame.mul(shift);
    const weld = new Instance("WeldConstraint");
    weld.Part0 = limb;
    weld.Part1 = clone;
    weld.Parent = clone;
    clone.Parent = model;
    return;
  }

  if (clone.IsA("Model")) {
    const primary = clone.PrimaryPart ?? clone.FindFirstChildWhichIsA("BasePart");
    if (!primary) {
      clone.Destroy();
      return;
    }
    for (const part of clone.GetDescendants()) {
      if (!part.IsA("BasePart")) continue;
      part.CanCollide = false;
      part.CanQuery = false;
      part.Massless = true;
      if (part !== primary) {
        const inner = new Instance("WeldConstraint");
        inner.Part0 = primary;
        inner.Part1 = part;
        inner.Parent = part;
      }
    }
    clone.PivotTo(limb.CFrame.mul(shift));
    const rootWeld = new Instance("WeldConstraint");
    rootWeld.Part0 = limb;
    rootWeld.Part1 = primary;
    rootWeld.Parent = primary;
    clone.Parent = model;
  }
}

function applyClothing(model: Model, skin: SkinDef) {
  if (!skin.clothing) return;
  stripClothing(model);

  if (skin.clothing.shirtId) {
    const shirt = new Instance("Shirt");
    shirt.Name = "SkinShirt";
    shirt.ShirtTemplate = skin.clothing.shirtId;
    shirt.Parent = model;
  }
  if (skin.clothing.pantsId) {
    const pants = new Instance("Pants");
    pants.Name = "SkinPants";
    pants.PantsTemplate = skin.clothing.pantsId;
    pants.Parent = model;
  }
  if (skin.clothing.shirtGraphicId) {
    const graphic = new Instance("ShirtGraphic");
    graphic.Name = "SkinGraphic";
    graphic.Graphic = skin.clothing.shirtGraphicId;
    graphic.Parent = model;
  }
}

function applyStudioTemplate(model: Model, skin: SkinDef) {
  const folder = getSkinTemplate(skin.character, skin.id);
  if (!folder) return;

  const humanoid = model.FindFirstChildOfClass("Humanoid");
  if (skin.replaceHead) hideDefaultHead(model);

  for (const child of folder.GetChildren()) {
    if (child.IsA("Accessory") && humanoid) {
      const acc = child.Clone();
      acc.SetAttribute("FromSkin", skin.id);
      humanoid.AddAccessory(acc);
    } else if (child.IsA("Shirt") || child.IsA("Pants") || child.IsA("ShirtGraphic")) {
      child.Clone().Parent = model;
    } else if (child.IsA("BasePart") || child.IsA("Model")) {
      const targetLimb = typeIs(child.GetAttribute("AttachTo"), "string")
        ? (child.GetAttribute("AttachTo") as string)
        : child.Name === "Head" || skin.replaceHead
          ? "Head"
          : "UpperTorso";
      weldPartToLimb(model, child, targetLimb);
    }
  }
}

function applyConfiguredAccessories(model: Model, skin: SkinDef) {
  if (!skin.accessories) return;
  const humanoid = model.FindFirstChildOfClass("Humanoid");

  for (const accSpec of skin.accessories) {
    if (accSpec.replaceHair) stripHairAccessories(model);

    if (accSpec.assetId && humanoid) {
      const [ok, container] = pcall(() => InsertService.LoadAsset(accSpec.assetId!));
      if (ok) {
        const asset = container.FindFirstChildOfClass("Accessory");
        if (asset) {
          asset.SetAttribute("FromSkin", skin.id);
          humanoid.AddAccessory(asset);
        }
        container.Destroy();
      } else {
        warn(`[cosmetics] Failed to load accessory ${accSpec.assetId} for skin ${skin.id}`);
      }
    }

    if (accSpec.templateName) {
      const folder = getSkinTemplate(skin.character, skin.id);
      const piece = folder?.FindFirstChild(accSpec.templateName);
      if (piece) {
        weldPartToLimb(model, piece, accSpec.limb ?? "UpperTorso", accSpec.offset);
      }
    }
  }
}

function applyEffects(model: Model, skin: SkinDef) {
  if (!skin.effects) return;
  const root = model.FindFirstChild("HumanoidRootPart") as BasePart | undefined;

  if (skin.effects.fxTag) {
    model.SetAttribute("SkinFx", skin.effects.fxTag);
  }
  if (skin.effects.footstepSoundId) {
    model.SetAttribute("SkinFootstepSound", skin.effects.footstepSoundId);
  }
  if (skin.effects.ambientSoundId && root) {
    const sound = new Instance("Sound");
    sound.Name = "SkinAmbient";
    sound.SoundId = skin.effects.ambientSoundId;
    sound.Looped = true;
    sound.Volume = 0.2;
    sound.RollOffMaxDistance = 30;
    sound.Parent = root;
    sound.Play();
  }
  if (skin.effects.trailColor && root) {
    const a0 = new Instance("Attachment");
    a0.Position = new Vector3(0, 1.1, 0);
    a0.Name = "SkinTrailTop";
    a0.Parent = root;

    const a1 = new Instance("Attachment");
    a1.Position = new Vector3(0, -1.1, 0);
    a1.Name = "SkinTrailBot";
    a1.Parent = root;

    const trail = new Instance("Trail");
    trail.Name = "SkinTrail";
    trail.Attachment0 = a0;
    trail.Attachment1 = a1;
    trail.Lifetime = 0.35;
    trail.Color = new ColorSequence(Color3.fromRGB(...skin.effects.trailColor));
    trail.Transparency = new NumberSequence([
      new NumberSequenceKeypoint(0, 0.45),
      new NumberSequenceKeypoint(1, 1),
    ]);
    trail.Parent = root;
  }
  if (skin.effects.auraColor) {
    const head = model.FindFirstChild("Head") as BasePart | undefined;
    if (head) {
      const light = new Instance("PointLight");
      light.Name = "SkinAuraLight";
      light.Color = Color3.fromRGB(...skin.effects.auraColor);
      light.Brightness = 0.65;
      light.Range = 9;
      light.Parent = head;
    }
  }
}

function applyAnimationAttributes(model: Model, skin: SkinDef) {
  if (!skin.animations) return;
  if (skin.animations.idle) model.SetAttribute("Anim_Idle", skin.animations.idle);
  if (skin.animations.walk) model.SetAttribute("Anim_Walk", skin.animations.walk);
  if (skin.animations.run) model.SetAttribute("Anim_Run", skin.animations.run);
  if (skin.animations.jump) model.SetAttribute("Anim_Jump", skin.animations.jump);
  if (skin.animations.fall) model.SetAttribute("Anim_Fall", skin.animations.fall);
}

/**
 * Full server entry point called right after a character spawns.
 */
export function applyCosmeticIdentity(model: Model, skinId: unknown) {
  const skin = getSkin(skinId);
  if (!skin) return;

  model.SetAttribute("SkinId", skin.id);
  applySkin(model, skin.id);
  applyClothing(model, skin);
  applyStudioTemplate(model, skin);
  applyConfiguredAccessories(model, skin);
  applyAnimationAttributes(model, skin);
  applyEffects(model, skin);
}
