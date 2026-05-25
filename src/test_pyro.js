// src/test.js
import { Character }      from "./engine/Character.js";
import { TurnEngine }     from "./engine/TurnEngine.js";
import { tryReduceStacks } from "./engine/StatusSystem.js";

// --- PLAYER TEAM ---

// Fast char that reliably stacks Burning on the enemy
const igniter = new Character({
  name: "Igniter",
  level: 1,
  stats: { hp: 800, spd: 30, str: 15, int: 15, con: 15, res: 15 },
  crit: { rate: 5, damage: 50 },
  typeResists: {},
  tagResists:  {},
  basicAttacks: [
    {
      name: "Flame Touch",
      baseDmg: 10,
      atkStat: "str",
      defStat: "con",
      types: ["Fire"],
      tags:  ["Melee", "Contact", "Front"],
      inflicts: [{ status: "Burning", stacks: 1 }],  // no chance = always applies
    }
  ],
  skills: [],
});

// Pyro — Flame Jet as basic attack (20% per hit chance to burn),
// Flamb-raze as special (fires after inflicting 15 total Burning stacks)
const pyro = new Character({
  name: "Pyro",
  level: 1,
  stats: { hp: 900, spd: 21, str: 18, int: 28, con: 20, res: 15 },
  crit: { rate: 10, damage: 100 },
  typeResists: { Water: 2.0 },
  tagResists:  { Bomb: 1.5 },
  passive: "burning_anguish",
    basicAttacks: [
    {
        name: "Flame Jet",
        hits: [
        { baseDmg: 5, atkStat: "int", defStat: "res", types: ["Fire"], tags: ["Magic", "Front"],
            inflicts: [{ status: "Burning", stacks: 1, chance: 30 }] },
        { baseDmg: 5, atkStat: "int", defStat: "res", types: ["Fire"], tags: ["Magic", "Front"],
            inflicts: [{ status: "Burning", stacks: 1, chance: 30 }] },
        { baseDmg: 5, atkStat: "int", defStat: "res", types: ["Fire"], tags: ["Magic", "Front"],
            inflicts: [{ status: "Burning", stacks: 1, chance: 30 }] },
        { baseDmg: 5, atkStat: "int", defStat: "res", types: ["Fire"], tags: ["Magic", "Front"],
            inflicts: [{ status: "Burning", stacks: 1, chance: 30 }] },
        { baseDmg: 5, atkStat: "int", defStat: "res", types: ["Fire"], tags: ["Magic", "Front"],
            inflicts: [{ status: "Burning", stacks: 1, chance: 30 }] },
        ],
    }
    ],
  skills: [],
  special: {
    name: "Flamb-raze",
    trigger: {
      type: "total_status_stacks_inflicted",
      status: "Burning",
      count: 10,
    },
    cooldown: 6,
    currentCd: 0,
    // dynamic hits: flat Normal hit + Fire hit that scales with Burning stacks
    getHits: (attacker, target, gameState) => {
      const burning = target.getStatus("Burning")?.stacks ?? 0;
      const fireDmg = 10 * (burning * (burning + 1) / 2);
      console.log(`  [Flamb-raze] ${burning} Burning stacks on target — Fire hit base DMG: ${fireDmg}`);
      return [
        {
          baseDmg: 50,
          atkStat: "str",
          defStat: "con",
          types:   ["Normal"],
          tags:    ["Sharp", "Heavy", "Front", "Melee", "Grounded"],
        },
        {
          baseDmg: fireDmg,
          atkStat: "int",
          defStat: "res",
          types:   ["Fire"],
          tags:    ["Magic"],
        },
      ];
    },
    // clear all Burning after all hits land
    onHit: (attacker, target, gameState) => {
      const burning = target.getStatus("Burning");
      if (burning) {
        tryReduceStacks(target, "Burning", burning.stacks, "condition", gameState);
        console.log(`  [Flamb-raze] All Burning stacks consumed.`);
      }
    },
  },
});

igniter.row = "back";
pyro.row    = "back";

// --- ENEMY TEAM ---

const dummy = new Character({
  name: "Dummy",
  level: 1,
  stats: { hp: 10000, spd: 5, str: 5, int: 5, con: 10, res: 10 },
  crit: { rate: 0, damage: 0 },
  typeResists: {},
  tagResists:  {},
  basicAttacks: [
    {
      name: "Weak Slap",
      baseDmg: 5,
      atkStat: "str",
      defStat: "con",
      types:   ["Normal"],
      tags:    ["Melee", "Front"],
    }
  ],
  skills: [],
});

const monk = new Character({
  name: "Monk",
  level: 1,
  stats: { hp: 11000, spd: 10, str: 30, int: 25, con: 40, res: 17 },
  crit: { rate: 5, damage: 70 },
  typeResists: {},
  tagResists: { Vile: 2.0, Bio: 2.0 },
  passive: "tranquility",
  basicAttacks: [
    {
      name: "Wind Palm",
      // two hits with different stats, types, and tags each
      hits: [
        {
          baseDmg: 30,
          atkStat: "str",
          defStat: "con",
          types: ["Normal"],
          tags: ["Contact", "Melee", "Front"],
        },
        {
          baseDmg: 45,
          atkStat: "int",
          defStat: "res",
          types: ["Wind"],
          tags: ["Magic", "Front"],
        },
      ],
    }
  ],
  skills: [],
});

dummy.row = "front";
monk.row = "front";

const gameState = { fieldEffects: [] };
const engine    = new TurnEngine([pyro, igniter,dummy], [monk], gameState);

// Everyone uses their basic attack — pickAction will automatically
// upgrade Pyro to Flamb-raze when specialReady
engine.pickAction = (entity) => {
  if (entity.specialReady && entity.special && (entity.special.currentCd ?? 0) === 0) {
    return entity.special;
  }
  return entity.basicAttacks[0];
};

engine.run();