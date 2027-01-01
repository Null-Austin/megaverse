// A marker that shows through walls for a couple of seconds, when the server says where something is.
import { Debris, TweenService, Workspace } from "@rbxts/services";
import { getEffectRemote } from "shared/game/net";

const LOOKS = {
	prey: { text: "!", color: Color3.fromRGB(214, 58, 62) },
	exit: { text: "EXIT", color: Color3.fromRGB(240, 190, 58) },
	down: { text: "DOWN", color: Color3.fromRGB(150, 224, 72) },
};

getEffectRemote().OnClientEvent.Connect((kind: unknown, at: unknown, what: unknown) => {
	if (kind !== "ping" || !typeIs(at, "Vector3") || !typeIs(what, "string")) return;
	const look = LOOKS[what as keyof typeof LOOKS];
	if (!look) return;

	const anchor = new Instance("Part");
	anchor.Anchored = true;
	anchor.CanCollide = false;
	anchor.CanQuery = false;
	anchor.Transparency = 1;
	anchor.Size = Vector3.one;
	anchor.Position = at;

	const gui = new Instance("BillboardGui");
	gui.Size = UDim2.fromOffset(70, 34);
	gui.AlwaysOnTop = true;
	gui.Parent = anchor;

	const label = new Instance("TextLabel");
	label.Size = UDim2.fromScale(1, 1);
	label.BackgroundTransparency = 1;
	label.Font = Enum.Font.PermanentMarker;
	label.Text = look.text;
	label.TextColor3 = look.color;
	label.TextStrokeTransparency = 0;
	label.TextScaled = true;
	label.Parent = gui;

	anchor.Parent = Workspace;
	TweenService.Create(label, new TweenInfo(2.5, Enum.EasingStyle.Quad, Enum.EasingDirection.In), {
		TextTransparency: 1,
		TextStrokeTransparency: 1,
	}).Play();
	Debris.AddItem(anchor, 2.6);
});
