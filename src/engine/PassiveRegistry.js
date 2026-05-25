// src/engine/PassiveRegistry.js
//
// Each passive declares:
//   hitHooks   — keyed by pipeline phase (pre_hit / on_hit / post_hit)
//   eventHooks — keyed by event name (on_damage_taken, on_turn_end, etc.)
//   immunities — list of status names this passive blocks entirely
//   onStatusApplied(stacks) — called in applyStatus to modify incoming stack count
//   incomingDamageModifiers / outgoingDamageModifiers — picked up by damage.js
//
// Registry.js wires hitHooks into HitPipeline and eventHooks into EventBus.
// Nothing else needs to be touched when adding a new passive.

import { applyStatus } from "./StatusSystem.js";
import { tryReduceStacks } from "./StatusSystem.js";

export const passiveRegistry = {

  // ---------------------------------------------------------------
  // Swordsman: Willful Power
  // Immune to Tired and Weak. Gain +5% STR whenever any status is applied.
  // ---------------------------------------------------------------
  "willful_power": {
    immunities: ["Tired", "Weak"],
    hitHooks: {},
    eventHooks: {
      "on_status_applied": (ctx, entity, gameState) => {
        // fires for every status applied to anyone — just boost self STR
        entity.addBuff("str", 0.05, "willful_power");
      }
    }
  },

  // ---------------------------------------------------------------
  // Rogue: High Roller
  // Gain Lucky (1) when taking or dealing a hit > 40% of YOUR max HP.
  // ---------------------------------------------------------------
  "high_roller": {
    hitHooks: {},
    eventHooks: {
      "on_damage_taken": (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.damage > entity.maxHp * 0.4) {
          applyStatus(entity, "Lucky", 1, gameState);
        }
      },
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (ctx.damage > entity.maxHp * 0.4) {
          applyStatus(entity, "Lucky", 1, gameState);
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Elf: Natural Cure
  // Loses +1 negative status stack per turn, +1 turn debuff decay per turn.
  // ---------------------------------------------------------------
  "natural_cure": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        // remove 1 stack from the first negative status
        for (const [name] of entity.statuses) {
          const def = statusRegistry[name];
          if (def?.type === "negative") {
            tryReduceStacks(entity, name, 1, "passive", gameState);
            break;
          }
        }
        // signal processTurnEnd to add extra debuff decay
        entity.extraDebuffDecay = (entity.extraDebuffDecay ?? 0) + 1;
      }
    }
  },

  // ---------------------------------------------------------------
  // Wizard: Magituned
  // INT increases when RES increases.
  // ---------------------------------------------------------------
  "magituned": {
    hitHooks: {},
    eventHooks: {
      "on_buff_added": (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.stat === "res") {
          entity.addBuff("int", ctx.value, "magituned");
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Paladin: Vow of Purity
  // Take -1 stack of any incoming status.
  // ---------------------------------------------------------------
  "vow_of_purity": {
    hitHooks: {},
    eventHooks: {},
    onStatusApplied: (stacks) => Math.max(0, stacks - 1),
  },

  // ---------------------------------------------------------------
  // Archer: Bullseye
  // Gain perma +2.5 CR% for every non-crit hit landed.
  // ---------------------------------------------------------------
  "bullseye": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!ctx.isCrit) {
          entity.crit.rate += 2.5;
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Monk: Tranquility
  // Not taking damage in a turn gives next attack 2x base DMG.
  // ---------------------------------------------------------------
  "tranquility": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end_no_damage": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        // damage.js checks and consumes this on first hit
        entity.tempModifiers.push({
          id: "tranquility_bonus",
          baseDmgMultiplier: 2,
          consumeOnUse: true,
        });
      }
    }
  },

  // ---------------------------------------------------------------
  // Dryad: Dendrophile
  // All ally Nature DMG +20%.
  // ---------------------------------------------------------------
  "dendrophile": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker === entity) return; // doesn't affect own damage
        if (ctx.attack?.types?.includes("Nature")) {
          ctx.extraMultiplier = (ctx.extraMultiplier ?? 1) * 1.2;
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Druid: Entangling Forest
  // Damage to the same enemy in the same turn is increased by 50%.
  // ---------------------------------------------------------------
  "entangling_forest": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!entity._hitTargets) entity._hitTargets = new Map();
        const hits = entity._hitTargets.get(ctx.target.name) ?? 0;
        if (hits > 0) ctx.extraMultiplier = (ctx.extraMultiplier ?? 1) * 1.5;
        entity._hitTargets.set(ctx.target.name, hits + 1);
      },
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        entity._hitTargets = new Map();
      }
    }
  },

  // ---------------------------------------------------------------
  // Pyro: Burning Anguish
  // Enemies afflicted with Burning deal 20% less damage.
  // ---------------------------------------------------------------
  "burning_anguish": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        // fires for all damage — reduce if the attacker has Burning
        if (ctx.attacker.hasStatus("Burning")) {
          ctx.extraMultiplier = (ctx.extraMultiplier ?? 1) * 0.8;
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Salamander: Hot Spot
  // Attackers dealing Contact damage are inflicted with Burning (2).
  // ---------------------------------------------------------------
  "hot_spot": {
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!ctx.attack.tags.includes("Contact")) return;
        applyStatus(ctx.attacker, "Burning", 2, gameState);
        ctx.log.push(`${entity.name}'s Hot Spot burns ${ctx.attacker.name}!`);
      }
    },
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Forger: Hot Iron
  // All allies cannot have their STR and CON debuffed.
  // Checked in addBuff rather than hooks.
  // ---------------------------------------------------------------
  "hot_iron": {
    protectsAllies: ["str", "con"],
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Undine: Flowing River
  // Applying any status or buff heals self for 1% Max HP.
  // ---------------------------------------------------------------
  "flowing_river": {
    hitHooks: {},
    eventHooks: {
      "on_status_applied": (ctx, entity, gameState) => {
        if (ctx.source !== entity) return;
        entity.heal(entity.maxHp * 0.01);
      }
    }
  },

  // ---------------------------------------------------------------
  // Spotter: Weakspotting
  // All allies get +10 CR%.
  // Applied once at battle start in TurnEngine, not a hook.
  // ---------------------------------------------------------------
  "weakspotting": {
    onBattleStart: (entity, allies) => {
      for (const ally of allies) {
        ally.crit.rate += 10;
      }
    },
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Symbiote: Symbiotic Growth
  // Gains 25% of Max HP as shield at end of turn.
  // Starts with 25% Max HP shield.
  // Handled in onBattleStart and eventHooks.
  // ---------------------------------------------------------------
  "symbiotic_growth": {
    onBattleStart: (entity) => {
      entity.addShield(entity.maxHp * 0.25);
    },
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        entity.addShield(entity.maxHp * 0.25);
      }
    }
  },

  // ---------------------------------------------------------------
  // Voidcreep: Insecurity
  // Will not be affected by AoE that isn't directly targeted.
  // Checked in targeting/AoE resolution, not a hook.
  // ---------------------------------------------------------------
  "insecurity": {
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Voidreaver: Voraciousness
  // Applies Fear (1) to all enemies when landing a crit.
  // ---------------------------------------------------------------
  "voraciousness": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!ctx.isCrit) return;
        const enemies = gameState.getEnemies(entity);
        for (const enemy of enemies) {
          applyStatus(enemy, "Fear", 1, gameState);
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Voidseeker: Eccentricity
  // Adds +0.02x per stack of status across all enemies for each unique status.
  // Applied as an outgoing damage modifier, recalculated per hit.
  // ---------------------------------------------------------------
  "eccentricity": {
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        const enemies = gameState.getEnemies(entity);
        const uniqueStatuses = new Set();
        let totalStacks = 0;
        for (const enemy of enemies) {
          for (const [name, data] of enemy.statuses) {
            uniqueStatuses.add(name);
            totalStacks += data.stacks;
          }
        }
        // +0.02x per stack per unique status
        const bonus = uniqueStatuses.size * totalStacks * 0.02;
        ctx.baseDmg *= (1 + bonus);
      }
    },
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Voidpest: Elasticity
  // Buffs, debuffs, and multipliers affect it twice.
  // Handled in addBuff and damage.js collectSources.
  // ---------------------------------------------------------------
  "elasticity": {
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Atlassy: Atlantian
  // If afflicted with Wet or Riptide, Normal becomes Water,
  // all attacks 1.5x base DMG, Riptide spreads 50% instead of 25%.
  // ---------------------------------------------------------------
  "atlantian": {
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!entity.hasStatus("Wet") && !entity.hasStatus("Riptide")) return;
        // convert Normal to Water
        ctx.attack = { ...ctx.attack, types: ctx.attack.types.map(t => t === "Normal" ? "Water" : t) };
        ctx.baseDmg *= 1.5;
      }
    },
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Harbinger: Lady Luck
  // When % chances succeed for self or allies, gain +1 Base DMG to all attacks.
  // ---------------------------------------------------------------
  "lady_luck": {
    hitHooks: {},
    eventHooks: {
      "on_chance_succeeded": (ctx, entity, gameState) => {
        entity._baseDmgBonus = (entity._baseDmgBonus ?? 0) + 1;
      }
    }
  },

  // ---------------------------------------------------------------
  // Scout: Hasty Reporting
  // Moves first and gains Haste (1) for the first 2 global turns.
  // Handled at battle start / turn start checks.
  // ---------------------------------------------------------------
  "hasty_reporting": {
    onBattleStart: (entity, allies, gameState) => {
      entity._hastyTurnsRemaining = 2;
    },
    hitHooks: {},
    eventHooks: {
      "on_turn_start": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        if ((entity._hastyTurnsRemaining ?? 0) > 0) {
          applyStatus(entity, "Haste", 1, gameState);
          entity._hastyTurnsRemaining--;
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Robot: Impeccable Exterior
  // Takes 50% less damage from status damage.
  // Handled in takeDamage when source is "status".
  // ---------------------------------------------------------------
  "impeccable_exterior": {
    statusDamageReduction: 0.5,
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Duchess: Royal Privilege
  // Apply Charmed (1) when landing a critical hit.
  // ---------------------------------------------------------------
  "royal_privilege": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!ctx.isCrit) return;
        applyStatus(ctx.target, "Charmed", 1, gameState);
      }
    }
  },
};