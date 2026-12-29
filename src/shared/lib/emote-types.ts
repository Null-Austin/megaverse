export interface Emote {
  // filled in from the module name
  id: string;
  // player points, 0 = free
  price: number;
  text: string;
  animationId: string;
  order: number;
  onStart?: (player: Player, character: Model) => void;
  onEnd?: (player: Player, character: Model) => void;
}
