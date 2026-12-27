# Layout
- `src/server/combat` fighting system (from hatmatty/AMS, MIT). `index.ts` is its only public face.
- `src/client/combat` hotbar, input, swing arrows
- `src/server/gameplay` poison, teams, spawner, death, emotes, nuke
- `src/server/admin` admin commands
- `assets/weapons` synced to `ServerStorage.Tools`

# Weapons
Weapons are ordinary Tools: admins hand them out with **Give Tool**, and holding one turns combat on.
**Combat System** restarts or disables it live.
A new weapon is a Tool (RequiresHandle off) with a `CombatType` attribute (Sword, Shield, Spear, Bow), the same
attach parts as the existing ones, and optional `MinDamage` / `MaxDamage`.

# Animations (required once)
Roblox only plays animations owned by the game's owner. Publish the saves in
`ServerStorage.CombatAnimationRig` and paste the ids into `src/shared/combat/config.ts`.
Weapons expect an R15 rig.
