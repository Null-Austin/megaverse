// the mega token minigame: turn the tiles until power gets from the left side to
// the right side. each tile is 4 bits, one per arm.

export const UP = 1;
export const RIGHT = 2;
export const DOWN = 4;
export const LEFT = 8;

export interface Board {
  size: number;
  tiles: number[];
  // rows where the wire comes in (left) and goes out (right)
  inRow: number;
  outRow: number;
}

// quarter turns clockwise
export function turn(mask: number, times: number) {
  for (let i = 0; i < times % 4; i++) mask = ((mask * 2) % 16) + math.floor(mask / 8);
  return mask;
}

const has = (mask: number, arm: number) => bit32.band(mask, arm) !== 0;

// [arm, the arm that has to meet it, row step, column step]
const SIDES: [number, number, number, number][] = [
  [UP, DOWN, -1, 0],
  [RIGHT, LEFT, 0, 1],
  [DOWN, UP, 1, 0],
  [LEFT, RIGHT, 0, -1],
];

// which tiles have power right now, and did it make it out
export function flow(board: Board, tiles: number[]): [Set<number>, boolean] {
  const lit = new Set<number>();
  const start = board.inRow * board.size;
  if (!has(tiles[start], LEFT)) return [lit, false];

  const queue = [start];
  lit.add(start);
  while (queue.size() > 0) {
    const at = queue.pop()!;
    const row = math.floor(at / board.size);
    const col = at % board.size;
    for (const [arm, other, dr, dc] of SIDES) {
      if (!has(tiles[at], arm)) continue;
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || c < 0 || r >= board.size || c >= board.size) continue;
      const nextAt = r * board.size + c;
      if (lit.has(nextAt) || !has(tiles[nextAt], other)) continue;
      lit.add(nextAt);
      queue.push(nextAt);
    }
  }

  const goal = board.outRow * board.size + board.size - 1;
  return [lit, lit.has(goal) && has(tiles[goal], RIGHT)];
}

export function makeBoard(size: number): Board {
  const rng = new Random();
  const tiles: number[] = [];
  for (let i = 0; i < size * size; i++) {
    // junk tiles: straights and corners
    const junk = [5, 10, 3, 6, 12, 9];
    tiles.push(junk[rng.NextInteger(0, junk.size() - 1)]);
  }

  // lay a path column by column: go up or down to some row, then step right
  const inRow = rng.NextInteger(0, size - 1);
  let row = inRow;
  let from = LEFT;
  for (let col = 0; col < size; col++) {
    const target = rng.NextInteger(0, size - 1);
    while (row !== target) {
      const down = target > row;
      tiles[row * size + col] = from + (down ? DOWN : UP);
      from = down ? UP : DOWN;
      row += down ? 1 : -1;
    }
    tiles[row * size + col] = from + RIGHT;
    from = LEFT;
  }

  const board: Board = { size, tiles, inRow, outRow: row };
  const solved = [...tiles];
  // scramble, and don't hand out one that's already done
  do {
    board.tiles = solved.map((mask) => turn(mask, rng.NextInteger(0, 3)));
  } while (flow(board, board.tiles)[1]);
  return board;
}
