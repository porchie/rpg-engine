// src/engine/PassiveRegistry.js
//
// Each passive declares:
//   hitHooks   -- keyed by pipeline phase (pre_hit / on_hit / post_hit)
//   eventHooks -- keyed by event name (on_damage_taken, on_turn_end, etc.)
//   immunities -- list of status names this passive blocks entirely
//   onStatusApplied(stacks) -- called in applyStatus to modify incoming stack count
//   incomingDamageModifiers / outgoingDamageModifiers -- picked up by damage.js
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
        // fires for every status applied to anyone -- just boost self STR
        entity.addBuff("str", 0.05, "willful_power", gameState);
      }
    }
  },

  // ---------------------------------------------------------------
  // Rogue: High Roller
  // Gain Lucky (4) when taking or dealing a hit > 40% of YOUR max HP.
  // ---------------------------------------------------------------
  "high_roller": {
    hitHooks: {},
    eventHooks: {
      "on_damage_taken": (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.damage > entity.maxHp * 0.4) {
          applyStatus(entity, "Lucky", 4, gameState);
        }
      },
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (ctx.damage > entity.maxHp * 0.4) {
          applyStatus(entity, "Lucky", 4, gameState);
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Elf: Natural Cure
  // Loses +1 negative status stack per turn
  // ---------------------------------------------------------------
  "natural_cure": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        for (const [name] of entity.statuses) {
          const def = statusRegistry[name];
          if (def?.type === "negative") {
            tryReduceStacks(entity, name, 1, "passive", gameState);
          }
        }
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
      "on_buff_added":  (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.stat === "res" && ctx.value > 0) {
          entity.addBuff("int", ctx.value, "magituned", gameState);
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
  // Gain perma +5 CR% and +5 CRD for every non-crit hit landed.
  // ---------------------------------------------------------------
  "bullseye": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!ctx.isCrit) {
          entity.crit.rate += 5;
          entity.crit.damage += 5;
        }
      }
    }
  },

  // ---------------------------------------------------------------
  // Monk: Tranquility
  // Gain Counter (2) on turn end.
  // ---------------------------------------------------------------
  "tranquility": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        applyStatus(entity,"Counter",2,gameState);
      }
    }
  },

  // ---------------------------------------------------------------
  // Dryad: Dendrophile
  // All ally Nature DMG +20%.
  // ---------------------------------------------------------------
  "dendrophile": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        if (!ctx.attack.types?.includes("Nature")) return;
        // Only boost allies' hits (same team as passive holder)
        const allies = gameState.getAllies?.(entity) ?? [];
        if (ctx.attacker !== entity && !allies.includes(ctx.attacker)) return;
        ctx.baseDmg *= 1.20;
      }
    },
    eventHooks: {
    }
  },

  // ---------------------------------------------------------------
  // Druid: Entangling Forest
  // Apply Rooted (2) to a random enemy at the end of the turn
  // ---------------------------------------------------------------
  "entangling_forest": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        const enemies = gameState.getEnemies?.(entity) ?? [];
        if (enemies.length === 0) return;
        const target = enemies[Math.floor(Math.random() * enemies.length)];
        applyStatus(target, "Rooted", 2, gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Entangling Forest] ${target.name} gains Rooted (2)`
        });
      }
    }
  },

  // ---------------------------------------------------------------
  // Pyro: Burning Anguish
  // Enemies afflicted with Burning deal 20% less damage.
  // ---------------------------------------------------------------
  "burning_anguish": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        const enemies = gameState.getEnemies?.(entity) ?? [];
        if (!enemies.includes(ctx.attacker)) return;
        if (!ctx.attacker.hasStatus("Burning")) return;
        ctx.baseDmg *= 0.8;
      }
    },
    eventHooks: {}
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
        entity.heal(entity.maxHp * 0.02, gameState);
      }
    }
  },


  //TODO: fix, if spotter is first to spawn he will not give crit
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
  // Will not be hurt by non direct/targeted damage (aoe hits and status and field)
  // ---------------------------------------------------------------
  "insecurity": {
    hitHooks: {},
    eventHooks: {},
    onBattleStart: (entity, gameState) => {
      entity.damageSourceModifiers.status = 0;
      entity.damageSourceModifiers.field  = 0;
      entity.damageSourceModifiers.aoe    = 0;
    }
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
        bonus *= (1 + (0.05 * stacks));
      }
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
      bonus *= (1 + (0.05 * stacks));
    }
    return {
      "Damage Bonus": `${bonus.toFixed(2)}`,
    };
  },
},



  // ---------------------------------------------------------------
  // Voidpest: Elasticity
  // All multipliers and buffs/debuffs apply twice in calculations.
  // Handled in damage.js collectSources -- sources doubled.
  // Also doubles buff values in addBuff.
  // ---------------------------------------------------------------
  "elasticity": {
    hitHooks: {},
    eventHooks: {
      "on_buff_added":  (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        console.log("elastic buff!");
        entity.addBuff(ctx.stat, ctx.value, "elasticity");
      },
    },
    // damage.js checks for this and doubles all sources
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
    onBattleStart: (entity, gameState) => {
      entity.damageSourceModifiers.status = 0.25;
    },
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Duchess: Royal Privilege
  // Apply Confused (2) when landing a critical hit.
  // ---------------------------------------------------------------
  "royal_privilege": {
    hitHooks: {},
    eventHooks: {
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!ctx.isCrit) return;
        applyStatus(ctx.target, "Confused", 2, gameState);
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
  // HP, STR, CON, RES, INT, and SPD cannot change from buffs/debuffs
  // ---------------------------------------------------------------
  "honorable": {
    protectsStats: ["str", "int", "con", "res", "spd", "hp"],
    hitHooks: {},
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Arsonist: Burning Frenzy
  // Enemies with Burning take 25% more Fire damage.
  // ---------------------------------------------------------------
  "burning_frenzy": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        if (!ctx.attack.types?.includes("Fire")) return;
        if (!ctx.target.hasStatus("Burning")) return;
        // Only boost allies' hits (same team as passive holder)
        const allies = gameState.getAllies?.(entity) ?? [];
        if (ctx.attacker !== entity && !allies.includes(ctx.attacker)) return;
        ctx.baseDmg *= 1.25;
      }
    },
    eventHooks: {}
  },

  // ---------------------------------------------------------------
  // Harbinger: Lady Luck
  // On any % chance success, gain 1 bonus base damage and increases crit rate by 0.5%
  // ---------------------------------------------------------------
  "lady_luck": {
    hitHooks: {},
    eventHooks: {
      // fires for ANY entity's % chance success -- not just self
      "on_chance_succeeded": (ctx, entity, gameState) => {
        entity._baseDmgBonus = (entity._baseDmgBonus ?? 0) + 1;
        entity.crit.rate = (entity.crit.rate ?? 0) + 0.5
        console.log(`  [Lady Luck] ${entity.name} +1 base DMG bonus (total: ${entity._baseDmgBonus})`);
        console.log(`  [Lady Luck] ${entity.name} +0.5 CR% (total: ${entity.crit.rate})`);

      }
    },
    getHoverStats: (entity) => ({
    "Bonus Base DMG": entity._baseDmgBonus ?? 0,
    }),
  },

  // ---------------------------------------------------------------
  // Ruinid: Ruin Engine
  // 10% of missing HP is added to INT and STR. Explodes with a weakened special when killed.
  // ---------------------------------------------------------------
  "ruin_engine": {
    hitHooks: {},
    eventHooks: {
        "on_entity_ko": (ctx, entity, gameState) => {
          if (ctx.entity !== entity) return;
          const enemies = gameState.getEnemies?.(entity) ?? [];
          if (enemies.length === 0) return;
          const baseDmg   = 45;
          for (const enemy of enemies) {
            if (!enemy.alive) continue;
            const dmg = Math.round(
              ((entity.level - 1) / 10 + 1) * baseDmg * (entity.getStat("int") / enemy.getStat("con"))
            );
            console.log(`ruin ${entity.getStat("int")}`);
            const taken = enemy.takeDamage(dmg, "aoe", entity.name);
            gameState.eventBus?.emit("on_log", {
              message: `  [Ruin Engine] ${enemy.name} takes ${taken} damage!`
            });
            gameState.eventBus?.emit("on_damage_taken", { target: enemy, damage: taken, source: "aoe" });
          }
        }
      },
    // Handled directly in Character.getStat
    getHoverStats: (entity) => ({
      "Missing HP": entity.maxHp - entity.currentHp,
      "STR/INT Bonus": `+${Math.floor((entity.maxHp - entity.currentHp) * 0.1)}`,
    }),
  },

  // ---------------------------------------------------------------
  // Priestess: Light of the Night
  // On taking damage, heal for 1% of Max HP.
  // On dealing damage, heal for 1% of Max HP
  // ---------------------------------------------------------------
  "light_of_the_night":{
    hitHooks: {},
    eventHooks: {
      "on_damage_taken": (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        entity.heal(entity.maxHp * 0.01, gameState);
      },
      "on_damage_dealt": (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        entity.heal(entity.maxHp * 0.01, gameState);
      },
    },
  },

  // ---------------------------------------------------------------
  // Alchemist: Experimental Confidence
  // If hit with an attack with more than 3 total tags/types, reduces the base damage by 20%
  // ---------------------------------------------------------------

  "experimental_confidence": {
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        const totalTypes = ctx.attack.types.length + ctx.attack.tags.length;
        if (totalTypes < 4) return;
        ctx.baseDmg *= 0.8
        ctx.log.push(`${entity.name}'s Experimental Confidence reduces ${ctx.attacker.name}'s damage!`);
      }
    },
  },

  // ---------------------------------------------------------------
  // Trekker: Frostbite
  // Enemies with Chill will take 33% more damage.
  // ---------------------------------------------------------------
  "frostbite": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        if (!ctx.target.hasStatus("Chill")) return;
        const allies = gameState.getAllies?.(entity) ?? [];
        if (!allies.includes(ctx.attacker)) return;
        ctx.baseDmg *= 1.33;
      }
    },
    eventHooks: {}
  },

  //=========================
  // Wisp: Cursed Body
  // Attackers dealing Contact Damage will be inflicted with Cursed (2)
  //=========================

  "cursed_body": {
    hitHooks: {
      post_hit: (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (!ctx.attack.tags.includes("Contact")) return;
        applyStatus(ctx.attacker, "Cursed", 2, gameState);
        ctx.log.push(`${entity.name}'s Cursed Body curses ${ctx.attacker.name}!`);
      }
    },
    eventHooks: {}
  },


  //=========================
  // Naysayer: Fated Doom
  // At the end of every turn, pick a random enemy to increase their fatedDamage by INT * 2
  //=========================
  "fated_doom": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        const enemies = gameState.getEnemies?.(entity) ?? [];
        if (enemies.length === 0) return;
        const target = enemies[Math.floor(Math.random() * enemies.length)];
        const amount = Math.floor(entity.getStat("int") * 2);
        target._fatedDamage = (target._fatedDamage ?? 0) + amount;
        gameState.eventBus?.emit("on_log", {
          message: `  [Fated Doom] ${target.name} accumulates ${amount} Fated damage (total: ${target._fatedDamage})`
        });
      }
    }
  },

  //======================
  // Extinguisher: Drenched
  // Will deal 5% more damage to an enemy per stack of Wet
  //======================

  "drenched": {
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        const wetStacks = ctx.target.getStatus("Wet")?.stacks ?? 0;
        const wetMul = 1 + (wetStacks * 0.1);
        ctx.baseDmg *= wetMul;
        ctx.log.push(`${entity.name}'s Drenched increased damage by ${wetStacks * 5}%!`);
      }
    },
    eventHooks: {},
  },

  //======================
  // Miner: Underground Operations
  // When you have Buried, all Front Damage you deal transforms into Below and Normal to Earth
  // and will deal 5% more damage per stack of Buried you and they have.
  //======================

  "underground_operations": {
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!entity.hasStatus("Buried")) return;
        const selfBuried   = entity.getStatus("Buried").stacks;
        const targetBuried = ctx.target.getStatus("Buried")?.stacks ?? 0;
        const totalStacks  = selfBuried + targetBuried;
        ctx.attack = {
          ...ctx.attack,
          types: ctx.attack.types.map(t => t === "Normal" ? "Earth" : t),
          tags: ctx.attack.tags.map(t => t === "Front" ? "Below" : t),
        };
        console.log(totalStacks);
        ctx.baseDmg *= 1 + (totalStacks * 0.05);
      }
    },
    eventHooks: {},
  },

