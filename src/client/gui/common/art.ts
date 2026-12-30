export const PORTRAITS: Record<string, string> = {
  DemoBot: "",
  Null: "rbxassetid://121966879607795",
  Haylo: "rbxassetid://112048661702683",
  Bacon: "rbxassetid://127394440339148",
  Robert: "rbxassetid://111269166037144",
  Scrap: "rbxassetid://127627224587279",
  Trebor: "rbxassetid://91065850095801",
  Ball: "rbxassetid://87056381428666",
};

export const ICONS: Record<string, string> = {
  Crush: "rbxassetid://72331789440082",
  Grab: "rbxassetid://137524189579781",
  Subspace: "rbxassetid://80653843711336",
  RSoD: "rbxassetid://135068432223875",
  Slash: "rbxassetid://140583794588877",
  Corrupt: "rbxassetid://85011066907852",
  Static: "rbxassetid://108250863849673",
  Desync: "rbxassetid://134939906161044",
  Screenshot: "rbxassetid://92908461524237",
  Grid: "rbxassetid://126582968100976",
  BLAST: "rbxassetid://102872044065656",
  Encouragement: "rbxassetid://133929298354946",
  Token: "rbxassetid://140634160034990",
  Punch: "rbxassetid://95533038185257",
  Burger: "rbxassetid://75239613489472",
  Knife: "rbxassetid://73889112420600",
  LinkedSword: "rbxassetid://78959499919313",
  Illumina: "rbxassetid://105726093564876",
};

export function art(ids: Record<string, string>, key: string): string | undefined {
  const id = ids[key];
  if (id === undefined || id === "") return undefined;
  return id.sub(1, 3) === "rbx" ? id : `rbxassetid://${id}`;
}
