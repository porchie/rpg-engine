// src/test.js
import { Character } from "./engine/Character.js";
import { TurnEngine } from "./engine/TurnEngine.js";
import { applyStatus } from "./engine/StatusSystem.js";

const swordsman = new Character({
  name: "Swordsman",
  level: 1,
  stats: { hp: 1000, spd: 20, str: 25, int: 5, con: 20, res: 15 },
  crit: { rate: 10, damage: 100 },
  typeResists: { Ranged: 1.25, Magic: 1.25, Melee: 0.75 },
  tagResists: {},
  basicAttacks: [
    {
      name: "Slash",
      baseDmg: 50,
      atkStat: "str",
      defStat: "con",
      types: ["Normal"],
      tags: ["Sharp", "Front", "Melee", "Grounded"],
    }
  ],
  skills: [
    {
      name: "Heavy Strike",
      baseDmg: 85,
      atkStat: "str",
      defStat: "con",
      types: ["Normal"],
      tags: ["Heavy", "Sharp", "Front", "Melee", "Grounded"],
      inflicts: [{ status: "Staggered", stacks: 1 }],
      cooldown: 2,
      currentCd: 0,
    }
  ]
});

const rogue = new Character({
  name: "Rogue",
  level: 1,
  stats: { hp: 600, spd: 35, str: 20, int: 5, con: 10, res: 10 },
  crit: { rate: 20, damage: 150 },
  typeResists: {},
  tagResists: { Heavy: 1.5, Blunt: 1.25 },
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
  ]
});

swordsman.row = "front";
rogue.row = "front";

const gameState = { fieldEffects: [] };

// pass pipeline through gameState so applyStatus can reach it
const engine = new TurnEngine([swordsman], [rogue], gameState);
gameState.pipeline = engine.pipeline; // add this line after engine is created

// Override pickAction just for this test
// Swordsman: Heavy Strike on turn 1 if available, Slash after
// Rogue: always Sneak Attack
engine.pickAction = (entity) => {
  if (entity === swordsman) {
    const heavyStrike = entity.skills?.[0];
    // use Heavy Strike if off cooldown
    if (heavyStrike && heavyStrike.currentCd === 0) {
      heavyStrike.currentCd = heavyStrike.cooldown;
      return heavyStrike;
    }
    return entity.basicAttacks[0];
  }
  if (entity === rogue) {
    return entity.basicAttacks[0];
  }
};

engine.run();