//======================
// Shaman: Earth Spirits
// Whenever Buried is applied, Heal self for 1% Max HP per stack.
//======================
  "earth_spirits":{
    hitHooks: {},
    eventHooks: {
      "on_status_applied": (ctx, entity, gameState) => {
        if (ctx.statusName !== "Buried") return;
        const stks = ctx.stacks;
        entity.heal(entity.getStat("hp") * 0.01 * stks, gameState);
      }
    }
  },

//===================
// Nomad: Uplifting Breeze
// All Allies Hitting enemies who have Airborne with Wind damage will apply Airborne (1).
//===================
  "uplifting_breeze": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        const allies = gameState.getAllies?.(entity) ?? [];
        if (!allies.includes(ctx.attacker)) return;
        if (!ctx.attack.types?.includes("Wind")) return;
        if (!ctx.target.hasStatus("Airborne")) return;
        applyStatus(ctx.target, "Airborne", 1, gameState);
      }
    },
    eventHooks: {}
  },


  //--=-=-=-=--=-=-=-=-=-=-=-=--=--=
  // Lancer: Charging Momentum
  // On action end, increases base SPD by 15%
  //-==-=--==-=--=-=-==-=--===-=--=-

  "charging_momentum": {
    hitHooks: {},
    eventHooks: {
      "on_entity_turn_end": (ctx, entity, gameState) => {
        if(ctx.entity !== entity) return;
        entity.baseStats["spd"] *= 1.15;
        entity.leveledStats["spd"] *= 1.15;
        entity._spdInc = (entity._spdInc ?? 1) * 1.15;
      }
    },
    getHoverStats: (entity) => ({
    "SPD Multiplier": ((entity._spdInc ?? 1)).toFixed(2),
    }),
  },


