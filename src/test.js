// src/test.js
import { Character } from "./engine/Character.js";
import { TurnEngine } from "./engine/TurnEngine.js";

// --- PLAYER TEAM ---

const monk = new Character({
  name: "Monk",
  level: 1,
  stats: { hp: 1100, spd: 10, str: 15, int: 5, con: 40, res: 5 },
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

monk.row = "front";

// --- ENEMY TEAM ---

const dummy = new Character({
  name: "Dummy",
  level: 1,
  stats: { hp: 500, spd: 5, str: 5, int: 5, con: 10, res: 10 },
  crit: { rate: 0, damage: 0 },
  typeResists: {},
  tagResists: {},
  basicAttacks: [
    {
      name: "Weak Slap",
      baseDmg: 5,
      atkStat: "str",
      defStat: "con",
      types: ["Normal"],
      tags: ["Melee", "Front"],
    }
  ],
  skills: [],
});

const rogue = new Character({
  name: "Rogue",
  level: 1,
  stats: { hp: 600, spd: 35, str: 20, int: 5, con: 10, res: 10 },
  crit: { rate: 20, damage: 150 },
  typeResists: {},
  tagResists: { Heavy: 1.5, Blunt: 1.25 },
  passive: "high_roller",
  basicAttacks: [
    {
      name: "Sneak Attack",
      baseDmg: 30,
      atkStat: "str",
      defStat: "con",
      types: ["Normal"],
      tags: ["Sharp", "Back", "Grounded", "Melee"],
      canTargetAnyone: true,
    }
  ],
  skills: [],
});

dummy.row = "front";
rogue.row  = "back";

const gameState = { fieldEffects: [] };

const engine = new TurnEngine([monk], [dummy, rogue], gameState);

// Monk always uses Wind Palm
// Enemies always use their basic attack
engine.pickAction = (entity) => entity.basicAttacks[0];

engine.run();