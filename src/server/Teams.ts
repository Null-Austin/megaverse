import { Teams } from "@rbxts/services";

print("Initializing Teams...")
let teams = {
  Slasher: (() => { let t = new Instance("Team"); t.Name = "Slasher"; t.TeamColor = BrickColor.Red(); t.Parent = Teams; return t })(),
  Survivor: (() => { let t = new Instance("Team"); t.Name = "Survivor"; t.TeamColor = BrickColor.Blue(); t.Parent = Teams; return t })(),
  Spectator: (() => { let t = new Instance("Team"); t.Name = "Spectator"; t.TeamColor = BrickColor.Gray(); t.Parent = Teams; return t })()
}

export function getSlasherTeam() {
  return teams.Slasher;
}

export function getSurvivorTeam() {
  return teams.Survivor;
}

export function getSpectatorTeam() {
  return teams.Spectator;
}