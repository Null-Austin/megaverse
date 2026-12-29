// The Mega Token minigame: route power cleanly from the left edge to the right edge.
// Each tile is a 4-bit mask representing open trace arms (UP, RIGHT, DOWN, LEFT).

export const UP = 1;
export const RIGHT = 2;
export const DOWN = 4;
export const LEFT = 8;

export interface Board {
  size: number;
  tiles: number[];
  // Rows where power enters (left edge) and exits (right edge)
  inRow: number;
  outRow: number;
}

// Rotate tile arms clockwise by `times` quarter-turns
export function turn(mask: number, times: number) {
  let out = mask;
  for (let i = 0; i < times % 4; i++) out = ((out * 2) % 16) + math.floor(out / 8);
  return out;
}

const has = (mask: number, arm: number) => bit32.band(mask, arm) !== 0;

// [outgoing arm, required neighbor arm, row step, col step]
const SIDES: [number, number, number, number][] = [
  [UP, DOWN, -1, 0],
  [RIGHT, LEFT, 0, 1],
  [DOWN, UP, 1, 0],
  [LEFT, RIGHT, 0, -1],
];

// Return set of currently powered tile indices and whether power reaches the right output pin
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
  const junk = [5, 10, 3, 6, 12, 9];
  for (let i = 0; i < size * size; i++) {
    tiles.push(junk[rng.NextInteger(0, junk.size() - 1)]);
  }

  // Keep entry & exit centered vertically on the left and right edges so flow always reads left -> right.
  // For 3x3: row 1 -> row 1. For 4x4: pick row 1 or 2 -> matching row on the right edge (no awkward top-left starts).
  const midLow = math.floor((size - 1) / 2);
  const midHigh = math.ceil((size - 1) / 2);
  const inRow = size % 2 === 1 ? midLow : rng.NextInteger(midLow, midHigh);
  const outRow = inRow;

  let row = inRow;
  let from = LEFT;
  let jogged = false;

  for (let col = 0; col < size; col++) {
    let target: number;
    if (col === size - 1) {
      target = outRow;
    } else if (col === 0) {
      // Keep the first column on the entry row so power visibly enters straight from the left
      target = inRow;
    } else {
      target = rng.NextInteger(0, size - 1);
      if (target !== row) jogged = true;
      // Guarantee at least one bend on the middle columns so the board isn't a trivial straight wire
      if (!jogged && col === size - 2) {
        target = row > 0 ? row - 1 : math.min(size - 1, row + 1);
      }
    }

    while (row !== target) {
      const down = target > row;
      tiles[row * size + col] = from + (down ? DOWN : UP);
      from = down ? UP : DOWN;
      row += down ? 1 : -1;
    }
    tiles[row * size + col] = from + RIGHT;
    from = LEFT;
  }

  const board: Board = { size, tiles, inRow, outRow };
  const solved = [...tiles];
  // Scramble every tile randomly, never dealing an already-solved board
  do {
    board.tiles = solved.map((mask) => turn(mask, rng.NextInteger(0, 3)));
  } while (flow(board, board.tiles)[1]);
  return board;
}
