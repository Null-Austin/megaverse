import { TextService } from "@rbxts/services";

// Anything a player typed has to go through Roblox's filter before somebody else reads it.
// undefined = the filter didn't answer, so don't show the text at all.
export function filterText(text: string, fromUserId: number): string | undefined {
	const [ok, clean] = pcall(() =>
		TextService.FilterStringAsync(text, fromUserId).GetNonChatStringForBroadcastAsync(),
	);
	return ok ? (clean as string) : undefined;
}
