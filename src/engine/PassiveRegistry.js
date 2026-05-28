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

import { applyStatus, tryReduceStacks, statusRegistry } from "./StatusSystem.js";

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
  // Applying any status or buff heals self for 2% Max HP.
  // ---------------------------------------------------------------
  "flowing_river": {
    hitHooks: {},
    eventHooks: {
      "on_status_applied": (ctx, entity, gameState) => {
        if (ctx.source !== entity) return;
        entity.heal(entity.maxHp * 0.02);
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
    onBattleStart: (entity, allies, gameState) => {
      entity.addShield(entity.maxHp * 0.25, entity, gameState);
    },
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        entity.addShield(entity.maxHp * 0.25, entity, gameState);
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
  // Adds +0.1x per stack of status across all enemies for each unique status.
  // Applied as an outgoing damage modifier, recalculated per hit.
  // ---------------------------------------------------------------
"eccentricity": {
  hitHooks: {
    on_hit: (ctx, entity, gameState) => {
      if (ctx.attacker !== entity) return;

      const enemies = gameState.getEnemies(entity);

      //  status -> total stacks across all enemies
      const statusStacks = new Map();

      for (const enemy of enemies) {
        for (const [name, data] of enemy.statuses) {
          const current = statusStacks.get(name) ?? 0;
          statusStacks.set(name, current + data.stacks);
        }
      }

      let bonus = 1;

      for (const [, stacks] of statusStacks) {
        bonus *= (1 + (0.1 * stacks));
      }
      console.log(`veeker's bonus ${bonus}`)
      ctx.baseDmg *= bonus;
    }
  },
  eventHooks: {},
  getHoverStats: (entity, gameState) => {
    const enemies = gameState.getEnemies(entity);

    //  status -> total stacks across all enemies
    const statusStacks = new Map();

    for (const enemy of enemies) {
      for (const [name, data] of enemy.statuses) {
        const current = statusStacks.get(name) ?? 0;
        statusStacks.set(name, current + data.stacks);
      }
    }

    let bonus = 1;

    for (const [, stacks] of statusStacks) {
      bonus *= (1 + (0.1 * stacks));
    }
    return {
      "Damage Bonus": `${bonus}`,
    };
  },
},

  // ---------------------------------------------------------------
  // Monk: Karma Sense
  // Deal 1.5x damage to any enemy who has attacked you this turn.
  // Tracked via _attackedMeThisTurn on the defender in takeDamage.
  // Multiplier applied in damage.js collectSources.
  // Reset at end of turn via eventHook.
  // ---------------------------------------------------------------
  "karma_sense": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        entity._attackedMeThisTurn = new Set();
      }
    }
  },

  // ---------------------------------------------------------------
  // Voidpest: Elasticity
  // All multipliers and buffs/debuffs apply twice in calculations.
  // Handled in damage.js collectSources — sources doubled.
  // Also doubles buff values in addBuff.
  // ---------------------------------------------------------------
  "elasticity": {
    hitHooks: {},
    eventHooks: {}
    // damage.js checks for this and doubles all sources
    // addBuff check is in Character.addBuff
  },

  // ---------------------------------------------------------------
  // Atlassy: Atlantian
  // If afflicted with Wet or Riptide, Normal becomes Water,
  // all attacks 2x base DMG, Riptide spreads 50% instead of 25%.
  // ---------------------------------------------------------------
  "atlantian": {
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!entity.hasStatus("Wet") && !entity.hasStatus("Riptide")) return;
        ctx.attack = {
          ...ctx.attack,
          types: ctx.attack.types.map(t => t === "Normal" ? "Water" : t),
        };
        ctx.baseDmg *= 2;
        ctx.atlantisRiptideSpread = true;
      }
    },
    eventHooks: {}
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
  // Takes 75% less damage from status damage.
  // Handled in takeDamage when source is "status".
  // ---------------------------------------------------------------
  "impeccable_exterior": {
    statusDamageReduction: 0.75,
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Duchess: Royal Privilege
  // Apply Confused (1) when landing a critical hit.
  // ---------------------------------------------------------------
  "royal_privilege": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!ctx.isCrit) return;
        applyStatus(ctx.target, "Confused", 1, gameState);
      }
    }
  },

  // ---------------------------------------------------------------
  // Cyborg: Repair Nanobots
  // Heals 10% of Max HP at the end of turn.
  // ---------------------------------------------------------------
  "repair_nanobots": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        const healAmount = Math.floor(entity.maxHp * 0.10);
        entity.heal(healAmount, gameState);
        console.log(`  [Repair Nanobots] ${entity.name} heals for ${healAmount} HP`);
      }
    }
  },

  // ---------------------------------------------------------------
  // Samurai: Honorable
  // Enemies on extra action turns (Haste/Follow-up) cannot target Samurai.
  // Checked in TurnEngine during Haste/Follow-up target selection.
  // ---------------------------------------------------------------
  "honorable": {
    honorable: true,  // flag checked by TurnEngine
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Arsonist: Burning Frenzy
  // Enemies with Burning take 25% more Fire damage.
  // Applied as a per-source multiplier in damage.js collectSources.
  // ---------------------------------------------------------------
  "burning_frenzy": {
    hitHooks: {},
    eventHooks: {},
    // Adds a damage source when attacker has this passive and target has Burning
    // Checked in damage.js collectSources under "Attacker passive outgoing"
    burningFrenzy: true,
  },


  "lady_luck": {
    hitHooks: {},
    eventHooks: {
      // fires for ANY entity's % chance success — not just self
      "on_chance_succeeded": (ctx, entity, gameState) => {
        entity._baseDmgBonus = (entity._baseDmgBonus ?? 0) + 1;
        console.log(`  [Lady Luck] ${entity.name} +1 base DMG bonus (total: ${entity._baseDmgBonus})`);
        console.log(`  [Lady Luck] ${entity.name} +0.5 CR% (total: ${entity.crit.rate})`);

      }
    },
    getHoverStats: (entity) => ({
    "Bonus Base DMG": entity._baseDmgBonus ?? 0,
    }),
  },


  "ruin_engine": {
    hitHooks: {},
    eventHooks: {
        "on_entity_ko": (ctx, entity, gameState) => {
          if (ctx.entity !== entity) return;
          // Auto-fire Supernovae at 80% damage on death
          const enemies = gameState.getEnemies?.(entity) ?? [];
          if (enemies.length === 0) return;
          const belowHalf = entity.currentHp < entity.maxHp * 0.5; // was below half before dying
          const baseDmg   = Math.floor((belowHalf ? 350 : 100) * 0.5);
          for (const enemy of enemies) {
            if (!enemy.alive) continue;
            const dmg = Math.round(
              ((entity.level - 1) / 10 + 1) * baseDmg * (entity.getStat("int") / enemy.getStat("con"))
            );
            enemy.takeDamage(dmg, "hit", entity.name);
            console.log(`  [Ruin Engine] Auto-Supernovae hits ${enemy.name} for ${dmg}!`);
          }
        }
      },
    // Handled directly in Character.getStat
    getHoverStats: (entity) => ({
      "Missing HP": entity.maxHp - entity.currentHp,
      "STR/INT Bonus": `+${Math.floor((entity.maxHp - entity.currentHp) * 0.1)}`,
    }),
  },
};