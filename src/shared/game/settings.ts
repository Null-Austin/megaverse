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
  // when the clock runs out the exits open for this long. get out or lose
  exitTime: 45,
  // seconds added for each survivor the killer gets
  killTime: 20,
  // how often the last survivor (or the exits, in the last chance) gets pinged
  pingEvery: 6,

  tokenWork: 20,
  duplicatePenalty: 5,
  meterEvery: 20,
  meterMax: 5,

  music: {
    lobbyTracks: [
      { id: "rbxassetid://97185065880822", title: "Skeleton Waltz Theme", credit: "Wolfgang_ / OpenGameArt.org" },
      { id: "rbxassetid://79008608497803", title: "The Adventure Begins", credit: "bart / OpenGameArt.org & Garritan Personal Orchestra" },
      { id: "rbxassetid://138132179368068", title: "Snowfall", credit: "Kistol / OpenGameArt.org" },
      { id: "rbxassetid://135654315610558", title: "A Journey Awaits!", credit: "Pierre Bondoerffer (@pbondoer)" },
    ],
    chase: "rbxassetid://85214333918906",
    chaseRare: "rbxassetid://1836675698",
    lms: "",
    disassembly: "",
  },
};
