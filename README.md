# megaverse

## running it
```
npm install
npm run watch      # compiles src -> out
rojo serve         # second terminal, then connect from studio
```
Open `build/build.rbxl` from this zip (it has the map in it). Older place files still hold the old map. `rojo build` on its own makes an empty place with no map.

## testing alone
Admin panel -> Start Round. Leave Killer empty to play a survivor, or tick yourself to play DemoBot.

## controls
| | pc | controller |
|---|---|---|
| abilities (killer) | M1 Q E R | R2 X Y R1 |
| abilities (survivor) | Q E R | X Y R1 |
| fix token / pick up | F | L1 |
| hold item 1 / 2 | 1 / 2 | dpad left / right |
| use / drop held item | M1 / G | R2 / L2 |
| slide / ground slam (killer, in the air) | C | B |
| emote wheel | B | dpad up |

## where stuff is
- `src/shared/game/characters.ts` names, hp, speed, cooldowns
- `src/shared/game/settings.ts` round timers, music ids (all blank right now)
- `src/server/game/kits/` what each ability does. slot order matches characters.ts

## adding a map
A Model in `ServerStorage.Maps` with folders `Spawns` (parts named Survivor / Killer), `Tokens`, `ExitDoors`, `ExitZones`, `ItemSpots`.
Put in more token parts than you need, 7 or 8 of them show up each round. If there's more than one it picks randomly.

## character models
`StarterPlayer.CharacterRigs.<DemoBot|Haylo|Bacon>` - full R15 rigs, edit them in studio. keep the names of the limbs and motors.
they only live in the place file, not in rojo. without them you get your avatar painted over instead.

## lobby
Nothing pops up by itself. Buttons are on the left.
- Inventory: which survivor / killer you play, their skins, and what's on your emote wheel
- Shop: skins and emotes, costs Player Points
- Settings: volumes and debug mode (also reachable mid round)

Skins are recolors, list is in `src/shared/game/skins.ts`. Emote prices are the `price` line in each file in `src/shared/animations/`
(jump and wackyyy are free). Characters are all free right now, give one a `price` in characters.ts to lock it.

## in a match
Items lie around the map (`src/shared/game/items.ts`). You can carry two. While you're holding one your abilities are off,
like the notes said. Die and you drop them.

Mega Tokens: press F, turn the tiles until power gets from the blue plug to the other side. Three boards per token,
friends can stack on the same one. Haylo gets smaller boards. Getting hit kicks you out.

## malice
Highest malice is the next killer. You get 2 a round as a survivor, 3 if you make it, and it drops to 1 when it's your turn.

## points and saving
50 for surviving/escaping, 10 for playing, +5 per token you help fix, +20 per kill as killer.
Saving is in `src/server/data/profile.ts`. In studio turn on Game Settings > Security > Enable Studio Access to API Services,
and publish the place once, or nothing saves.

## settings
`src/shared/game/options.ts`. add a row and the menu shows it, then read it with `optionValue(player, id)`.
Debug mode: white box is you on the server, blue is how far your swing reaches, red / yellow flashes are the real swing (hit / miss).

## if a round says "cancelled"
somebody didn't get a body. the reason is printed in the server output.

## admin
F3, /admin, or the admin button (top right). tabs: players, game, round, silly.
"data store" button at the top (developers only) edits anyone's points, malice, skins and emotes, or wipes them.
it can't see other servers, so don't edit someone who's playing somewhere else or their server will save over you.
new silly stuff is in `src/server/admin/commands/silly.ts`. also go click the cheese.