//======================
// Plasmic: Energy Cell
// On turn end, increase STR and INT by 5%
//======================

  "energy_cell": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if(ctx.entity !== entity) return;
        entity.baseStats["str"] *= 1.05;
        entity.leveledStats["str"] *= 1.05;
        entity.baseStats["int"] *= 1.05;
        entity.leveledStats["int"] *= 1.05;
        entity._strInc = (entity._strInc ?? 1) * 1.05;
        entity._intInc = (entity._intInc ?? 1) * 1.05;

      }
    },

    getHoverStats: (entity) => ({
      "STR Multiplier": ((entity._strInc ?? 1)).toFixed(2),
      "INT Multiplier": ((entity._intInc ?? 1)).toFixed(2),
    }),
  },

  //==============================
  // Voltilizer: Stray Wire
  // When self and allies are applying Shocked, Gain 1V.
  //==============================

  "stray_wire": {
    hitHooks: {},
    eventHooks: {
      "on_status_applied": (ctx, entity, gameState) => {
        if (ctx.statusName !== "Shocked") return;
        const allies = gameState.getAllies?.(entity) ?? [];
        if (!allies.includes(ctx.source)) return;
        entity._voltage = (entity._voltage ?? 0) + 1;
      }
    },
    getHoverStats: (entity) => ({
      "Voltage": entity._voltage ?? 0,
      "Banked Voltage": entity._vbank ?? 0,
    }),
  },

  //==============================
  // Gunner: Steadfast Veteran
  // Immune to Fear, gain Valiant (1) and Brave (1) when being hit for more than 30% of max hp
  //==============================

  "steadfast_veteran": {
    immunities: ["Fear"],
    hitHooks: {},
    eventHooks: {
      "on_damage_taken": (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        if (ctx.damage > entity.maxHp * 0.3) {
          applyStatus(entity, "Valiant", 1, gameState);
          applyStatus(entity, "Brave", 1, gameState);
        }
      },
    }
  },

  //==============================
  // Hunter: Opportunistic
  // Deal 20% more damage to targets with Snared, Freeze, or below 50% hp, each counting seperately
  //==============================
  "opportunistic": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        if (!ctx.attacker === entity) return;
        if (ctx.target.hasStatus("Snared")) ctx.baseDmg *= 1.2;
        if (ctx.target.hasStatus("Freeze")) ctx.baseDmg *= 1.2;
        if ((ctx.target.currentHp / ctx.target.getStat("hp")) < 0.5) ctx.baseDmg *= 1.2;
      }
    },
    eventHooks: {}
  },

  //==============================
  // Disarralion: Disarradiance
  // Gain 5 CRD per unique type of tag used in this battle.
  //==============================
  "disarradiance": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        if (!entity._seenTypes) entity._seenTypes = new Set();
        const sizeBefore = entity._seenTypes.size;

        for (const type of ctx.attack?.types ?? []) entity._seenTypes.add(type);
        for (const tag  of ctx.attack?.tags  ?? []) entity._seenTypes.add(tag);

        const gained = entity._seenTypes.size - sizeBefore;
        if (gained > 0) {
          entity.crit.damage += gained * 5;
          gameState.eventBus?.emit("on_log", {
            message: `  [Disarradiance] ${entity.name} CRD +${gained * 5} -> ${entity.crit.damage} (${entity._seenTypes.size} unique types/tags)`
          });
        }
      }
    },
    eventHooks: {},
    getHoverStats: (entity) => ({
      "Unique Types/Tags": entity._seenTypes?.size ?? 0,
      "CRD Bonus":        `+${(entity._seenTypes?.size ?? 0) * 5}`,
    }),
  },

  //==============================
  // Beefcake: Thick Skin
  // reduces the base damage of incoming attacks by 5
  //==============================

  "thick_skin": {
    hitHooks: {
      "pre_hit": (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        const reduction = 5;
        ctx.baseDmg = Math.max(0, ctx.baseDmg - reduction);
      }
    },
    eventHooks: {},
  },

  //==============================
  // Harpy: Aerial Predator
  // For each stack of Airborne on self, deal 10% more damage
  //==============================

  "aerial_predator": {
    hitHooks: {
      on_hit: (ctx, entity, gameState) => {
        if (ctx.attacker !== entity) return;
        if (!entity.hasStatus("Airborne")) return;
        const selfAir   = entity.getStatus("Airborne").stacks;
        ctx.baseDmg *= 1 + (selfAir * 0.1);  
      }
    },
    eventHooks: {},
    getHoverStats: (entity) => ({
      "Airborne Bonus":        `x${1 + (entity.getStatus("Airborne")?.stacks ?? 0) * 0.1}`,
    }),
  },


  //==============================
  // Android: Cyber Protocol
  // At the end of each turn, gain +20% INT as a buff
  //==============================
  "cyber_protocol": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        entity.addBuff("int", 0.20, "Cyber Protocol", gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Cyber Protocol] ${entity.name} gains +20% INT (total: +${Math.round((entity.buffs.get("int") ?? []).reduce((s, m) => s + m.value, 0) * 100)}%)`
        });
      }
    }, 
  },

  //==============================
  // Dancer: Festive Fervor
  // When any ally uses a special, Dancer gains Chant (1).
  //==============================

  "festive_fervor": {
    hitHooks: {},
    eventHooks: {
      "on_action_taken": (ctx, entity, gameState) => {
        const allies = gameState.getAllies?.(entity) ?? [];
        if (!allies.includes(ctx.entity)) return;
        if (ctx.entity._lastActionType !== "special") return;
        applyStatus(entity, "Chant", 1, gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Festive Fervor] ${entity.name} gains Chant from ${ctx.entity.name}'s special!`
        });
      }
    }
  },

  //==============================
  // Doktor: Infectious
  // When an enemy dies, apply 1 stack of each of their negative statuses to a random enemy (if there is a valid target).
  //==============================

  "infectious": {
    hitHooks: {},
    eventHooks: {
      "on_entity_ko": (ctx, entity, gameState) => {
        const enemies = gameState.getEnemiesAll?.(entity) ?? [];
        if (!enemies.includes(ctx.entity) && ctx.entity !== entity) return;
        if (!enemies.includes(ctx.entity)) return;

        const validTargets = enemies.filter(e => e.alive && e !== ctx.entity);
        if (validTargets.length === 0) return;

        const spreadTarget = validTargets[Math.floor(Math.random() * validTargets.length)];

        for (const [statusName, data] of ctx.entity.statuses) {
          const def = statusRegistry[statusName];
          if (def?.type !== "negative") continue;
          applyStatus(spreadTarget, statusName, 1, gameState);
          gameState.eventBus?.emit("on_log", {
            message: `  [Infectious] ${spreadTarget.name} inherits ${statusName} from ${ctx.entity.name}!`
          });
        }
      }
    }
  },

  //==============================
  // General: Armament Superiority
  // All ally Above damage deals 15% more damage 
  // and will additionally deal 15% more if the target has Exposed
  //==============================

  "armament_superiority": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        const allies = gameState.getAllies?.(entity) ?? [];
        if (!allies.includes(ctx.attacker)) return;
        if (!ctx.attack.tags?.includes("Above")) return;
        let bonus = 1.15;
        if (ctx.target.hasStatus("Exposed")) bonus *= 1.15;
        ctx.baseDmg *= bonus;
      }
    },
    eventHooks: {},
  },

  //==============================
  // Golem: Living Stone
  // Heal for 50% of gained shield
  //==============================

  "living_stone": {
    hitHooks: {},
    eventHooks: {
      "on_shield_applied": (ctx, entity, gameState) => {
        if (ctx.target !== entity) return;
        const healAmount = Math.floor(ctx.amount * 0.5);
        if (healAmount <= 0) return;
        entity.heal(healAmount, gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Living Stone] ${entity.name} heals for ${healAmount} from shield gain`
        });
      }
    },
  },



  //==============================
  // Fridgling: Permafrost
  // When any ally gains shield, apply Chill (1) to a random enemy
  //==============================

  "permafrost": {
    hitHooks: {},
    eventHooks: {
      "on_shield_applied": (ctx, entity, gameState) => {
        const allies = gameState.getAllies?.(entity) ?? [];
        if (!allies.includes(ctx.target)) return;
        const alive = gameState.getEnemies?.(entity) ?? [];
        if (alive.length === 0) return;
        const target = alive[Math.floor(Math.random() * alive.length)];
        applyStatus(target, "Chill", 1, gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Permafrost] ${target.name} is chilled from ${ctx.target.name} gaining shield!`
        });
      }
    },
  },


