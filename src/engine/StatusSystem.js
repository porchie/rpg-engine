// src/engine/StatusSystem.js

import { passiveRegistry } from "./PassiveRegistry.js";
import { registerHooks, unregisterHooks } from "./Registry.js";

// ---------------------------------------------------------------
// tryReduceStacks — single choke point for ALL stack loss
// source: "turn_decay" | "hit" | "elemental" | "condition" | "passive" | "soothe" | "cleanse" | "dispel" | "decay"
// ---------------------------------------------------------------
export function tryReduceStacks(entity, statusName, amount, source, gameState) {
  const status = entity.statuses.get(statusName);
  if (!status) return false;

  // Field level block (Awaiting Abyss blocks everything)
  for (const effect of gameState?.fieldEffects ?? []) {
    if (effect.blocksStackLoss?.(source)) return false;
  }

  // Entity level block (Limbo blocks turn_decay only, never blocks itself)
  if (statusName !== "Limbo" && entity.hasStatus("Limbo")) {
    if (statusRegistry["Limbo"].blocksStackLoss(source)) return false;
  }

  status.stacks -= amount;
  console.log(`  [STATUS] ${entity.name}: ${statusName} -${amount} stacks from ${source} (${status.stacks} remaining)`);

  if (status.stacks <= 0) {
    entity.statuses.delete(statusName);
    console.log(`  [STATUS] ${entity.name}: ${statusName} worn off`);
    if (gameState?.systems) {
      unregisterHooks(statusName, entity, gameState.systems);
    }
  }

  return true;
}

// ---------------------------------------------------------------
// applyStatus — applies stacks, respecting all immunities and blocks
// ---------------------------------------------------------------
export function applyStatus(entity, statusName, stacks, gameState) {
  // Blessed blocks all incoming status except Blessed itself
  if (entity.hasStatus("Blessed") && statusName !== "Blessed") return;

  // Passive immunity check
  const passiveName = entity.passive?.name ?? entity.passive;
  const passiveDef  = passiveName ? passiveRegistry[passiveName] : null;
  if (passiveDef?.immunities?.includes(statusName)) return;

  // Vow of Purity: reduce incoming stacks by 1
  if (passiveDef?.onStatusApplied) {
    stacks = passiveDef.onStatusApplied(stacks);
    if (stacks <= 0) return;
  }

  // Field effect blocks (Awaiting Abyss disables Cleanse, Soothe, Decay, Dispel)
  for (const effect of gameState?.fieldEffects ?? []) {
    if (effect.disabledStatuses?.includes(statusName)) return;
  }

  const def = statusRegistry[statusName];
  if (!def) {
    console.warn(`[STATUS] Unknown status: ${statusName}`);
    return;
  }

  if (entity.statuses.has(statusName)) {
    entity.statuses.get(statusName).stacks += stacks;
    console.log(`  [STATUS] ${entity.name}: ${statusName} +${stacks} stacks (now ${entity.statuses.get(statusName).stacks})`);
  } else {
    entity.statuses.set(statusName, { stacks, data: {} });
    console.log(`  [STATUS] ${entity.name}: gained ${statusName} (${stacks} stacks)`);
    // Wire this status's hooks into all systems
    if (gameState?.systems) {
      registerHooks(statusName, entity, gameState.systems, gameState, "status");
    }
  }

  // Immediate on-application effects (Cleanse, Soothe, Dispel, Decay)
  def.onApplied?.(entity, stacks, gameState);

  // Notify eventBus
  gameState?.eventBus?.emit("on_status_applied", {
    source: gameState.currentActor ?? null,
    target: entity,
    statusName,
    stacks,
  });
}

// ---------------------------------------------------------------
// processTurnEnd — call once per global turn per entity
// ---------------------------------------------------------------
export function processTurnEnd(entity, gameState) {
  // Decay stat buffs/debuffs — 5% of original per turn (+ any bonus decay)
  for (const [stat, mods] of entity.buffs) {
    for (const mod of mods) {
      const decayRate = 0.05 + ((mod.decayBonus ?? 0) * 0.05);
      const decayAmount = Math.abs(mod.original) * decayRate;
      if (mod.value > 0) mod.value = Math.max(0, mod.value - decayAmount);
      else               mod.value = Math.min(0, mod.value + decayAmount);
    }
    // Clean up fully decayed mods
    entity.buffs.set(stat, mods.filter(m => m.value !== 0));
  }

  // Process status turn decay — iterate over a snapshot to avoid mutation issues
  for (const [statusName, statusData] of [...entity.statuses]) {
    const def = statusRegistry[statusName];
    if (!def) continue;

    def.onTurnEnd?.(entity, statusData, gameState);

    if (def.decaysPerTurn) {
      tryReduceStacks(entity, statusName, def.decaysPerTurn, "turn_decay", gameState);
    }
  }

  // Extra debuff decay from Natural Cure passive
  if (entity.extraDebuffDecay) {
    for (const [statusName] of entity.statuses) {
      const def = statusRegistry[statusName];
      if (def?.type === "negative") {
        tryReduceStacks(entity, statusName, entity.extraDebuffDecay, "turn_decay", gameState);
        break; // Natural Cure: only removes from one status
      }
    }
    entity.extraDebuffDecay = 0;
  }

  // Emit turn_end event (used by passives like Tranquility, Entangling Forest)
  gameState?.eventBus?.emit("on_turn_end", { entity });

  // Emit no-damage event for Tranquility
  if (!entity._tookDamageThisTurn) {
    gameState?.eventBus?.emit("on_turn_end_no_damage", { entity });
  }
  entity._tookDamageThisTurn = false;
}

