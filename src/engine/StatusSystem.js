// src/engine/StatusSystem.js

import { passiveRegistry } from "./PassiveSystem.js";

// ---------------------------------------------------------------
// tryReduceStacks — the single choke point for ALL stack loss
// source: "turn_decay" | "hit" | "elemental" | "condition" | "passive"
// ---------------------------------------------------------------


export function tryReduceStacks(entity, statusName, amount, source, gameState) {
  const status = entity.statuses.get(statusName);
  if (!status) return false;

  // Field level block (e.g. Awaiting Abyss)
  if (gameState?.fieldEffects) {
    for (const effect of gameState.fieldEffects) {
      if (effect.blocksStackLoss?.(source)) return false;
    }
  }

  // Entity level block (Limbo — blocks turn_decay only, not itself)
  if (statusName !== "Limbo" && entity.hasStatus("Limbo")) {
    const limboDef = statusRegistry["Limbo"];
    if (limboDef.blocksStackLoss(source)) return false;
  }

  status.stacks -= amount;
  console.log(`  [STATUS] ${entity.name}: ${statusName} -${amount} stacks from ${source} (${status.stacks} remaining)`);


  if (status.stacks <= 0) {
    entity.statuses.delete(statusName);
    console.log(`  [STATUS] ${entity.name}: ${statusName} worn off`);
    // unregister hit hooks
    if (gameState?.pipeline) {
      gameState.pipeline.unregister(`${statusName}_${entity.name}`);
    }
  }

  return true;
}

// ---------------------------------------------------------------
// applyStatus — applies stacks to an entity, respecting immunities
// ---------------------------------------------------------------
export function applyStatus(entity, statusName, stacks, gameState) {
  // Blessed blocks all status
  if (entity.hasStatus("Blessed") && statusName !== "Blessed") return;

  // Passive immunity check (e.g. Vow of Purity, Willful Power)
  const passiveDef = passiveRegistry?.[entity.passive?.name];
  if (passiveDef?.immunities?.includes(statusName)) return;

  // Vow of Purity: take -1 stack of any status
  if (passiveDef?.onStatusApplied) {
    stacks = passiveDef.onStatusApplied(stacks);
    if (stacks <= 0) return;
  }

  // Field effect blocks (Awaiting Abyss disables Cleanse, Soothe, etc.)
  if (gameState?.fieldEffects) {
    for (const effect of gameState.fieldEffects) {
      if (effect.disabledStatuses?.includes(statusName)) return;
    }
  }

  const def = statusRegistry[statusName];
  if (!def) {
    console.warn(`Unknown status: ${statusName}`);
    return;
  }

  if (entity.statuses.has(statusName)) {
    entity.statuses.get(statusName).stacks += stacks;
    console.log(`  [STATUS] ${entity.name}: ${statusName} +${stacks} stacks (now ${entity.statuses.get(statusName).stacks})`);
  } else {
    entity.statuses.set(statusName, { stacks, data: {} });
    console.log(`  [STATUS] ${entity.name}: gained ${statusName} (${stacks} stacks)`);
    // register hit hooks now that this status is newly applied
    const def = statusRegistry[statusName];
    if (gameState?.pipeline) {
      def?.registerHitHooks?.(entity, gameState.pipeline, gameState);
    }
  }

  // Immediate effects on application (Cleanse, Soothe, Dispel, Decay)
  def.onApplied?.(entity, stacks, gameState);
}

// ---------------------------------------------------------------
// processTurnEnd — call once per global turn for every entity
// ---------------------------------------------------------------
export function processTurnEnd(entity, gameState) {
  // Decay stat buffs/debuffs — 5% of original value per turn
  for (const [stat, mods] of entity.buffs) {
    for (const mod of mods) {
      const decayAmount = 0.05
      if (mod.value > 0) {
        mod.value = Math.max(0, mod.value - decayAmount);
      } else {
        mod.value = Math.min(0, mod.value + decayAmount);
      }
    }
    // clean up fully decayed mods
    entity.buffs.set(stat, mods.filter(m => m.value !== 0));
  }

  // process status turn decay
  for (const [statusName, statusData] of entity.statuses) {
    const def = statusRegistry[statusName];
    if (!def) continue;

    // Fire the status's per-turn effect
    def.onTurnEnd?.(entity, statusData, gameState);

    // Decay stacks by 1 (most statuses lose 1 per turn)
    if (def.decaysPerTurn) {
      tryReduceStacks(entity, statusName, def.decaysPerTurn, "turn_decay", gameState);
    }
  }

  // Extra debuff decay from Natural Cure or similar
  if (entity.extraDebuffDecay) {
    for (const [statusName] of entity.statuses) {
      const def = statusRegistry[statusName];
      if (def?.type === "negative") {
        tryReduceStacks(entity, statusName, entity.extraDebuffDecay, "turn_decay", gameState);
        break; // Natural Cure only removes from 1 status
      }
    }
  }
}

