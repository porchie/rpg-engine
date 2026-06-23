// src/engine/StatusSystem.js

import { passiveRegistry } from "./PassiveRegistry.js";
import { registerHooks, unregisterHooks } from "./Registry.js";
import { resolveSource } from "./damage.js";

// ---------------------------------------------------------------
// tryReduceStacks -- single choke point for ALL stack loss
// source: "turn_decay"|"hit"|"elemental"|"condition"|"passive"|"soothe"|"cleanse"|"dispel"|"decay"
// ---------------------------------------------------------------
export function tryReduceStacks(entity, statusName, amount, source, gameState) {
  const status = entity.statuses.get(statusName);
  if (!status) return false;

  // Field level block (Awaiting Abyss)
  for (const effect of gameState?.fieldEffects ?? []) {
    if (effect.blocksStackLoss?.(source)) return false;
  }

  // Entity level block (Limbo -- blocks turn_decay, never blocks itself)
  if (statusName !== "Limbo" && entity.hasStatus("Limbo")) {
    if (statusRegistry["Limbo"].blocksStackLoss(source)) return false;
  }

  const actualReduction = Math.min(amount, status.stacks);
  status.stacks -= actualReduction;
  console.log(`  [STATUS] ${entity.name}: ${statusName} -${actualReduction} stacks from ${source} (${status.stacks} remaining)`);

  if (status.stacks <= 0) {
    entity.statuses.delete(statusName);
    console.log(`  [STATUS] ${entity.name}: ${statusName} worn off`);
    if (gameState?.systems) unregisterHooks(statusName, entity, gameState.systems);
  }

  return true;
}

// ---------------------------------------------------------------
// applyStatus
// ---------------------------------------------------------------
export function applyStatus(entity, statusName, stacks, gameState) {
  if (stacks <= 0) return;

  // Blessed blocks all incoming status except Blessed itself
  if (entity.hasStatus("Blessed") && statusName !== "Blessed") return;

  // Passive immunity
  const passiveName = entity.passive?.name ?? entity.passive;
  const passiveDef  = passiveName ? passiveRegistry[passiveName] : null;
  if (passiveDef?.immunities?.includes(statusName)) return;

  // Vow of Purity: reduce stacks by 1
  if (passiveDef?.onStatusApplied) {
    stacks = passiveDef.onStatusApplied(stacks);
    if (stacks <= 0) return;
  }

  // Field effect blocks
  for (const effect of gameState?.fieldEffects ?? []) {
    if (effect.disabledStatuses?.includes(statusName)) return;
  }

  // Conduit: transforms all stacks into the incoming status
  if (entity.hasStatus("Conduit")) {
    const def = statusRegistry[statusName];
    if (!def?.conduitImmune && def?.type !== "positive") {
      const conduitStacks = entity.getStatus("Conduit").stacks;
      entity.statuses.delete("Conduit");
      if (gameState?.systems) unregisterHooks("Conduit", entity, gameState.systems);
      stacks += conduitStacks; // use Conduit's stacks for the transformed status
      console.log(`  [STATUS] ${entity.name}: Conduit transforms into ${statusName} (${stacks} stacks)`);
    }
  }

  const def = statusRegistry[statusName];
  if (!def) {
    console.warn(`[STATUS] Unknown status: ${statusName}`);
    return;
  }

  // Blaze Fumes field effect: +1 to all Burning stack applications
  if (statusName === "Burning") {
    for (const effect of gameState?.fieldEffects ?? []) {
      if (effect.blazeFumesActive) {
        stacks += 1;
        console.log(`  [Blaze Fumes] +1 Burning stack bonus!`);
      }
    }
  }

  if (entity.statuses.has(statusName)) {
    entity.statuses.get(statusName).stacks += stacks;
    console.log(`  [STATUS] ${entity.name}: ${statusName} +${stacks} stacks (now ${entity.statuses.get(statusName).stacks})`);
  } else {
    entity.statuses.set(statusName, {
      stacks,
      data: {},
      statModifiers: def.statModifiers ?? null,
    });
    console.log(`  [STATUS] ${entity.name}: gained ${statusName} (${stacks} stacks)`);
    if (gameState?.systems) {
      registerHooks(statusName, entity, gameState.systems, gameState, "status");
    }
  }

  def.onApplied?.(entity, stacks, gameState);

  gameState?.eventBus?.emit("on_status_applied", {
    source: gameState.currentActor ?? null,
    target: entity,
    statusName,
    stacks,
  });
}

