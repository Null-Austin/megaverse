import type { Emote } from "shared/lib/emote-types";

export const emotes: Emote[] = [];

// Every ModuleScript in this folder is an emote.
for (const child of script.GetChildren()) {
  if (child.IsA("ModuleScript")) {
    emotes.push(require(child) as Emote);
  }
}

emotes.sort((a, b) => a.order < b.order);

export function findEmote(animationId: string): Emote | undefined {
  return emotes.find((emote) => emote.animationId === animationId);
}
