// CONFIG:
const Config = {
  Animations: {
    Walk: 92023306946765,

    Stunned: {
      Stab: 70496354371564,
      Left: 117572798565423,
      Right: 110149482774880,
    },

    Bow: {
      Shoot: 130647236673743,
      Holster: 119421203587957,
      Equip: 98660985004793,
    },

    Sword: {
      Attack: {
        Left: 117572798565423,
        Right: 110149482774880,
        Stab: 8120332970,
        Overhead: 8126848339,
      },

      Block: {
        Up: 8080168777,
        Down: 8086282564,
        Right: 110149482774880,
        Left: 117572798565423,
      },

      Holster: 91860907675207,
      Equip: 91701898472638,
    },

    Spear: {
      Attack: {
        Left: 76197044942639,
        Right: 86497558759082,
        Upper: 87172386107955,
        Lower: 117090494892019,
      },

      Block: {
        Up: 87172386107955,
        Down: 117090494892019,
        Left: 76197044942639,
        Right: 86497558759082,
      },

      Holster: 125790980276779,
      Equip: 105994391634552,
    },

    Shield: {
      Block: 127655920533732,
      Testudo: 8082262094,
      Holster: 99736717233201,
      Equip: 107803054826027,
    },
  },

  Elements: {
    TeamKill: true,
    ClientHitValidation: false,
    ClientTrackedCollisions: true,
    DirectionalArrows: true,
    DisableCameraShake: true,
    DisableSpringCamera: true,
    EnhancedFOV: true,
    FirstPerson: true,
    Gore: true,
    Sparks: true,
    Sounds: true,
    Rotation: true,
    Direction: true,
    Ragdoll: true,
    ToolSelector: true,
    StunOnBlock: true,
    StunOnHit: true,
    DontBlockWhenAttacking: true,
    DontBlockWhenEnabled: true,
    DontBlockWhenDisabled: true,
    HigherCamera: true,
  },

  Attributes: {
    WalkSpeed: 15,
    CameraOffset: new Vector3(0, 2, 0),
    ShieldHitboxSize: new Vector3(5, 4, 1),
    MaxGetTools: 2,
  },

  ToolDamage: {
    // ToolName: [MinDamage, MaxDamage]
    Kopis: [20, 40],
    Bow: [0, 40],
    Dory: [20, 40],
  } as { [index: string]: [number, number] },
};

export default Config;
export const Animations = Config.Animations;
