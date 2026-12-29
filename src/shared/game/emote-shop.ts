import { emotes } from "shared/animations";
import type { Emote } from "shared/lib/emote-types";

export const WHEEL_SIZE = 8;

export function emoteById(id: unknown): Emote | undefined {
  return emotes.find((e) => e.id === id);
}

export function freeEmotes(): string[] {
  return emotes.filter((e) => e.price === 0).map((e) => e.id);
}
