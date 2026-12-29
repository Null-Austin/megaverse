// attacks are plain boxes, so what debug mode draws is what actually gets checked

// how big a body counts as
export const HURTBOX = new Vector3(3, 5, 3);
export const SLAM = new Vector3(16, 8, 16);
// a bit behind you counts, or hugging someone would dodge everything
const BEHIND = 1.5;

export function attackBox(origin: Vector3, aim: Vector3, range: number, width: number): [CFrame, Vector3] {
  let flat = new Vector3(aim.X, 0, aim.Z);
  flat = flat.Magnitude > 0.01 ? flat.Unit : new Vector3(0, 0, -1);
  const size = new Vector3(width, 6, range + BEHIND);
  const center = origin.add(flat.mul((range - BEHIND) / 2));
  return [CFrame.lookAt(center, center.add(flat)), size];
}

export function touches(box: CFrame, size: Vector3, position: Vector3) {
  const p = box.PointToObjectSpace(position);
  return (
    math.abs(p.X) <= (size.X + HURTBOX.X) / 2 && math.abs(p.Y) <= (size.Y + HURTBOX.Y) / 2 && math.abs(p.Z) <= (size.Z + HURTBOX.Z) / 2
  );
}

// reach of the basic melee each character has, for the preview box
export const PREVIEW: Record<string, [number, number]> = {
  DemoBot: [8.5, 7],
  Null: [7.5, 4.5],
  Bacon: [8, 6],
};
