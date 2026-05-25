// src/engine/HitContext.js

export function makeHitContext(attacker, target, attack, baseDmg, gameState) {
  return {
    attacker,
    target,
    attack,
    baseDmg,          // modifiable pre-calculation (Flash Power etc.)
    damage: 0,        // filled after calculateDamage
    isCrit: false,    // can be forced true by pipeline (Staggered)
    cancelled: false, // set true in pre_hit to skip the hit (Barrier, Nimble)
    pendingActions: [],  // post_hit can queue follow-up attacks (Counter)
    gameState,
    log: [],          // per-hit messages, flushed to print after each phase
  };
}