// ---------------------------------------------------------------
// Status Registry
// ---------------------------------------------------------------
export const statusRegistry = {

  // ============================
  // POSITIVE
  // ============================

  "Healing": {
    type: "positive",
    decaysPerTurn: 0, // loses 1 stack every 2 turns manually
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Healing");
      if (!status) return;
      entity.heal(entity.maxHp * 0.1 * status.stacks);
      data.turnCounter = (data.turnCounter ?? 0) + 1;
      if (data.turnCounter % 2 === 0) {
        tryReduceStacks(entity, "Healing", 1, "turn_decay", gameState);
      }
    },
    // loses all stacks when hit by an attacker with Grossed/Poisoned/Diseased
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (["Grossed", "Poisoned", "Diseased"].some(s => ctx.attacker.hasStatus(s))) {
          entity.statuses.delete("Healing");
          unregisterHooks("Healing", entity, gameState.systems);
        }
      }
    }
  },

  "Lucky": {
    type: "positive",
    decaysPerTurn: 0, // consumed by the % chance system
    hitHooks: {},
    eventHooks: {}
  },

  "Haste": {
    type: "positive",
    decaysPerTurn: 0, // consumed after acting
    hitHooks: {},
    eventHooks: {}
  },

  "Valiant": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Crit bonus read by rollCrit in TurnEngine
  },

  "Nimble": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {
      pre_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Nimble")) return;
        const dodgeChance = entity.getStatus("Nimble").stacks * 10;
        if (Math.random() * 100 < dodgeChance) {
          ctx.cancelled = true;
          ctx.log.push(`${entity.name} dodges!`);
          entity.statuses.delete("Nimble");
          unregisterHooks("Nimble", entity, gameState.systems);
        }
      }
    },
    eventHooks: {}
  },

  "Brave": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Lethal hit check in takeDamage
  },

  "Immortal": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Revive check in KO resolution
  },

  "Unassuming": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Targeting system checks this
  },

  "Empowered": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Empowered");
      if (!status) return;
      entity.addBuff("str", 0.3, "Empowered");
      entity.addBuff("con", 0.3, "Empowered");
      tryReduceStacks(entity, "Empowered", 1, "turn_decay", gameState);
    }
  },

  "Focused": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Focused");
      if (!status) return;
      entity.addBuff("int", 0.3, "Focused");
      entity.addBuff("res", 0.3, "Focused");
      tryReduceStacks(entity, "Focused", 1, "turn_decay", gameState);
    }
  },

  "Protected": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Protected")) return;
        // removed by Acidic hits or Vulnerable/Exposed on attacker
        if (
          ctx.attack.tags.includes("Acidic") ||
          ctx.attacker.hasStatus("Vulnerable") ||
          ctx.attacker.hasStatus("Exposed")
        ) {
          entity.statuses.delete("Protected");
          unregisterHooks("Protected", entity, gameState.systems);
        }
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Protected");
      if (!status) return;
      entity.addBuff("con", 0.3, "Protected");
      entity.addBuff("res", 0.3, "Protected");
      tryReduceStacks(entity, "Protected", 1, "turn_decay", gameState);
    }
  },

  "Barrier": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {
      pre_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Barrier")) return;
        const bypasses = ["Back", "Acidic", "Piercing", "Below"];
        if (ctx.attack.tags.some(t => bypasses.includes(t))) return;
        ctx.cancelled = true;
        ctx.log.push(`${entity.name}'s Barrier blocks the hit!`);
        tryReduceStacks(entity, "Barrier", 1, "hit", gameState);
      }
    },
    eventHooks: {}
  },

  "Blessed": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
  },

  "Follow-up": {
    type: "positive",
    decaysPerTurn: 0, // consumed on basic attack use
    hitHooks: {},
    eventHooks: {}
  },

  "Cleanse": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    // Accelerates debuff (negative stat mod) decay on application
    onApplied: (entity, stacks, gameState) => {
      for (const [, mods] of entity.buffs) {
        for (const mod of mods) {
          if (mod.value < 0) mod.decayBonus = (mod.decayBonus ?? 0) + stacks * 2;
        }
      }
      entity.statuses.delete("Cleanse");
    }
  },

  "Soothe": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    // Removes stacks of negative statuses on application
    onApplied: (entity, stacks, gameState) => {
      let remaining = stacks;
      for (const [statusName] of [...entity.statuses]) {
        if (remaining <= 0) break;
        const def = statusRegistry[statusName];
        if (def?.type === "negative") {
          tryReduceStacks(entity, statusName, 1, "soothe", gameState);
          remaining--;
        }
      }
      entity.statuses.delete("Soothe");
    }
  },

  "Targeted": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Targeting system reads this
  },

  "Flash Power": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!entity.hasStatus("Flash Power")) return;
        ctx.baseDmg += ctx.baseDmg * 1.5;
        ctx.log.push(`${entity.name}'s Flash Power surges! (+150% base DMG)`);
        tryReduceStacks(entity, "Flash Power", 1, "hit", gameState);
      }
    },
    eventHooks: {}
  },

  "Wrath": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Wrath");
      if (!status) return;
      entity.addBuff("str", 0.3, "Wrath");
      entity.addBuff("int", 0.3, "Wrath");
      tryReduceStacks(entity, "Wrath", 1, "turn_decay", gameState);
    }
  },

  "Counter": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Counter")) return;
        ctx.pendingActions.push({
          actor: entity,
          attack: entity.basicAttacks[0],
          target: ctx.attacker,
        });
        ctx.log.push(`${entity.name} counters!`);
        tryReduceStacks(entity, "Counter", 1, "hit", gameState);
      }
    },
    eventHooks: {}
  },

  "Nitro": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.tags.includes("Snared")) {
          entity.statuses.delete("Nitro");
          unregisterHooks("Nitro", entity, gameState.systems);
        }
      }
    },
    eventHooks: {}
    // SPD bonus read by getStat, Fast damage bonus by damage.js
  },

  "Simple": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // +25% Normal damage per stack — read by damage.js via outgoingDamageModifiers
  },

  // ============================
  // NEGATIVE
  // ============================

  "Burning": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: {}, // Burning itself has no incoming damage mods
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.types?.includes("Water")) {
          tryReduceStacks(entity, "Burning", 2, "elemental", gameState);
        }
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Burning");
      if (!status) return;
      entity.takeDamage(10 * status.stacks);
      console.log(`  [STATUS] ${entity.name} takes ${10 * status.stacks} Fire damage from Burning`);
      tryReduceStacks(entity, "Burning", 1, "turn_decay", gameState);
    }
  },

  "Shocked": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.types?.includes("Earth")) {
          tryReduceStacks(entity, "Shocked", 3, "elemental", gameState);
        }
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Shocked");
      if (!status) return;
      entity.takeDamage(10 * status.stacks);
      console.log(`  [STATUS] ${entity.name} takes ${10 * status.stacks} Electric damage from Shocked`);
      tryReduceStacks(entity, "Shocked", 1, "turn_decay", gameState);
    }
  },

  "Stun": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Turn engine checks this and skips the entity's turn
  },

  "Staggered": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Staggered")) return;
        ctx.isCrit = true;
        ctx.log.push(`${entity.name} is Staggered — guaranteed crit!`);
        tryReduceStacks(entity, "Staggered", 1, "hit", gameState);
      }
    },
    eventHooks: {}
  },

  "Vulnerable": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // -25% crit resistance per stack — read by rollCrit
  },

  "Poisoned": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Poisoned");
      if (!status) return;
      entity.takeDamage(10 * status.stacks);
      console.log(`  [STATUS] ${entity.name} takes ${10 * status.stacks} Bio damage from Poisoned`);
      tryReduceStacks(entity, "Poisoned", 1, "turn_decay", gameState);
    }
  },

  "Weak": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Weak");
      if (!status) return;
      entity.addBuff("str", -0.2, "Weak");
      entity.addBuff("con", -0.2, "Weak");
      tryReduceStacks(entity, "Weak", 1, "turn_decay", gameState);
    }
  },

  "Snared": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // SPD and Fast/Melee damage reduction read by getStat and damage.js
  },

  "Rooted": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: { types: { Nature: 1.75 } },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!ctx.attack.types?.includes("Fire")) return;
        const stacks = entity.statuses.get("Rooted")?.stacks ?? 0;
        entity.statuses.delete("Rooted");
        unregisterHooks("Rooted", entity, gameState.systems);
        applyStatus(entity, "Burning", stacks, gameState);
      }
    },
    eventHooks: {}
  },

  "Airborne": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: {
      types: { Wind: 2.0, Electric: 2.0 },
      tags:  { Above: 2.0, Grounded: 0 }
    },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Airborne")) return;
        if (ctx.attack.tags?.includes("Wind")) return; // Wind does NOT remove stacks
        if (ctx.attack.tags?.includes("Heavy") || ctx.attack.types?.includes("Earth")) {
          entity.statuses.delete("Airborne");
          unregisterHooks("Airborne", entity, gameState.systems);
        } else {
          tryReduceStacks(entity, "Airborne", 1, "hit", gameState);
        }
      }
    },
    eventHooks: {}
  },

  "Wet": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: {
      types: { Electric: 1.25, Ice: 1.25, Fire: 0.5, Earth: 0.5 }
    },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.types?.includes("Fire")) {
          tryReduceStacks(entity, "Wet", 2, "elemental", gameState);
        }
      }
    },
    eventHooks: {}
  },

  "Dry": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: {
      types: { Fire: 1.25, Wind: 1.25, Electric: 0.5, Water: 0.5 }
    },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.types?.includes("Water")) {
          tryReduceStacks(entity, "Dry", 2, "elemental", gameState);
        }
      }
    },
    eventHooks: {}
  },

  "Tired": {
    type: "negative",
    decaysPerTurn: 1,
    conduitImmune: true,
    hitHooks: {},
    eventHooks: {}
    // Cooldown system checks this and freezes timers
  },

  "Confused": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Turn engine picks random action/target when present
    // 20% chance to lose all stacks per turn handled in processTurnEnd
  },

  "Charmed": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
  },

  "Silenced": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Action system restricts to basic attacks only
  },

  "Blind": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Hit resolution applies miss chance per stack
    // All stacks removed when healed
  },

  "Dispel": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    // Accelerates buff (positive stat mod) decay on application
    onApplied: (entity, stacks, gameState) => {
      for (const [, mods] of entity.buffs) {
        for (const mod of mods) {
          if (mod.value > 0) mod.decayBonus = (mod.decayBonus ?? 0) + stacks * 2;
        }
      }
      entity.statuses.delete("Dispel");
    }
  },

  "Decay": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    // Removes positive statuses on application
    onApplied: (entity, stacks, gameState) => {
      let remaining = stacks;
      for (const [statusName] of [...entity.statuses]) {
        if (remaining <= 0) break;
        const def = statusRegistry[statusName];
        if (def?.type === "positive") {
          entity.statuses.delete(statusName);
          unregisterHooks(statusName, entity, gameState?.systems);
          remaining--;
        }
      }
      entity.statuses.delete("Decay");
    }
  },

  "Limbo": {
    type: "negative",
    decaysPerTurn: 1,
    conduitImmune: true,
    hitHooks: {},
    eventHooks: {},
    blocksStackLoss: (source) => source === "turn_decay",
  },

  "Conduit": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {}
    // When a status is applied to this entity, it transforms into that status.
    // Handled in applyStatus.
  },

  "Diseased": {
    type: "negative",
    decaysPerTurn: 0, // gains 1 stack per turn instead
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Diseased");
      if (!status) return;
      entity.takeDamage(15 * status.stacks);
      console.log(`  [STATUS] ${entity.name} takes ${15 * status.stacks} Bio damage from Diseased`);
      // Spreading handled by combat loop (needs access to all entities)
      status.stacks += 1;
    }
  },

  "Doomed": {
    type: "negative",
    decaysPerTurn: 0,
    conduitImmune: true,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      if (entity.hasStatus("Unlucky")) {
        entity.currentHp = 0;
        entity.alive = false;
        console.log(`  [STATUS] ${entity.name} is instantly killed by Doomed + Unlucky!`);
      }
      if (entity.hasStatus("Lucky") || entity.hasStatus("Blessed")) {
        entity.statuses.delete("Doomed");
        unregisterHooks("Doomed", entity, gameState?.systems);
        console.log(`  [STATUS] ${entity.name}'s Doomed is removed by Lucky/Blessed`);
      }
      tryReduceStacks(entity, "Doomed", 1, "turn_decay", gameState);
    }
  },

  "Staggered": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Staggered")) return;
        ctx.isCrit = true;
        ctx.log.push(`${entity.name} is Staggered — guaranteed crit!`);
        tryReduceStacks(entity, "Staggered", 1, "hit", gameState);
      }
    },
    eventHooks: {}
  },
};