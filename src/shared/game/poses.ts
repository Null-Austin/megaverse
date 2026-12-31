// Keyframed body poses for parkour and sliding, in degrees. Edit the numbers to taste.
// Limbs: pitch swings forward (+) or back (-), roll swings out to the character's right (+) or left (-).
// lean: torso forward is negative. roll: hips swing out to the right when positive.
//
// columns: time, lean, roll, rArm, rArmRoll, lArm, lArmRoll, rElbow, lElbow, rHip, lHip, rKnee, lKnee
export type Pose = number[];

export const CLIMB: Pose[] = [
  [0.0, -8, 0, 120, 6, 110, -6, 25, 25, 60, -10, -70, -15], // foot on the wall
  [0.15, -4, 0, 165, 8, 160, -8, 10, 15, 0, 70, -20, -95], // run up it
  [0.3, 0, 0, 158, 10, 158, -10, 5, 5, 15, 5, -35, -20], // hands catch the lip
  [0.45, -5, 0, 148, 12, 148, -12, 60, 60, 30, 15, -55, -30], // pull
  [0.65, -20, 0, 45, 16, 45, -16, 95, 95, 40, 20, -65, -35], // chest over
  [0.82, -32, 0, 15, 14, 15, -14, 15, 15, 105, 5, -120, -25], // press up, knee on top
  [1.0, -6, 0, 0, 4, 0, -4, 5, 5, 10, 0, -10, 0], // stand
];

// one hand on the obstacle, both legs swing past it
export const VAULT: Pose[] = [
  [0.0, -15, 0, -30, 8, 60, -10, 40, 10, 45, -10, -30, -20],
  [0.35, -10, 45, 60, 65, 35, -28, 30, 8, 80, 65, -80, -100],
  [0.65, -5, 38, 40, 55, -10, -32, 30, 10, 62, 45, -55, -70],
  [1.0, -12, 0, 20, 10, 30, -10, 30, 30, 25, -5, -35, -20],
];

export const SLIDE: Pose = [0, 0, 0, 35, 12, -45, -30, 45, 15, 82, 55, -10, -105];

export function samplePose(frames: Pose[], t: number): Pose {
  let i = 0;
  while (i < frames.size() - 2 && t > frames[i + 1][0]) i++;
  const a = frames[i];
  const b = frames[i + 1];
  const x = math.clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
  const eased = x * x * (3 - 2 * x);
  return a.map((value, index) => value + (b[index] - value) * eased);
}