// ---------------------------------------------------------------
// processHit — call when entity takes a hit, passing attack tags
// ---------------------------------------------------------------
export function processHit(entity, attack, attacker, damage, gameState) {
  for (const [statusName, statusData] of entity.statuses) {
    const def = statusRegistry[statusName];
    def?.onHit?.(entity, statusData, attack, attacker, damage, gameState);
  }
}

// ---------------------------------------------------------------
// Status Registry
// ---------------------------------------------------------------
export const statusRegistry = {

  // --- POSITIVE ---

  "Healing": {
    type: "positive",
    decaysPerTurn: 0,  // loses 1 stack every 2 turns, handled manually
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Healing");
      if (!status) return;
      entity.heal(entity.maxHp * 0.1 * status.stacks);

      // loses 1 stack every 2 turns
      data.turnCounter = (data.turnCounter ?? 0) + 1;
      if (data.turnCounter % 2 === 0) {
        tryReduceStacks(entity, "Healing", 1, "turn_decay", gameState);
      }
    },
    // all stacks removed when hit by Grossed, Poisoned, Diseased
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (["Grossed", "Poisoned", "Diseased"].some(s => attacker.hasStatus(s))) {
        entity.statuses.delete("Healing");
      }
    }
  },

  "Lucky": {
    type: "positive",
    decaysPerTurn: 0,  // only loses stacks when % chance succeeds
    // consumed externally by the % chance system
  },

  "Haste": {
    type: "positive",
    decaysPerTurn: 0,  // consumed after acting, not per turn
  },

  "Valiant": {
    type: "positive",
    decaysPerTurn: 1,
    // stat bonus read by Character.getStat, not applied here
  },

  "Nimble": {
    type: "positive",
    decaysPerTurn: 0,
    // dodge check happens in the hit resolution system
    // when it succeeds: tryReduceStacks(entity, "Nimble", all, "condition", gameState)
  },

  "Brave": {
    type: "positive",
    decaysPerTurn: 1,
    // lethal hit check happens in takeDamage
  },

  "Immortal": {
    type: "positive",
    decaysPerTurn: 1,
    // revive check happens in takeDamage / KO resolution
  },

  "Unassuming": {
    type: "positive",
    decaysPerTurn: 1,
    // targeting system checks this
  },

  "Empowered": {
    type: "positive",
    decaysPerTurn: 1,
    onTurnEnd: (entity, data, gameState) => {
      entity.buffs.str = (entity.buffs.str ?? 0) + 0.3;
      entity.buffs.con = (entity.buffs.con ?? 0) + 0.3;
      tryReduceStacks(entity, "Empowered", 1, "turn_decay", gameState);
    }
  },

  "Focused": {
    type: "positive",
    decaysPerTurn: 1,
    onTurnEnd: (entity, data, gameState) => {
      entity.buffs.int = (entity.buffs.int ?? 0) + 0.3;
      entity.buffs.res = (entity.buffs.res ?? 0) + 0.3;
      tryReduceStacks(entity, "Focused", 1, "turn_decay", gameState);
    }
  },

  "Protected": {
    type: "positive",
    decaysPerTurn: 1,
    onTurnEnd: (entity, data, gameState) => {
      entity.buffs.con = (entity.buffs.con ?? 0) + 0.3;
      entity.buffs.res = (entity.buffs.res ?? 0) + 0.3;
      tryReduceStacks(entity, "Protected", 1, "turn_decay", gameState);
    },
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (
        attack.tags.includes("Acidic") ||
        attacker.hasStatus("Vulnerable") ||
        attacker.hasStatus("Exposed")
      ) {
        entity.statuses.delete("Protected");
      }
    }
  },

  "Barrier": {
    type: "positive",
    decaysPerTurn: 1,
    blocksStackLoss: () => false,  // barrier has its own rules, not Limbo-style
    // block logic handled in hit resolution — returns "blocked" to skip damage
    // cannot block: Back, Acidic, Piercing, Below
  },

  "Blessed": {
    type: "positive",
    decaysPerTurn: 1,
  },

  "Follow-up": {
    type: "positive",
    decaysPerTurn: 0,  // consumed when using basic attack
  },

  "Cleanse": {
    type: "positive",
    decaysPerTurn: 0,
    onApplied: (entity, stacks, gameState) => {
        // accelerates DEBUFF (negative stat mod) decay
        for (const [stat, mods] of entity.buffs) {
            for (const mod of mods) {
                if (mod.value < 0) {
                    mod.value += (stacks * 2 * 0.05);
                    if (mod.value > 0) mod.value = 0;
                }
            }
        }
      entity.statuses.delete("Cleanse");
    }
  },

  "Soothe": {
    type: "positive",
    decaysPerTurn: 0,
    onApplied: (entity, stacks, gameState) => {
      // instantly remove stacks of negative statuses, consume all
      for (const [statusName] of entity.statuses) {
        const def = statusRegistry[statusName];
        if (def?.type === "negative") {
          tryReduceStacks(entity, statusName, stacks, "soothe", gameState);
        }
      }
      entity.statuses.delete("Soothe");
    }
  },

  "Targeted": {
    type: "positive",
    decaysPerTurn: 1,
    // targeting system reads this
  },

  "Flash Power": {
    type: "positive",
    decaysPerTurn: 0,
    // damage.js reads this and applies +150% base DMG, then consumes 1 stack
  },

  "Wrath": {
    type: "positive",
    decaysPerTurn: 1,
    onTurnEnd: (entity, data, gameState) => {
      entity.buffs.str = (entity.buffs.str ?? 0) + 0.3;
      entity.buffs.int = (entity.buffs.int ?? 0) + 0.3;
      tryReduceStacks(entity, "Wrath", 1, "turn_decay", gameState);
    }
  },

  "Counter": {
    type: "positive",
    decaysPerTurn: 0,
    // hit resolution triggers the basic attack retaliation and calls
    // tryReduceStacks(entity, "Counter", 1, "hit", gameState)
  },

  "Nitro": {
    type: "positive",
    decaysPerTurn: 1,
    // damage modifiers read by damage.js (Fast tag bonus)
    // SPD bonus read by getStat
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (attack.tags.includes("Snared")) {
        entity.statuses.delete("Nitro");
      }
    }
  },

  "Simple": {
    type: "positive",
    decaysPerTurn: 1,
    // damage.js reads this for +25% Normal damage per stack
  },

  // --- NEGATIVE ---

  "Burning": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: {},  // no incoming damage mods from Burning itself
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Burning");
      if (!status) return;
      entity.takeDamage(10 * status.stacks, "Fire", gameState);
      tryReduceStacks(entity, "Burning", 1, "turn_decay", gameState);
    },
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (attack.types?.includes("Water")) {
        tryReduceStacks(entity, "Burning", 2, "elemental", gameState);
      }
    }
  },

  "Shocked": {
    type: "negative",
    decaysPerTurn: 1,
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Shocked");
      if (!status) return;
      entity.takeDamage(10 * status.stacks, "Electric", gameState);
      tryReduceStacks(entity, "Shocked", 1, "turn_decay", gameState);
    },
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (attack.types?.includes("Earth")) {
        tryReduceStacks(entity, "Shocked", 3, "elemental", gameState);
      }
    }
  },

  "Stun": {
    type: "negative",
    decaysPerTurn: 1,
    // turn system checks this and skips the entity's turn
  },

  "Staggered": {
    type: "negative",
    decaysPerTurn: 0,
    registerHitHooks: (entity, pipeline, gameState) => {
        pipeline.register("on_hit", `staggered_${entity.name}`, (ctx) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Staggered")) return;

        ctx.isCrit = true;
        ctx.log.push(`${entity.name} is Staggered — hit is a guaranteed crit!`);
        tryReduceStacks(entity, "Staggered", 1, "hit", gameState);
        });
    }
  },

  "Vulnerable": {
    type: "negative",
    decaysPerTurn: 1,
    // crit resistance reduction read by crit system
  },

  "Poisoned": {
    type: "negative",
    decaysPerTurn: 1,
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Poisoned");
      if (!status) return;
      entity.takeDamage(10 * status.stacks, "Bio", gameState);
      tryReduceStacks(entity, "Poisoned", 1, "turn_decay", gameState);
    }
  },

  "Weak": {
    type: "negative",
    decaysPerTurn: 1,
    onTurnEnd: (entity, data, gameState) => {
      entity.buffs.str = (entity.buffs.str ?? 0) - 0.2;
      entity.buffs.con = (entity.buffs.con ?? 0) - 0.2;
      tryReduceStacks(entity, "Weak", 1, "turn_decay", gameState);
    }
  },

  "Snared": {
    type: "negative",
    decaysPerTurn: 1,
    // SPD and Fast/Melee damage reduction read by getStat and damage.js
  },

  "Rooted": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: { types: { Nature: 1.75 } },
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (attack.types?.includes("Fire")) {
        const stacks = entity.statuses.get("Rooted")?.stacks ?? 0;
        entity.statuses.delete("Rooted");
        applyStatus(entity, "Burning", stacks, gameState);
      }
    }
  },

  "Airborne": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: {
      types: { Wind: 2.0, Electric: 2.0 },
      tags:  { Above: 2.0, Grounded: 0 }
    },
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (attack.tags?.includes("Wind")) return; // Wind does NOT remove stacks
      if (attack.tags?.includes("Heavy") || attack.types?.includes("Earth")) {
        entity.statuses.delete("Airborne");
      } else {
        tryReduceStacks(entity, "Airborne", 1, "turn_decay", gameState);
      }
    }
  },

  "Wet": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: {
      types: { Electric: 1.25, Ice: 1.25, Fire: 0.5, Earth: 0.5 }
    },
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (attack.types?.includes("Fire")) {
        tryReduceStacks(entity, "Wet", 2, "elemental", gameState);
      }
    }
  },

  "Dry": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: {
      types: { Fire: 1.25, Wind: 1.25, Electric: 0.5, Water: 0.5 }
    },
    onHit: (entity, data, attack, attacker, damage, gameState) => {
      if (attack.types?.includes("Water")) {
        tryReduceStacks(entity, "Dry", 2, "elemental", gameState);
      }
    }
  },

  "Tired": {
    type: "negative",
    decaysPerTurn: 1,
    conduitImmune: true,
    // cooldown system checks this and freezes timers
  },

  "Confused": {
    type: "negative",
    decaysPerTurn: 1,
    // turn system picks random action/target when this is present
    // 20% chance to lose all stacks each turn handled in processTurnEnd
  },

  "Charmed": {
    type: "negative",
    decaysPerTurn: 1,
  },

  "Silenced": {
    type: "negative",
    decaysPerTurn: 1,
    // action system restricts to basic attacks only
  },

  "Blind": {
    type: "negative",
    decaysPerTurn: 1,
    // hit resolution applies miss chance per stack
    // all stacks removed when healed
  },

  "Dispel": {
    type: "negative",
    decaysPerTurn: 0,
    onApplied: (entity, stacks, gameState) => {
        for (const [stat, mods] of entity.buffs) {
            for (const mod of mods) {
                if (mod.value > 0) {
                    mod.value -= (stacks * 2 * 0.05);
                    if (mod.value < 0) mod.value = 0;
                }
            }
        }
      entity.statuses.delete("Dispel");
    }
  },

  "Decay": {
    type: "negative",
    decaysPerTurn: 0,
    onApplied: (entity, stacks, gameState) => {
      for (const [statusName] of entity.statuses) {
        const def = statusRegistry[statusName];
        if (def?.type === "positive") {
          tryReduceStacks(entity, statusName, stacks, "decay", gameState);
        }
      }
      entity.statuses.delete("Decay");
    }
  },

  "Limbo": {
    type: "negative",
    decaysPerTurn: 1,
    conduitImmune: true,
    blocksStackLoss: (source) => source === "turn_decay",
  },

  "Conduit": {
    type: "negative",
    decaysPerTurn: 0,
    // when a status is applied to this entity, it transforms into that status
    // handled in applyStatus — if entity has Conduit, consume stacks and clone
  },

  "Diseased": {
    type: "negative",
    decaysPerTurn: 0,  // gains 1 stack per turn instead
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Diseased");
      if (!status) return;
      entity.takeDamage(15 * status.stacks, "Bio", gameState);

      // spread half stacks randomly
      // (spreading logic needs access to all entities, handled in combat loop)

      // gain 1 stack per turn
      status.stacks += 1;
    }
  },

  "Doomed": {
    type: "negative",
    decaysPerTurn: 1,
    conduitImmune: true,
    onTurnEnd: (entity, data, gameState) => {
      if (entity.hasStatus("Unlucky")) {
        entity.currentHp = 0;
        entity.alive = false;
      }
      if (entity.hasStatus("Lucky") || entity.hasStatus("Blessed")) {
        entity.statuses.delete("Doomed");
      }
      tryReduceStacks(entity, "Doomed", 1, "turn_decay", gameState);
    }
  },
};