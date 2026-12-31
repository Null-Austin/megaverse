export const SETTINGS = {
  minPlayers: 2,
  intermission: 60,
  introTime: 5,
  resultsTime: 8,

  // round = baseTime + perSurvivor * startingSurvivors
  baseTime: 180,
  perSurvivor: 45,
  // how many tokens it would take to cut a full max round clock down to 0s
  tokensToZero: 30,

  lmsTime: 90,
  exitTime: 45,

  tokenWork: 20,
  duplicatePenalty: 5,
  meterEvery: 20,
  meterMax: 5,

  music: {
    lobby: "rbxassetid://142376088",
    chase: "",
    lms: "",
    disassembly: "",
  },
};