//=============================
// Necromancer: Undying Legion
// Revives one time at 1 hp when killed.
//=============================
  "undying_legion": {
    hitHooks: {},
    eventHooks: {
      "on_entity_ko": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        if (entity._undyingUsed) return; 
        entity._undyingUsed = true;
        entity.currentHp = 1;
        entity.alive = true;
        gameState.eventBus?.emit("on_log", {
          message: `  [Undying Legion] ${entity.name} refuses to die!`
        });
      }
    },
    getHoverStats: (entity) => ({
      "Revive": entity._undyingUsed ? "Used" : "Ready",
    }),
  },


//=============================
// Deathliege: Dark Hunger
// Summons and self deal +15% damage per stack of Cursed and Fear on target
//=============================

  "dark_hunger": {
    hitHooks: {
      "on_hit": (ctx, entity, gameState) => {
        // Apply to self and owned summons
        const allies = gameState.getAllies?.(entity) ?? [];
        const isOwnedSummon = ctx.attacker._isSummon && ctx.attacker._owner === entity._uid;
        if (ctx.attacker !== entity && !isOwnedSummon) return;
        const cursedStacks = ctx.target.getStatus("Cursed")?.stacks ?? 0;
        const fearStacks   = ctx.target.getStatus("Fear")?.stacks   ?? 0;
        const total = cursedStacks + fearStacks;
        if (total > 0) ctx.baseDmg *= 1 + (total * 0.15);
      }
    },
    eventHooks: {},
  },


//=============================
// Scorpious: Hypertoxin
// Enemies with Poisoned have their Max HP reduced by 5% at the end of the turn
//=============================

  "hypertoxin": {
    hitHooks: {},
    eventHooks: {
      "on_turn_end": (ctx, entity, gameState) => {
        if (ctx.entity !== entity) return;
        const enemies = gameState.getEnemies?.(entity) ?? [];
        for (const enemy of enemies) {
          if (!enemy.alive) continue;
          const poisonStacks = enemy.getStatus("Poisoned")?.stacks ?? 0;
          if (poisonStacks === 0) continue;
          enemy.addBuff("hp", -0.05, "Hypertoxin", gameState);
          gameState.eventBus?.emit("on_log", {
            message: `  [Hypertoxin] ${enemy.name} Max HP reduced by 5% from Poisoned!`
          });
        }
      }
    },
  },
};