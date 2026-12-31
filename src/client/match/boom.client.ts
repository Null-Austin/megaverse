import { CollectionService, RunService } from "@rbxts/services";

// plays the 7x7 explosion sheet from TNT Test over anything the server tags MV_Boom
const SHEET = "rbxassetid://117619597224068";
const GRID = 7;
const FPS = 24;

function play(at: Instance) {
  if (!at.IsA("BasePart")) return;
  const gui = new Instance("BillboardGui");
  gui.Size = UDim2.fromScale(28, 28);
  gui.LightInfluence = 0;
  gui.ClipsDescendants = true;
  const sheet = new Instance("ImageLabel");
  sheet.BackgroundTransparency = 1;
  sheet.Image = SHEET;
  sheet.Size = UDim2.fromScale(GRID, GRID);
  sheet.Parent = gui;
  gui.Parent = at;

  const started = os.clock();
  const connection = RunService.RenderStepped.Connect(() => {
    const frame = math.floor((os.clock() - started) * FPS);
    if (frame >= GRID * GRID || !gui.Parent) {
      connection.Disconnect();
      gui.Destroy();
      return;
    }
    sheet.Position = UDim2.fromScale(-(frame % GRID), -math.floor(frame / GRID));
  });
}

CollectionService.GetInstanceAddedSignal("MV_Boom").Connect(play);
for (const part of CollectionService.GetTagged("MV_Boom")) play(part);