// ---------------------------------------------------------------
// processTurnEnd
// ---------------------------------------------------------------
export function processTurnEnd(entity, gameState) {
  // Buff/debuff decay -- 0.05 flat decay per.
  for (const [stat, mods] of entity.buffs) {
    if (stat === "hp") continue;
    for (const mod of mods) {
      const decayRate   = 0.05 + ((mod.decayBonus ?? 0) * 0.05);
      const decayAmount = decayRate;
      if (mod.value > 0) mod.value = Math.max(0, mod.value - decayAmount);
      else               mod.value = Math.min(0, mod.value + decayAmount);
    }
    // Float-safe cleanup
    entity.buffs.set(stat, mods.filter(m => Math.abs(m.value) > 0.0001));
  }

  // Status turn effects -- snapshot to avoid mutation issues
  for (const [statusName, statusData] of [...entity.statuses]) {
    const def = statusRegistry[statusName];
    if (!def) continue;
    def.onTurnEnd?.(entity, statusData, gameState);
    if (def.decaysPerTurn) {
      tryReduceStacks(entity, statusName, def.decaysPerTurn, "turn_decay", gameState);
    }
  }


  gameState?.eventBus?.emit("on_turn_end", { entity });

  if (!entity._tookDamageThisTurn) {
    gameState?.eventBus?.emit("on_turn_end_no_damage", { entity });
  }
  entity._tookDamageThisTurn = false;
}

export function resolveStatusDamage(amount, types, tags, target, gameState) {
  const sources = [];

  // Type resists — one source per type
  for (const type of types ?? []) {
    if (target.typeResists?.[type] !== undefined) {
      sources.push([target.typeResists[type]]);
    }
  }

  // Tag resists — one source per tag
  for (const tag of tags ?? []) {
    if (target.tagResists?.[tag] !== undefined) {
      sources.push([target.tagResists[tag]]);
    }
  }

  // Status damage modifiers — one source per status
  for (const [statusName] of target.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.damageModifiers) continue;
    const mults = [];
    for (const type of types ?? []) {
      if (def.damageModifiers.types?.[type] !== undefined) mults.push(def.damageModifiers.types[type]);
    }
    for (const tag of tags ?? []) {
      if (def.damageModifiers.tags?.[tag] !== undefined) mults.push(def.damageModifiers.tags[tag]);
    }
    if (def.flatDamageMultiplier) mults.push(def.flatDamageMultiplier);
    if (mults.length > 0) sources.push(mults);
  }

  // Passive damage reduction — one source
  const passiveDef = passiveRegistry[target.passive?.name ?? target.passive];
  const passiveReduction = passiveDef?.statusDamageReduction ?? 1;
  if (passiveReduction !== 1) sources.push([passiveReduction]);

  const totalMultiplier = sources.reduce((acc, mults) => acc * resolveSource(mults), 1);

  return Math.max(0, Math.round(amount * totalMultiplier));
}

