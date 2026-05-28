// src/test.js — Archer Follow-up test
// Archer: Barrage grants Follow-up(1), Deadeye grants Follow-up(2)
// After using a basic attack (Quick Shot), Follow-up should trigger extra basic attack

import { loadTeam }   from "./engine/CharacterLoader.js";
import { TurnEngine } from "./engine/TurnEngine.js";

// Archer vs a tanky dummy — watch for Follow-up triggering after Quick Shot
const playerTeam = await loadTeam(["archer"]);
const enemyTeam  = await loadTeam(["paladin"]);

const gameState = { fieldEffects: [] };
const engine    = new TurnEngine(playerTeam, enemyTeam, gameState);

// Archer: use Barrage on turn 1 to get Follow-up(1),
// then Quick Shot on turn 2 to consume it.
// After that just AI picks.
let turn = 0;
engine.pickAction = async (entity) => {
  if (entity.name === "Archer") {
    turn++;
    if (turn === 1) {
      // Barrage → grants Follow-up(1)
      const barrage = entity.skills.find(s => s.name === "Barrage");
      if (barrage && barrage.currentCd === 0) {
        barrage.currentCd = barrage.cooldown + 1;
        barrage.hasBeenUsed = true;
        const enemies = engine.aliveIn(engine.getEnemyTeam(entity));
        return { action: barrage, target: enemies[0] };
      }
    }
    if (turn === 2) {
      // Quick Shot → should trigger Follow-up after
      const qs = entity.basicAttacks[0];
      const enemies = engine.aliveIn(engine.getEnemyTeam(entity));
      return { action: qs, target: enemies[0] };
    }
  }
  // Default AI for everything else
  return engine.aiPickAction(entity);
};

await engine.run(8);