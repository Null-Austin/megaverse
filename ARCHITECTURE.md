# Megaverse — Dynamic Architecture, Identity Skins & Community Guide

## 1. Adding or Replacing Characters (`Workspace.characters`)
Characters are resolved dynamically in this priority order:
1. `Workspace.characters.<CharacterId>` (primary — edit live in Studio)
2. `StarterPlayer.CharacterRigs.<CharacterId>` (migration fallback)
3. Built-in procedural `dress()` fallback

To add a brand-new character without touching code, place a `Model` (with a `Humanoid`) or `Folder` inside `Workspace.characters` named `<CharacterId>` and add attributes:
- `DisplayName` (string)
- `Side` (`"killer"` or `"survivor"`)
- `Quote`, `Style`, `Passive`, `Author` (string)
- `Stars` (1–5), `Price` (number), `Order` (number)
- `Health`, `WalkSpeed`, `SprintSpeed`, `Stamina` (number)
- `JumpType` (`"Normal" | "Light" | "Boost"`), `WallKickType`, `FallType`
- `AccentColor` (Color3)
- `TestingOnly` (bool) — hides from normal roster until enabled
- Optional `Abilities` subfolder with children carrying `Slot`, `DisplayName`, `Cooldown`, `Info`, `Cost`, `LmsOnly` attributes.

## 2. Identity-Transforming Skins (`Skins` v2)
Skins support far more than RGB recolors:
- `swap`: RGB palette swaps (legacy compatible)
- `clothing`: `shirtId`, `pantsId`, `shirtGraphicId`
- `accessories`: Marketplace `assetId` or Studio template pieces (with `replaceHair`)
- `materials`: per-limb `Enum.Material` and transparency overrides
- `replaceHead`: hides the default head and welds your custom head model from Studio
- `animations`: `idle`, `walk`, `run`, `jump`, `fall` attributes consumed by `Animate.client.ts`
- `effects`: `auraColor`, `trailColor`, `ambientSoundId`, `footstepSoundId`, `fxTag`

To author a physical skin entirely in Studio:
Create `Workspace.characters.<CharacterId>.Skins.<SkinId>` and drop in `Accessory`, `Shirt`, `Pants`, `BasePart`, or `Model` pieces (optional `AttachTo` string attribute naming the limb). Optional attributes on the skin folder: `DisplayName`, `Price`, `Rarity`, `Source`, `Subtitle`, `LoreNote`, `Creator`, `AccentColor`, `ReplaceHead`.

## 3. Moderation & Future First-Party Infrastructure
All moderation persistence flows through `ModerationBackendAdapter` (`src/shared/moderation/types.ts`).
- Today: `DataStoreService` with automatic in-memory fallback when Studio API access is off.
- Tomorrow: replace `createDefaultAdapter()` in `src/server/moderation/service.ts` with a first-party HTTP adapter using the exact same `appendCase`, `getHistory`, `appendAudit`, `saveReport`, `getReports`, `setBan`, `clearBan`, and `getBan` contract.
- Permissions live in `ROLE_PERMISSIONS` (`user`, `tester`, `moderator`, `admin`, `buddy`, `developer`).