// ---------------------------------------------------------------
// Status Registry
// ---------------------------------------------------------------
export const statusRegistry = {

  // ============================================================
  // POSITIVE
  // ============================================================

  "Healing": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (["Grossed", "Poisoned", "Diseased"].some(s => ctx.attacker.hasStatus(s))) {
          entity.statuses.delete("Healing");
          unregisterHooks("Healing", entity, gameState.systems);
        }
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Healing");
      if (!status) return;
      entity.heal(entity.maxHp * 0.1 * status.stacks);
      data.turnCounter = (data.turnCounter ?? 0) + 1;
      if (data.turnCounter % 2 === 0) {
        tryReduceStacks(entity, "Healing", 1, "turn_decay", gameState);
      }
    }
  },

  "Lucky": {
    type: "positive",
    decaysPerTurn: 0,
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
    // +25% CRD, +10% CR% per stack -- read by rollCrit
  },

  "Nimble": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {
      pre_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Nimble")) return;
        const dodgeChance = entity.getStatus("Nimble").stacks * 10;
        const dodged = gameState.rollChance
          ? gameState.rollChance(entity, dodgeChance)
          : Math.random() * 100 < dodgeChance;
        if (dodged) {
          ctx.cancelled = true;
          ctx.log.push(`${entity.name} dodges!`);
          tryReduceStacks(entity, "Nimble", 1, "condition", gameState);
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
    // Lethal hit prevention handled in Character.takeDamage
  },

  "Immortal": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Revive handled in KO resolution
  },

  "Unassuming": {
    type: "positive",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Targeting system reads this
  },

  "Empowered": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Empowered");
      if (!status) return;
      entity.addBuff("str", 0.3, "Empowered", gameState);
      entity.addBuff("con", 0.3, "Empowered", gameState);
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
      entity.addBuff("int", 0.3, "Focused", gameState);
      entity.addBuff("res", 0.3, "Focused", gameState);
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
    onApplied: (entity, stacks, gameState) => {
      // Removes Exposed when Protected is applied
      if (entity.hasStatus("Exposed")) {
        entity.statuses.delete("Exposed");
        if (gameState?.systems) unregisterHooks("Exposed", entity, gameState.systems);
        console.log(`  [STATUS] ${entity.name}: Exposed removed by Protected`);
      }
    },
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Protected");
      if (!status) return;
      entity.addBuff("con", 0.3, "Protected", gameState);
      entity.addBuff("res", 0.3, "Protected", gameState);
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
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      // Remove all existing negative statuses when Blessed is applied
      for (const [statusName] of [...entity.statuses]) {
        const def = statusRegistry[statusName];
        if (def?.type === "negative") {
          tryReduceStacks(entity, statusName, 9999, "blessed", gameState);
        }
      }
    }
  },

  "Strange": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const stats = ["str", "int", "con", "res", "spd"];
      const randomStat = stats[Math.floor(Math.random() * stats.length)];
      entity.addBuff(randomStat, 0.2, "Strange", gameState);
      console.log(`  [STATUS] ${entity.name}: Strange grants +20% ${randomStat}`);
      tryReduceStacks(entity, "Strange", 1, "turn_decay", gameState);
    }
  },

  "Nitro": {
    type: "positive",
    decaysPerTurn: 0,
    statModifiers: { spd: 0.35 }, // +35% SPD per stack
    outgoingDamageModifiers: { tags: { Fast: 1.5 } },
    hitHooks: {
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      tryReduceStacks(entity, "Nitro", 1, "turn_decay", gameState);
    }
  },

  "Leadskin": {
    type: "positive",
    decaysPerTurn: 0,
    flatDamageMultiplier: 0.1,  // 90% damage reduction -- all sources
    statModifiers: { spd: -0.25 }, // -25% SPD per stack
    damageModifiers: {
      types: { Fire: 6.0, Electric: 6.0, Energy: 6.0 },
      tags:  { Acidic: 6.0 }
    },
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      tryReduceStacks(entity, "Leadskin", 1, "turn_decay", gameState);
    }
  },

  "Simple": {
    type: "positive",
    decaysPerTurn: 1,
    outgoingDamageModifiers: {}, // +25% Normal per stack 
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!entity.hasStatus("Simple")) return;
        if(!ctx.attack.types?.includes("Normal")) return;
        const simpleStacks = entity.getStatus("Simple").stacks;
        const mult = 1 + (simpleStacks * 0.25);
        ctx.baseDmg *= mult;
      }
    },
    eventHooks: {}
  },

  "Follow-up": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {}
    // Consumed on basic attack use -- TurnEngine checks and grants extra action
  },

  "Runic Atlantis": {
    type: "positive",
    decaysPerTurn: 0,  
    blocksStackLoss: (source) => source !== "turn_decay",
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (ctx.attack._isAugmentHit) return; // prevent recursion
        if (!entity.hasStatus("Runic Atlantis")) return;

        const augmentHit = {
          baseDmg: 15, atkStat: "int", defStat: "res",
          types: ["Water"], tags: ["Ranged", "Sharp", "Front"],
          _isAugmentHit: true,
          inflicts: [{ status: "Riptide", stacks: 1 }], 
        };

        // Queue it as a pending action so it runs through the normal hit path
        ctx.pendingActions.push({
          actor:  entity,
          attack: { ...augmentHit, hits: [augmentHit] }, // wrap so hasExplicitHits = true
          target: ctx.target,
        });
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Runic Atlantis");
      if (!status) return;
      entity.addBuff("str", 0.1, "Runic Atlantis", gameState);
      entity.addBuff("int", 0.1, "Runic Atlantis", gameState);
      tryReduceStacks(entity, "Runic Atlantis", 1, "turn_decay", gameState);
    }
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
    // Removes positive statuses on application (1 per stack)
    onApplied: (entity, stacks, gameState) => {
      for (const [statusName] of [...entity.statuses]) {
        const def = statusRegistry[statusName];
        if (def?.type === "positive") {
          tryReduceStacks(entity, statusName, stacks, "decay", gameState);
        }
      }
      entity.statuses.delete("Decay");
    }
  },

  "Cleanse": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      // Accelerates debuff (negative stat mod) decay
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
    onApplied: (entity, stacks, gameState) => {
      for (const [statusName] of [...entity.statuses]) {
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
    hitHooks: {},
    eventHooks: {}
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
      entity.addBuff("str", 0.3, "Wrath", gameState);
      entity.addBuff("int", 0.3, "Wrath", gameState);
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
        if (entity.hasStatus("Stun") || entity.hasStatus("Freeze") || entity.hasStatus("Fear")) return;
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

  "Chant": {
    type: "positive",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!entity.hasStatus("Chant")) return;
        const allies = gameState.getAllies?.(entity) ?? [];
        for (const ally of allies) {
          if (!ally.alive || ally === entity) continue;
          const basic = ally.basicAttacks?.[0];
          if (!basic) continue;
          ctx.pendingActions.push({
            actor:  ally,
            attack: basic,
            target: ctx.target,
          });
          ctx.log.push(`${ally.name} joins in! (Chant)`);
        }
        tryReduceStacks(entity, "Chant", 1, "condition", gameState);
      }
    },
    eventHooks: {}
  },

  // ============================================================
  // NEGATIVE
  // ============================================================

  "Burning": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.types?.includes("Water")) {
          tryReduceStacks(entity, "Burning", 1, "elemental", gameState);
        }
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Burning");
      if (!status) return;
      const lvlMul = 1+ (entity.level-1) * 0.1;
      const burnDamage = 15 * lvlMul * status.stacks;
      const actual = resolveStatusDamage(burnDamage, ["Fire"], [], entity, gameState);
      const taken = entity.takeDamage(actual, "status");
      gameState?.eventBus?.emit("on_damage_taken", {
        target: entity, damage: taken, source: "status"
      });
      console.log(`  [STATUS] ${entity.name} takes ${taken} Fire damage from Burning`);
      // Wet extinguishes Burning by 1 stack
      if (entity.hasStatus("Wet")) {
        tryReduceStacks(entity, "Burning", 1, "elemental", gameState);
      }
      tryReduceStacks(entity, "Burning", 1, "turn_decay", gameState);
    }
  },

  "Shocked": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: {
      types: { Earth: 1.5 }
    },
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
      const lvlMul = 1+ (entity.level-1) * 0.1;
      const shockDamage = 10 * lvlMul * status.stacks;
      const actual = resolveStatusDamage(shockDamage, ["Electric"], [], entity, gameState);
      const taken = entity.takeDamage(actual, "status");
      gameState?.eventBus?.emit("on_damage_taken", {
        target: entity, damage: taken, source: "status"
      });
      const allies = gameState.getAllies?.(entity) ?? [];
      for (const ally of allies) {
        if (ally.alive && ally !== entity) {
          const lvlMul = 1 + (ally.level-1) * 0.1;
          const chainDamage = 5 * lvlMul * status.stacks;
          const a_actual = resolveStatusDamage(chainDamage, ["Electric"], [], ally, gameState);
          const a_taken = ally.takeDamage(a_actual, "status");
          gameState?.eventBus?.emit("on_damage_taken", {
            target: ally, damage: a_taken, source: "status"
          });
          console.log(`  [STATUS] ${ally.name} takes ${a_taken} Electric Damage from chain lightning`);
        }
      }
      console.log(`  [STATUS] ${entity.name} takes ${taken} Electric damage from Shocked`);
      if (!entity.hasStatus("Wet")) {
        tryReduceStacks(entity, "Shocked", 1, "turn_decay", gameState);
      }
    }
  },

  "Dry": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: {
      types: { Fire: 2.0, Wind: 1.5, Electric: 0.5, Water: 0.5 }
    },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.types?.includes("Water")) {
          tryReduceStacks(entity, "Dry", 2, "elemental", gameState);
        }
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      tryReduceStacks(entity, "Dry", 1, "turn_decay", gameState);
    }
  },

  "Wet": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: {
      types: { Electric: 2.0, Ice: 1.5, Fire: 0.5, Earth: 0.5 }
    },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.types?.includes("Fire")) {
          tryReduceStacks(entity, "Wet", 2, "elemental", gameState);
        }
      }
    },
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      // Immediately converts to Freeze if entity also has Chill
      if (entity.hasStatus("Chill")) {
        entity.statuses.delete("Wet");
        if (gameState?.systems) unregisterHooks("Wet", entity, gameState.systems);
        applyStatus(entity, "Freeze", stacks, gameState);
      }
    },
    onTurnEnd: (entity, data, gameState) => {
      tryReduceStacks(entity, "Wet", 1, "turn_decay", gameState);
    }
  },

  "Stun": {
    type: "negative",
    decaysPerTurn: 1,
    conduitImmune: false,
    hitHooks: {},
    eventHooks: {}
    // Turn engine checks and skips turn
  },

  "Chill": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.attack.types?.includes("Fire")) {
          entity.statuses.delete("Chill");
          unregisterHooks("Chill", entity, gameState.systems);
          console.log(`  [STATUS] ${entity.name}: Chill removed by Fire`);
        }
      }
    },
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      // Converts all Wet stacks to Freeze when Chill is applied
      if (entity.hasStatus("Wet")) {
        const wetStacks = entity.getStatus("Wet").stacks;
        entity.statuses.delete("Wet");
        if (gameState?.systems) unregisterHooks("Wet", entity, gameState.systems);
        applyStatus(entity, "Freeze", wetStacks, gameState);
        console.log(`  [STATUS] ${entity.name}: Wet converted to Freeze by Chill`);
      }
    },
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Chill");
      if (!status) return;
      entity.addBuff("spd", -0.1 * status.stacks, "Chill", gameState);
      tryReduceStacks(entity, "Chill", 1, "turn_decay", gameState);
    }
  },

  "Freeze": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: {
      types: { Fire: 2, Ice: 1.5 },
      tags:  { Heavy: 2, Blunt: 2, Bomb: 2 }
    },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Freeze")) return;
        if (!ctx.attack.types?.includes("Ice")) {
          tryReduceStacks(entity, "Freeze", 1, "hit", gameState);
        }
      }
    },
    onTurnEnd: (entity, data, gameState) => {
      tryReduceStacks(entity, "Freeze", 1, "turn_decay", gameState);
    },
    eventHooks: {},
    // Turn engine checks Freeze and skips turn (same as Stun)
  },

  "Unlucky": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Read by rollChance in TurnEngine
  },

  "Vulnerable": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // takes 25 CRD more per stack and has -10% CR% resistance
  },

  "Poisoned": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    //also reduces healing by 20%
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Poisoned");
      if (!status) return;
      const lvlMul = 1 + (entity.level-1) * 0.1;
      const poiDamage = 10 * lvlMul * status.stacks;
      const actual = resolveStatusDamage(poiDamage, ["Bio"], ["Vile"], entity, gameState);
      const taken = entity.takeDamage(actual, "status");
      gameState?.eventBus?.emit("on_damage_taken", {
        target: entity, damage: taken, source: "status"
      });
      console.log(`  [STATUS] ${entity.name} takes ${taken} Bio damage from Poisoned`);
      tryReduceStacks(entity, "Poisoned", 1, "turn_decay", gameState);
    }
  },

  "Bleed": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Bleed");
      if (!status) return;
      const lvlMul = 1 + (entity.level-1) * 0.1;
      const bldDamage = 15 * lvlMul * status.stacks;
      const actual = resolveStatusDamage(bldDamage, [], [], entity, gameState);
      const taken = entity.takeDamage(actual, "status");
      gameState?.eventBus?.emit("on_damage_taken", {
        target: entity, damage: taken, source: "status"
      });
      console.log(`  [STATUS] ${entity.name} takes ${taken} damage from Bleed`);
      tryReduceStacks(entity, "Bleed", 1, "turn_decay", gameState);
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
        ctx.log.push(`${entity.name} is Staggered -- guaranteed crit!`);
        tryReduceStacks(entity, "Staggered", 1, "hit", gameState);
      }
    },
    eventHooks: {}
  },

  "Confused": {
    type: "negative",
    decaysPerTurn: 0,
    statModifiers: { int: -0.25, str: -0.25 },
    outgoingDamageModifiers: { tags: { Melee: 0.25, Ranged: 0.25 } },
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      // 20% chance to lose all stacks
      if (Math.random() < 0.2) {
        entity.statuses.delete("Confused");
        unregisterHooks("Confused", entity, gameState.systems);
        console.log(`  [STATUS] ${entity.name}: Confused wears off!`);
        return;
      }
      tryReduceStacks(entity, "Confused", 1, "turn_decay", gameState);
    }
  },

  "Silenced": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // pickAction excludes skills and special when Silenced
  },

  "Weak": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Weak");
      if (!status) return;
      entity.addBuff("str", -0.2, "Weak", gameState);
      entity.addBuff("con", -0.2, "Weak", gameState);
      tryReduceStacks(entity, "Weak", 1, "turn_decay", gameState);
    }
  },

  "Unfocused": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Unfocused");
      if (!status) return;
      entity.addBuff("int", -0.2, "Unfocused", gameState);
      entity.addBuff("res", -0.2, "Unfocused", gameState);
      tryReduceStacks(entity, "Unfocused", 1, "turn_decay", gameState);
    }
  },

  "Grossed": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: { types: { Vile: 1.75, Bio: 1.75 } },
    hitHooks: {},
    eventHooks: {}
    // Heal effectiveness reduction handled in Character.heal()
  },

  "Blind": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Miss chance handled in TurnEngine before executeAttack
    // All stacks removed when healed -- handled in Character.heal()
  },

  "Airborne": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: {
      types: { Wind: 2.0, Electric: 1.5},
      tags:  { Above: 2.0, Grounded: 0.0 }
    },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Airborne")) return;
        if (ctx.attack.types?.includes("Wind")) return; // Wind does NOT remove stacks
        if (ctx.attack.tags?.includes("Heavy") || ctx.attack.types?.includes("Earth")) {
          tryReduceStacks(entity, "Airborne", 1, "hit", gameState);
        } 
      }
    },
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      const buried = entity.getStatus("Buried")?.stacks ?? 0;
      if (!buried) return;
      tryReduceStacks(entity, "Buried", buried, "airborne", gameState) 
    },
    onTurnEnd: (entity, data, gameState) => {
      tryReduceStacks(entity, "Airborne", 1, "turn_decay", gameState);
    },
  },

  "Rooted": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: { types: { Nature: 1.75 } },
    outgoingDamageModifiers: { tags: { Melee: 0.5 } },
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

  "Snared": {
    type: "negative",
    decaysPerTurn: 1,
    statModifiers: { spd: -0.2 }, // -20% SPD per stack
    outgoingDamageModifiers: { tags: { Fast: 0.5, Melee: 0.75 } },
    hitHooks: {},
    eventHooks: {}
  },

  "Wither": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {},
    eventHooks: {},
    blocksPositiveBuffs: ["res", "con"],
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Wither");
      if (!status) return;
      const lvlMul = 1+ (entity.level-1) * 0.1;
      const witherDamage = 10 * lvlMul * status.stacks;
      const actual = resolveStatusDamage(witherDamage, ["Dark"], [], entity, gameState);
      const taken = entity.takeDamage(actual, "status");
      gameState?.eventBus?.emit("on_damage_taken", {
        target: entity, damage: taken, source: "status"
      });
      console.log(`  [STATUS] ${entity.name} takes ${taken} Dark damage from Wither`);
      // Remove existing positive RES and CON buffs
      for (const stat of ["res", "con"]) {
        if (entity.buffs.has(stat)) {
          entity.buffs.set(stat, entity.buffs.get(stat).filter(m => m.value <= 0));
        }
      }
      tryReduceStacks(entity, "Wither", 1, "turn_decay", gameState);
    }
    // Wither also PREVENTS new positive RES/CON buffs -- handled in Character.addBuff
  },

  "Glimmer": {
    type: "negative",
    decaysPerTurn: 0,
    statSourceModifiers: { str: 2.0, int: 0.5 }, // 100% more from STR, 50% less from INT
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        tryReduceStacks(entity, "Glimmer", 1, "hit", gameState);
      }
    },
    eventHooks: {}
  },

  "Shimmer": {
    type: "negative",
    decaysPerTurn: 0,
    statSourceModifiers: { int: 2.0, str: 0.5 }, // 100% more from INT, 50% less from STR
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        tryReduceStacks(entity, "Shimmer", 1, "hit", gameState);
      }
    },
    eventHooks: {}
  },

  "Fear": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: { types: { Dark: 1.5 } },
    hitHooks: {},
    eventHooks: {}
    // Cannot use basic attacks -- TurnEngine pickAction checks for Fear
  },

  "Cursed": {
    type: "negative",
    decaysPerTurn: 1,
    damageModifiers: { types: { Holy: 1.5, Dark: 1.25 } },
    hitHooks: {},
    eventHooks: {}
    // Cursed + Unlucky interaction handled in damage.js collectSources
  },

  "Nullified": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: { types: { Void: 1.5 } },
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Nullified");
      if (!status) return;
      // Apply -10% HP as a non-decaying buff
      entity.addBuff("hp", -0.1, "Nullified", gameState);
      gameState?.eventBus?.emit("on_log", { 
        message: `  [STATUS] ${entity.name}: Nullified reduces Max HP to ${entity.maxHp}` 
      });
      tryReduceStacks(entity, "Nullified", 1, "turn_decay", gameState);
    }
  },

  "Exposed": {
    type: "negative",
    decaysPerTurn: 1,
    flatDamageMultiplier: 1.25, // 25% more from all sources
    damageModifiers: {
      types: { Bomb: 1.5 },
      tags: { Above: 1.5 } // additional 50% more Bomb and Above
    },
    hitHooks: {},
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      // Removes Protected when Exposed is applied
      if (entity.hasStatus("Protected")) {
        entity.statuses.delete("Protected");
        if (gameState?.systems) unregisterHooks("Protected", entity, gameState.systems);
        console.log(`  [STATUS] ${entity.name}: Protected removed by Exposed`);
      }
    }
    // Shield bypass handled in Character.takeDamage (checks hasStatus("Exposed"))
  },

  "Buried": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: {
      types: { Earth: 1.5, Wind: 0.5, Electric: 0.5 },
      tags:  { Below: 1.5, Above: 0.5 }
    },
    hitHooks: {},
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      const airborne = entity.getStatus("Airborne")?.stacks ?? 0;
      if (!airborne) return;
      tryReduceStacks(entity, "Airborne", airborne, "buried", gameState) 
    },
    onTurnEnd: (entity, data, gameState) => {
      tryReduceStacks(entity, "Buried", 1, "turn_decay", gameState);
    }
  },

  "Riptide": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: { types: { Water: 1.5 } },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Riptide")) return;
        // Spread 25% of damage to all allies as Water damage
        const spreadPct   = ctx.atlantisRiptideSpread ? 0.5 : 0.25;
        const spreadAmount = Math.floor(ctx.damage * spreadPct);
        if (spreadAmount > 0) {
          const allies = gameState.getAllies?.(entity) ?? [];
          for (const ally of allies) {
            if (ally !== entity && ally.alive) {
              const actual = resolveStatusDamage(spreadAmount, ["Water"], [], ally, gameState);
              const taken = ally.takeDamage(actual, "status");
              gameState?.eventBus?.emit("on_damage_taken", {
                target: ally, damage: taken, source: "status"
              });
              console.log(`  [RIPTIDE] ${ally.name} takes ${taken} Water damage from Riptide spread`);
            }
          }
        }
        tryReduceStacks(entity, "Riptide", 1, "hit", gameState);
      }
    },
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      // Convert all existing Wet stacks to additional Riptide stacks
      if (entity.hasStatus("Wet")) {
        const wetStacks = entity.getStatus("Wet").stacks;
        tryReduceStacks(entity, "Wet", wetStacks, "riptide", gameState)
        // Add wet stacks on top of the Riptide being applied
        const riptide = entity.statuses.get("Riptide");
        if (riptide) riptide.stacks += wetStacks;
        console.log(`  [STATUS] ${entity.name}: ${wetStacks} Wet stacks converted to Riptide`);
      }
    },
    onTurnEnd: (entity, data, gameState) => {
    }
  },


