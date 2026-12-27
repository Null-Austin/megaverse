export interface Emote {
  text: string;
  animationId: string;
  order: number;
  onStart?: (player: Player, character: Model) => void;
  onEnd?: (player: Player, character: Model) => void;
}
