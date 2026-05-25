// src/engine/HitContext.js
export function makeHitContext(attacker, target, attack, baseDmg, gameState) {
  return {
    attacker,
    target,
    attack,
    baseDmg,          // can be modified pre-calculation
    damage: 0,        // filled in after calculateDamage
    isCrit: false,    // can be forced true (Staggered)
    cancelled: false, // set true to skip the hit entirely (Barrier, Nimble)
    gameState,
    log: [],          // per-hit messages
  };
}