"Overload": {
    type: "negative",
    decaysPerTurn: 0,
    damageModifiers: { types: { Energy: 1.5 } },
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Overload")) return;
        if (!ctx.isCrit) return;
        const status = entity.statuses.get("Overload");
        const allies = gameState.getAlliesAll?.(entity) ?? [];
        for (const ally of allies) {
          if (ally.alive) {
            const lvlMul = 1 + (ally.level-1) * 0.1;
            const overDamage = 60 * lvlMul * status.stacks;
            const actual = resolveStatusDamage(overDamage, ["Energy"], [], ally, gameState);
            const taken = ally.takeDamage(actual, "status");
            gameState?.eventBus?.emit("on_damage_taken", {
              target: ally, damage: taken, source: "status"
            });
            console.log(`  [Overload] ${ally.name} takes ${taken} Energy damage from Overload explosion`);
          }
        }
        tryReduceStacks(entity, "Overload", status.stacks, gameState );
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Overload");
      if (!status) return;
      const lvlMul = 1 + (entity.level-1) * 0.1;
      const overDamage = 25 * lvlMul * status.stacks;
      const actual = resolveStatusDamage(overDamage, ["Energy"], [], entity, gameState);
      const taken = entity.takeDamage(actual, "status");
      gameState?.eventBus?.emit("on_damage_taken", {
        target: entity, damage: taken, source: "status"
      });
      console.log(`  [STATUS] ${entity.name} takes ${taken} Energy damage from Overload`);
    }
  },

  "Tired": {
    type: "negative",
    decaysPerTurn: 1,
    conduitImmune: true,
    hitHooks: {},
    eventHooks: {}
    // Cooldown ticking is skipped when Tired -- TurnEngine checks this
  },

  "Diseased": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        // Contact damage from Diseased entity spreads 1 stack to the target
        if (ctx.attacker !== entity) return;
        if (!entity.hasStatus("Diseased")) return;
        if (!ctx.attack.tags?.includes("Contact")) return;
        applyStatus(ctx.target, "Diseased", 1, gameState);
      }
    },
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      const status = entity.statuses.get("Diseased");
      if (!status) return;
      const lvlMul = 1+ (entity.level-1) * 0.1;
      const diseaseDamage = 15 * lvlMul * status.stacks;
      const actual = resolveStatusDamage(diseaseDamage, ["Bio"], ["Vile"], entity, gameState);
      const taken = entity.takeDamage(actual, "status");
      gameState?.eventBus?.emit("on_damage_taken", {
        target: entity, damage: taken, source: "status"
      });
      console.log(`  [STATUS] ${entity.name} takes ${taken} Bio damage from Diseased`);
      status.stacks += 1;
      console.log(`  [STATUS] ${entity.name}: Diseased grows to ${status.stacks} stacks`);
    }
  },

  "Doomed": {
    type: "negative",
    decaysPerTurn: 0,
    conduitImmune: true,
    flatDamageMultiplier: 2, // 100% more from all sources
    hitHooks: {},
    eventHooks: {},
    onTurnEnd: (entity, data, gameState) => {
      if (entity.hasStatus("Lucky") || entity.hasStatus("Blessed")) {
        entity.statuses.delete("Doomed");
        unregisterHooks("Doomed", entity, gameState?.systems);
        console.log(`  [STATUS] ${entity.name}'s Doomed removed by Lucky/Blessed`);
      }
      tryReduceStacks(entity, "Doomed", 1, "turn_decay", gameState);
    }
  },

  "Conduit": {
    type: "negative",
    decaysPerTurn: 0,
    conduitImmune: true,
    hitHooks: {},
    eventHooks: {}
    // Transformation handled in applyStatus
  },

  "Limbo": {
    type: "negative",
    decaysPerTurn: 1,
    conduitImmune: true,
    blocksStackLoss: (source) => source === "turn_decay",
    hitHooks: {},
    eventHooks: {}
  },

  "Suppressed": {
    type: "negative",
    decaysPerTurn: 1,
    hitHooks: {},
    eventHooks: {}
    // Effect is enforced at hook registration level in Registry.js
  },

  "Fated": {
    type: "negative",
    decaysPerTurn: 0,
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!entity.hasStatus("Fated")) return;
        const stacks = entity.getStatus("Fated").stacks;
        const bonus  = Math.floor(ctx.damage * stacks * 0.1);
        if (bonus <= 0) return;
        entity._fatedDamage = (entity._fatedDamage ?? 0) + bonus;
        gameState?.eventBus?.emit("on_log", {
          message: `  [FATED] ${entity.name} accumulates +${bonus} Fated damage (${stacks} stacks)`
        });
      }   
    },
    eventHooks: {},
    onApplied: (entity, stacks, gameState) => {
      const current = entity.statuses.get("Fated");
      if (!current || current.stacks < 5) return;

      const damage = Math.floor(entity._fatedDamage ?? 0);
      const restore = entity._fatedRestoreHalf ? Math.floor(damage / 2) : 0;
      entity._fatedDamage = 0;
      entity._fatedRestoreHalf = false;

      const actual = resolveStatusDamage(damage, ["Bomb"], [], entity, gameState);
      const taken = entity.takeDamage(actual, "status");
      gameState?.eventBus?.emit("on_log", {
        message: `  [FATED] ${entity.name} suffers ${taken} Fated damage!`
      });
      gameState?.eventBus?.emit("on_damage_taken", {
        target: entity, damage: taken, source: "status"
      });

      tryReduceStacks(entity, "Fated", current.stacks, "condition", gameState);

      // Restore half after detonation if flagged
      if (restore > 0) {
        entity._fatedDamage = restore;
        gameState?.eventBus?.emit("on_log", {
          message: `  [FATED] ${entity.name} retains ${restore} Fated damage.`
        });
      }
    },

    onTurnEnd: (entity, data, gameState) => {
      if (!entity.hasStatus("Fated")) return;
      const current = entity.statuses.get("Fated");
      current.stacks += 1;
      gameState?.eventBus?.emit("on_log", {
        message: `  [FATED] ${entity.name}: Fated grows to ${current.stacks} stacks`
      });
      // Check for detonation after growing
      if (current.stacks >= 5) {
        // Reuse onApplied logic by calling applyStatus with 0 new stacks
        // just to trigger the threshold check
        const damage = Math.floor(entity._fatedDamage ?? 0);
        const restore = entity._fatedRestoreHalf ? Math.floor(damage / 2) : 0;
        entity._fatedDamage = 0;
        entity._fatedRestoreHalf = false;

        const actual = resolveStatusDamage(damage, ["Bomb"], [], entity, gameState);
        const taken = entity.takeDamage(actual, "status");
        gameState?.eventBus?.emit("on_log", {
          message: `  [FATED] ${entity.name} suffers ${taken} Fated damage!`
        });
        gameState?.eventBus?.emit("on_damage_taken", {
          target: entity, damage: taken, source: "status"
        });

        tryReduceStacks(entity, "Fated", current.stacks, "condition", gameState);

        if (restore > 0) {
          entity._fatedDamage = restore;
          gameState?.eventBus?.emit("on_log", {
            message: `  [FATED] ${entity.name} retains ${restore} Fated damage.`
          });
        }
      }
    },
  },



};