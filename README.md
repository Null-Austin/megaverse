# megaverse

## running it
```
npm install
npm run watch      # compiles src -> out
rojo serve         # second terminal, then connect from studio
```
Open `Megaverse_dev.rbxl` from this zip (it has the map in it). `rojo build` on its own makes an empty place with no map.

## testing alone
Admin panel -> Start Round. Leave Killer empty to play a survivor, or tick yourself to play DemoBot.

## controls
| | pc | controller |
|---|---|---|
| abilities (killer) | M1 Q E R | R2 X Y R1 |
| abilities (survivor) | Q E R | X Y R1 |
| slide / ground slam (killer, in the air) | C | B |

## where stuff is
- `src/shared/game/characters.ts` names, hp, speed, cooldowns
- `src/shared/game/settings.ts` round timers, music ids (all blank right now)
- `src/server/game/kits/` what each ability does. slot order matches characters.ts

## adding a map
A Model in `ServerStorage.Maps` with folders `Spawns` (parts named Survivor / Killer), `Tokens`, `ExitDoors`, `ExitZones`. If there's more than one it picks randomly.

## character models
`StarterPlayer.CharacterRigs.<DemoBot|Haylo|Bacon>` - full R15 rigs, edit them in studio. keep the names of the limbs and motors.
they only live in the place file, not in rojo. without them you get your avatar painted over instead.

## admin
F3, /admin, or the admin button (top right). tabs: players, game, round, silly.
new silly stuff is in `src/server/admin/commands/silly.ts`. also go click the cheese.
