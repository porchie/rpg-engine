// src/data/attacks.js

import { applyStatus, tryReduceStacks, resolveStatusDamage } from "../engine/StatusSystem.js";
import { statusRegistry } from "../engine/StatusSystem.js";

export const attackRegistry = {
  // dummy test
  "dummy_slap": {
    name: "Dummy slap",
    baseDmg: 1, atkStat: "str", defStat: "con",
    types: [], tags: [],
    inflictAllies: []
  },
  // ==============================================================
  // SWORDSMAN
  // ==============================================================

  "slash": {
    name: "Slash",
    baseDmg: 50, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Front", "Melee", "Grounded"],
  },
  "bash": {
    name: "Bash",
    baseDmg: 35, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Blunt", "Heavy", "Front", "Melee", "Grounded"],
  },
  "heavy_strike": {
    name: "Heavy Strike",
    baseDmg: 85, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Heavy", "Sharp", "Front", "Melee", "Grounded"],
    inflicts: [{ status: "Staggered", stacks: 1 }],
    cooldown: 2,
  },
  "wide_slash": {
    name: "Wide Slash",
    baseDmg: 60, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Melee", "Grounded"],
    targeting: { scope: "row", pool: "front" },
    cooldown: 2,
  },
  "temper": {
    name: "Temper",
    inflictAllies: [
      { status: "Valiant",   stacks: 3, target: "self" },
      { status: "Empowered", stacks: 3, target: "self" },
      { status: "Brave",     stacks: 3, target: "self" },
    ],
    cooldown: 4,
  },
  "blade_storm": {
    name: "Blade Storm",
    hits: Array.from({ length: 8 }, () => ({
      baseDmg: 60, atkStat: "str", defStat: "con",
      types: ["Normal"], tags: ["Sharp", "Front", "Melee", "Grounded"],
    })),
    cooldown: 8,
  },

  // ==============================================================
  // ROGUE
  // ==============================================================

  "stab": {
    name: "Stab",
    baseDmg: 60, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Front", "Melee", "Grounded"],
  },
  "sneak_attack": {
    name: "Sneak Attack",
    baseDmg: 40, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Back", "Grounded", "Melee"],
    targeting: { scope: "single", pool: "anyone" },
  },
  "hemorrhage": {
    name: "Hemorrhage",
    baseDmg: 45, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Melee", "Front"],
    inflicts: [
      { status: "Vulnerable", stacks: 4 },
      { status: "Bleed", stacks: 4 }
    ],
    cooldown: 2,
  },
  "shadestep": {
    name: "Shadestep",
    inflictAllies: [{ status: "Unassuming", stacks: 4, target: "self" }],
    inflictBuffs:  [{ stat: "spd", value: 0.5, target: "self" }],
    cooldown: 4,
  },
  "fakeout": {
    name: "Fakeout",
    targeting: { scope: "single", pool: "back" },
    baseDmg: 55, atkStat: "spd", defStat: "spd",
    types: ["Normal"], tags: ["Fast", "Melee"],
    guaranteedCrit: (attacker, target) => attacker.getStat("spd") > target.getStat("spd"),
    cooldown: 2,
  },
  "lucky_coin": {
    name: "Lucky Coin",
    baseDmg: 250, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Piercing", "Melee"],
    critDamageBonus: 50,
    targeting: { scope: "single", pool: "anyone" },
    cooldown: 7,
  },

  // ==============================================================
  // ELF
  // ==============================================================

  "arrow_shot": {
    name: "Arrow Shot",
    baseDmg: 40, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Ranged", "Front"],
  },
  "breezy_arrow": {
    name: "Breezy Arrow",
    baseDmg: 60, atkStat: "int", defStat: "res",
    targeting: { scope: "single", pool: "back" },
    types: ["Wind"], tags: ["Sharp", "Ranged", "Fast", "Front"],
    inflicts: [{ status: "Stun", stacks: 2 }],
    cooldown: 3,
  },
  "natures_grasp": {
    name: "Nature's Grasp",
    baseDmg: 30, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Grounded", "Below"],
    inflicts: [
      { status: "Rooted", stacks: 2 },
      { status: "Snared", stacks: 2 },
    ],
    cooldown: 2,
  },
  "spirit_arrow": {
    name: "Spirit Arrow",
    baseDmg: 50, atkStat: "str", defStat: "res",
    types: ["Holy"], tags: ["Sharp", "Piercing", "Ranged"],
    inflicts: [{ status: "Weak", stacks: 2 }],
    cooldown: 2,
  },
  "natures_eye": {
    name: "Nature's Eye",
    baseDmg: 90, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Grounded", "Below"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [
      { status: "Snared", stacks: 3, target: "all" },
      { status: "Rooted", stacks: 3, target: "all" },
    ],
    cooldown: 5,
  },

  // ==============================================================
  // WIZARD
  // ==============================================================

  "magic_bolt": {
    name: "Magic Bolt",
    baseDmg: 65, atkStat: "int", defStat: "res",
    types: ["Normal"], tags: ["Magic"],
  },
  "arcana_spike": {
    name: "Arcana Spike",
    baseDmg: 180, atkStat: "int", defStat: "res",
    types: ["Normal"], tags: ["Magic", "Piercing"],
    cooldown: 2,
  },
  "arcane_storm": {
    name: "Arcane Storm",
    baseDmg: 60, atkStat: "int", defStat: "res",
    types: ["Normal"], tags: ["Above", "Magic"],
    targeting: { scope: "all", pool: "front" },
    cooldown: 3,
  },
  "surge_circle": {
    name: "Surge Circle",
    baseDmg: 110, atkStat: "int", defStat: "res",
    types: ["Normal"], tags: ["Below"],
    targeting: { scope: "single", pool: "back" },
    inflictDebuffs: [{ stat: "res", value: -0.3 }],
    cooldown: 3,
  },
  "mana_surge": {
    name: "Mana Surge",
    inflictAllies: [{ status: "Haste", stacks: 1, target: "self" }],
    inflictBuffs:  [{ stat: "int", value: 1.0, target: "self" }],
    reduceCd: { amount: 2, target: "self" },
    cooldown: 10,
  },

  // ==============================================================
  // PALADIN
  // ==============================================================

  "holy_strike": {
    name: "Holy Strike",
    baseDmg: 50, atkStat: "str", defStat: "con",
    types: ["Holy"], tags: ["Blunt", "Front", "Melee", "Grounded", "Heavy"],
  },
  "divine_shield": {
    name: "Divine Shield",
    shieldAllies: { formula: (a) => Math.floor(a.getStat("con") * 3.5), target: "self" },
    inflictAllies: [{ status: "Cleanse", stacks: 2, target: "self" }],
  },
  "holy_breaker": {
    name: "Holy Breaker",
    baseDmg: 45, atkStat: "str", defStat: "con",
    types: ["Holy"], tags: ["Blunt", "Front", "Melee", "Grounded"],
    inflicts: [{ status: "Dispel", stacks: 2 }],
    cooldown: 2,
  },
  "sacred_ground": {
    name: "Sacred Ground",
    inflictAllies: [{ status: "Blessed", stacks: 2, target: "all" }],
    cooldown: 4,
  },
  "radiant_bash": {
    name: "Radiant Bash",
    baseDmg: 75, atkStat: "str", defStat: "con",
    types: ["Holy"], tags: ["Blunt", "Heavy", "Front", "Melee", "Grounded"],
    inflicts: [{ status: "Staggered", stacks: 1 }],
    cooldown: 2,
  },
  "divine_intervention": {
    name: "Divine Intervention",
    onHit: (attacker, primary, gameState) => {
      const allAllies = gameState.getAlliesAll?.(attacker) ?? [];
      const dead = allAllies.filter(a => !a.alive);
      if (dead.length > 0) {
        const target = dead[0];
        target.alive     = true;
        target.currentHp = Math.floor(target.maxHp * 0.5);
        console.log(`  [Divine Intervention] ${target.name} revived to ${target.currentHp}/${target.maxHp} HP!`);
        applyStatus(target, "Blessed",  2, gameState);
        applyStatus(target, "Immortal", 1, gameState);
      } else {
        applyStatus(attacker, "Blessed",  2, gameState);
        applyStatus(attacker, "Immortal", 1, gameState);
      }
    },
    cooldown: 99,
  },

  // ==============================================================
  // ARCHER
  // ==============================================================

  "quick_shot": {
    name: "Quick Shot",
    getHits: (attacker, target, gameState) => {
      const fupStacks = attacker.getStatus("Follow-up")?.stacks ?? 0
      return Array.from({ length: 2 }, () => ({
        baseDmg: 25 + (2 * fupStacks), atkStat: "str", defStat: "con",
        types: ["Normal"], tags: ["Sharp", "Ranged"],
      }));
    },
    hitInfo: ["25 + (2 * Follow-up on self) x2","str","con", ["Normal"], ["Sharp", "Ranged"]],
  },
  "pinning_shot": {
    name: "Pinning Shot",
    baseDmg: 80, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Ranged"],
    inflicts: [{ status: "Snared", stacks: 3 }],
    cooldown: 4,
  },
  "smeared_arrow": {
    name: "Smeared Arrow",
    baseDmg: 85, atkStat: "str", defStat: "con",
    types: ["Bio"], tags: ["Sharp", "Ranged", "Vile"],
    inflicts: [{ status: "Poisoned", stacks: 5 }],
    cooldown: 4,
  },
  "barrage": {
    name: "Barrage",
    getHits: (attacker, target, gameState) => {
      const fupStacks = attacker.getStatus("Follow-up")?.stacks ?? 0
      return Array.from({ length: 4 }, () => ({
        baseDmg: 35 + (5 * fupStacks), atkStat: "str", defStat: "con",
        types: ["Normal"], tags: ["Sharp", "Ranged"],
      }));
    },
    inflictAllies: [{ status: "Follow-up", stacks: 1, target: "self" }],
    description: "Gain Follow-up (1)",
    hitInfo: ["35 + (5 * Follow-up on self) x4","str","con", ["Normal"], ["Sharp", "Ranged"]],
    cooldown: 2,
  },
  "deadeye": {
    name: "Deadeye",
    baseDmg: 130, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Piercing", "Ranged"],
    guaranteedCrit: () => true,
    description: "Guarenteed to crit with +75 CRD, Gain Follow-up (3)",
    critDamageBonus: 75,
    inflictAllies: [{ status: "Follow-up", stacks: 3, target: "self" }],
    cooldown: 8,
  },

  // ==============================================================
  // MONK
  // ==============================================================

  "wind_palm": {
    name: "Wind Palm",
    hits: [
      { baseDmg: 30, atkStat: "str", defStat: "con", types: ["Normal"], tags: ["Contact", "Melee", "Front"] },
      { baseDmg: 55, atkStat: "int", defStat: "res", types: ["Wind"],   tags: ["Magic", "Front"] },
    ],
  },
  "close_quarters_strike": {
    name: "Close Quarters Strike",
    baseDmg: 60, atkStat: "con", defStat: "str",
    types: ["Wind"], tags: ["Contact", "Melee", "Front"],
    cooldown: 2,
  },
  "sky_upper_palm": {
    name: "Sky Upper-palm",
    baseDmg: 90, atkStat: "str", defStat: "con",
    types: ["Wind"], tags: ["Contact", "Melee"],
    inflicts: [{ status: "Airborne", stacks: 3 }],
    cooldown: 2,
  },
  "meditative_trance": {
    name: "Meditative Trance",
    inflictAllies: [
      { status: "Empowered", stacks: 2, target: "self" },
      { status: "Counter",   stacks: 2, target: "self" },
    ],
    cooldown: 5,
  },

  "karmic_strike": {
    name: "Karmic Strike",
    description: "Strike with karmic retribution. Deals double damage if the target killed an ally last turn. 30% chance to inflict Airborne (1) per hit.",
    hitInfo: ["70 x5 (140 x5 if target killed ally)", "con", "con", ["Wind"], ["Contact", "Melee"]],
    getHits: (attacker, target, gameState) => {
      const killedAlly = (gameState.recentKills?.get(target.name) ?? [])
        .some(t => t >= (gameState.globalTurn ?? 1) - 1);
      const baseDmg = killedAlly ? 140 : 70;
      return Array.from({ length: 5 }, () => ({
        baseDmg, atkStat: "con", defStat: "con",
        types: ["Wind"], tags: ["Contact", "Melee"],
        inflicts: [{ status: "Airborne", stacks: 1, chance: 30 }],
      }));
    },
    cooldown: 10,
  },
  // ==============================================================
  // DRYAD
  // ==============================================================

  "root_whip": {
    name: "Root Whip",
    baseDmg: 30, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Grounded"],
  },
  "sprout": {
    name: "Sprout",
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.15), target: "chosen" },
  },
  "bountiful_bloom": {
    name: "Bountiful Bloom",
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.45), target: "all" },
    cooldown: 4,
  },
  "twisting_vines": {
    name: "Twisting Vines",
    baseDmg: 50, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Below", "Grounded"],
    inflicts: [{ status: "Rooted", stacks: 5 }],
    cooldown: 2,
  },
  "forest_guardian": {
    name: "Forest Guardian",
    inflictAllies: [
      { status: "Protected", stacks: 3, target: "chosen" },
      { status: "Barrier",   stacks: 2, target: "chosen" },
      { status: "Healing",   stacks: 1, target: "chosen" },
    ],
    cooldown: 3,
  },
  "eternal_bloom": {
    name: "Eternal Bloom",
    healAllies:     { formula: (a) => a.maxHp, target: "all" },
    inflictEnemies: [{ status: "Tired", stacks: 1, target: "all" }],
    cooldown: 15,
  },

  // ==============================================================
  // DRUID
  // ==============================================================

  "thorn_cannon": {
    name: "Thorn Cannon",
    baseDmg: 65, atkStat: "str", defStat: "con",
    types: ["Nature"], tags: ["Ranged", "Sharp", "Front"],
  },
  "vine_rupture": {
    name: "Vine Rupture",
    baseDmg: 125, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Sharp", "Grounded", "Below"],
    inflicts: [{ status: "Staggered", stacks: 1 }],
    cooldown: 2,
  },
  "razor_leaf": {
    name: "Razor Leaf",
    baseDmg: 85, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Sharp", "Piercing", "Ranged"],
    inflicts: [{ status: "Bleed", stacks: 3 }],
    critDamageBonus: 50,
    cooldown: 3,
  },
  "bramblevine": {
    name: "Bramblevine",
    baseDmg: 70, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Sharp", "Below", "Grounded"],
    inflicts: [
      { status: "Rooted", stacks: 3 },
      { status: "Snared", stacks: 3 },
    ],
    cooldown: 3,
  },
  "overgrown": {
    name: "Overgrown",
    // Activates a field effect that hits all enemies at end of each turn for 6 turns
    description: "Overgrows the field, dealing 60 base Nature Damage to all enemies at the end of the turn for 6 turns",
    fieldEffect: {
      name: "Overgrown",
      duration: 6,
      // Store the attacker reference so we can use their INT stat
      // The hit is resolved in onTurnEnd
      onTurnEnd: (gameState) => {
        const attacker = gameState.overgrown_owner;
        if (!attacker || !attacker.alive) return;
        const allEnemies = gameState.getEnemies?.(attacker) ?? [];
        for (const target of allEnemies) {
          if (!target.alive) continue;
          const dmg = Math.round(
            ((attacker.level - 1) / 10 + 1) * 40
          );
          const actual = resolveStatusDamage(dmg, ["Nature"], ["Grounded", "Below"], target, gameState);
          const taken = target.takeDamage(actual, "field", attacker.name);
          gameState?.eventBus?.emit("on_damage_taken", {
            target: target, damage: taken, source: "status"
          });
          console.log(`  [Overgrown] ${target.name} takes ${taken} Nature damage`);
        }
      },
    },
    // Store owner reference when field effect activates
    onHit: (attacker, primary, gameState) => {
      // Tag the field effect with the owner
      const effect = gameState.fieldEffects[gameState.fieldEffects.length - 1];
      if (effect) effect.name_owner = attacker.name;
      gameState.overgrown_owner = attacker;
    },
    cooldown: 12,
  },

  // ==============================================================
  // PYRO
  // ==============================================================

  "flame_jet": {
    name: "Flame Jet",
    hits: Array.from({ length: 5 }, () => ({
      baseDmg: 10, atkStat: "int", defStat: "res",
      types: ["Fire"], tags: ["Magic", "Front"],
      inflicts: [{ status: "Burning", stacks: 1, chance: 75 }],
    })),
  },
  "total_torch": {
    name: "Total Torch",
    hits: Array.from({ length: 10 }, () => ({
      baseDmg: 10, atkStat: "int", defStat: "res",
      types: ["Fire"], tags: ["Magic"],
      inflicts: [{ status: "Burning", stacks: 1, chance: 75 }],
    })),
    cooldown: 2,
  },
  "flame_burst": {
    name: "Flame Burst",
    baseDmg: 75, atkStat: "int", defStat: "res",
    types: ["Fire"], tags: ["Magic"],
    inflicts: [{ status: "Burning", stacks: 4 }],
    cooldown: 3,
  },
  "blaze_fumes": {
    name: "Blaze Fumes",
    // Hits all enemies with Dry(2) + activates a field effect for 2 turns
    // that adds +1 to every Burning stack application
    targeting: { scope: "all", pool: "front" },
    baseDmg: 0, atkStat: "int", defStat: "res",   // 0 dmg -- just the effects
    types: ["Fire"], tags: ["Magic"],
    inflictEnemies: [{ status: "Dry", stacks: 2, target: "all" }],
    fieldEffect: {
      name: "Blaze Fumes",
      duration: 3,
      // Intercepts Burning applications and adds +1 stack
      blazeFumesActive: true,
    },
    cooldown: 4,
  },
  "flambraze": {
    name: "Flamb-raze",
    description: "Removes all Burning and deals extra Fire damage based on Burning stacks",
    hitInfo: ["50 + (50 * Burning) + 30", "str,int", "con,res", ["Normal", "Fire"],  ["Sharp", "Heavy", "Front", "Melee", "Grounded", "Magic"]],
    getHits: (attacker, target, gameState) => {
      const burning = target.getStatus("Burning")?.stacks ?? 0;
      const fireDmg = (50 * burning) + 30;
      console.log(`  [Flamb-raze] ${burning} Burning stacks -> Fire base DMG: ${fireDmg}`);
      return [
        {
          baseDmg: 50, atkStat: "str", defStat: "con",
          types: ["Normal"], tags: ["Sharp", "Heavy", "Front", "Melee", "Grounded"],
        },
        {
          baseDmg: fireDmg, atkStat: "int", defStat: "res",
          types: ["Fire"], tags: ["Magic"],
        },
      ];
    },
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!target) return;
      const burning = target.getStatus("Burning");
      if (burning) {
        tryReduceStacks(target, "Burning", burning.stacks, "condition", gameState);
        console.log(`  [Flamb-raze] All Burning stacks consumed.`);
      }
    },
    cooldown: 8,
  },

  // ==============================================================
  // SALAMANDER
  // ==============================================================

  "swipe": {
    name: "Swipe",
    baseDmg: 40, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Melee", "Contact", "Grounded"],
  },
  "spit": {
    name: "Spit",
    baseDmg: 25, atkStat: "str", defStat: "res",
    types: ["Fire"], tags: ["Acidic", "Ranged", "Front"],
    inflicts: [{ status: "Burning", stacks: 1, chance: 50 }],
    inflictDebuffs: [{ stat: "con", value: -0.2, chance: 50 }],
  },
  "scorching_breath": {
    name: "Scorching Breath",
    baseDmg: 50, atkStat: "str", defStat: "res",
    types: ["Fire"], tags: ["Acidic", "Ranged", "Front"],
    inflicts: [{ status: "Burning", stacks: 1 }],
    inflictDebuffs: [
      { stat: "res", value: -0.25 },
      { stat: "con", value: -0.25 },
    ],
    cooldown: 2,
  },
  "slick_skin": {
    name: "Slick Skin",
    healAllies:   { formula: (a) => Math.floor(a.maxHp * 0.25), target: "self" },
    inflictAllies: [
      { status: "Protected", stacks: 3, target: "self" },
      { status: "Healing", stacks: 1, target: "self"},
    ],
    cooldown: 3,
  },
  "magma_rake": {
    name: "Magma Rake",
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 40, atkStat: "str", defStat: "con",
      types: ["Earth"], tags: ["Below", "Grounded"],
      inflicts: [
        { status: "Dry",     stacks: 2, chance: 75 },
        { status: "Burning", stacks: 2, chance: 75 },
      ],
    })),
    cooldown: 3,
  },
  "hot_drop": {
    name: "Hot Drop",
    onHit: (attacker, primary, gameState) => {
      const tailHp  = Math.floor(attacker.baseStats["hp"] * 0.75);
      const teamKey = gameState.isPlayerTeam?.(attacker) ? "player" : "enemy";
      const tail = {
        name: `${attacker.name}'s Tail`,
        level: attacker.level,
        stats: { hp: tailHp, spd: 1, str: 1, int: 1, con: Math.floor(tailHp/10), res: Math.floor(tailHp/10) },
        crit: { rate: 0, damage: 0 },
        typeResists: {}, tagResists: {},
        passive: null, row: attacker.row,
        basicAttacks: [],
        skills: [],
        row: "front",
        special: null,
        _isSummon: true,
        _owner: attacker._uid,
      };
      const spawned = gameState.spawnEntity?.(tail, teamKey);
      if (spawned) {
        applyStatus(spawned, "Targeted", 3, gameState);
      }
    },
    cooldown: 20,
  },

  // ==============================================================
  // VOIDPEST
  // ==============================================================

  "goop_lobber": {
    name: "Goop Lobber",
    baseDmg: 45, atkStat: "str", defStat: "res",
    types: ["Dark"], tags: ["Ranged"],
    inflicts: [{ status: "Blind", stacks: 2 }],
  },
  "consolidate": {
    name: "Consolidate",
    healAllies:   { formula: (a) => Math.floor(a.maxHp * 0.05), target: "self" },
    shieldAllies: { formula: (a) => Math.floor(2 * (a.getStat("con") + a.getStat("res"))), target: "self" },
  },
  "malleable_goo": {
    name: "Malleable Goo",
    targeting: { scope: "single", pool: "front", canTargetAllies: true },
    description: "Deals damage and inflicts Conduit (2) or heals allies",
    hitInfo: ["65", "str", "res",["Void"],["Ranged"]],
    getHits: (attacker, target, gameState) => {
      const allies = gameState.getAllies?.(attacker) ?? [];
      if (allies.includes(target)) return []; // no damage vs allies
      return [{
        baseDmg: 65, atkStat: "str", defStat: "res",
        types: ["Void"], tags: ["Ranged"],
      }];
    },
    inflicts: [{ status: "Conduit", stacks: 2 }],
    inflictDebuffs: [
      { stat: "str", value: -0.35 },
      { stat: "int", value: -0.35 },
    ],
    allyEffect: {
      healAllies: {
        formula: (attacker) => attacker.getStat("hp") * 0.1,
        target: "chosen",
      },
    },
    cooldown: 2,
  },
  // "nullish_gaze": {
  //   name: "Nullish Gaze",
  //   // vs enemies: flat 8% max HP damage + Limbo(1) + observation + unlucky
  //   // vs allies:  heal for INT * 4 (no damage, no Limbo)
  //   targeting: { scope: "single", pool: "back", canTargetAllies: true },
  //   getHits: (attacker, target, gameState) => {
  //     const allies = gameState.getAlliesAll?.(attacker) ?? [];
  //     if (allies.includes(target)) return []; // no damage vs allies
  //     return [{
  //       baseDmg: Math.floor(target.maxHp * 0.08),
  //       skipStatRatio: true,
  //       types: ["Void"], tags: ["Magic"],
  //     }];
  //   },
  //   inflicts: [{ status: "Limbo", stacks: 1 },
  //              { status: "Unlucky", stacks: 1 }
  //   ],
  //   emitsEvent: { name: "on_observation", payload: (a) => ({ entity: a }) },
  //   allyEffect: {
  //     healAllies: {
  //       formula: (attacker) => attacker.getStat("int") * 8,
  //       target: "chosen",
  //     },
  //   },
  //   cooldown: 1,
  // },

  "void_rain_pest": {
    name: "Void Rain",
    baseDmg: 35, atkStat: "str", defStat: "res",
    types: ["Void"], tags: ["Above", "Ranged"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [{ status: "Conduit", stacks: 2, target: "all" }],
    cooldown: 3,
  },
  "gelatinitity": {
    name: "Gelatinitity",
    inflictBuffs: [
      { stat: "con", value: 0.35, target: "self" },
      { stat: "res", value: 0.35, target: "self" },
    ],
    shieldAllies: {
      formula: (a) => Math.floor( (a.getStat("con") + a.getStat("res")) * 4.5),
      target: "self",
    },
    cooldown: 4,
  },
  "ravenous_void": {
    name: "Ravenous Void",
    targeting: { scope: "all", pool: "front" },
    description: "Heals for the damage dealt",
    baseDmg: 10, atkStat: "hp", defStat: "con+res+spd",
    types: ["Void"], tags: ["Contact"],

    inflictEnemies: [{ status: "Conduit", stacks: 2, target: "all" }],
    onHit: (attacker, primary, gameState, totalDamage) => {
      attacker.heal(totalDamage ?? 0, gameState);
      console.log(`  [Ravenous Void] ${attacker.name} heals for ${totalDamage ?? 0}`);
    },
    cooldown: 10,
  },

  // ==============================================================
  // VOIDREAVER
  // ==============================================================

  "umbral_slice": {
    name: "Umbral Slice",
    hits: Array.from({ length: 2 }, () => ({
      baseDmg: 45, atkStat: "str", defStat: "con",
      types: ["Dark", "Void"], tags: ["Sharp", "Melee", "Contact", "Grounded", "Front"], 
      inflicts: [{ status: "Bleed", stacks: 1 }],
    })),
    inflictsOnCrit: [{ status: "Wither", stacks: 2 }],
  },
  "void_slash": {
    name: "Void Slash",
    baseDmg: 110, atkStat: "str", defStat: "con",
    types: ["Void"], tags: ["Sharp", "Melee", "Contact", "Fast"],
    inflicts: [{ status: "Nullified", stacks: 1 }],
    cooldown: 2,
  },
  "acuity": {
    name: "Acuity",
    inflictAllies:  [{ status: "Valiant", stacks: 3, target: "self" }],
    inflictBuffs:   [{ stat: "str", value: 0.75, target: "self" }],
    inflictEnemies: [{ status: "Fear", stacks: 1, target: "all" }],
    cooldown: 3,
  },
  "rift_impalement": {
    name: "Rift Impalement",
    baseDmg: 110, atkStat: "str", defStat: "con",
    types: ["Dark", "Void"], tags: ["Back", "Piercing", "Sharp", "Melee", "Contact"],
    inflicts: [{ status: "Nullified", stacks: 1 }],
    targeting: { scope: "single", pool: "anyone" },
    cooldown: 3,
  },
  "reality_ripper": {
    name: "Reality Ripper",
    baseDmg: 450, atkStat: "str", defStat: "con",
    types: ["Void"], tags: ["Sharp", "Piercing"],
    inflicts: [
      { status: "Nullified", stacks: 3 },
      { status: "Wither",    stacks: 5 },
      { status: "Doomed",    stacks: 4 },
    ],
    cooldown: 99,
  },

  // ==============================================================
  // VOIDCREEP
  // ==============================================================

  "observe": {
    name: "Observe",
    description: "Counts as observing",
    baseDmg: 55, atkStat: "int", defStat: "res",
    types: ["Void"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    emitsEvent: { name: "on_observation", payload: (a) => ({ entity: a }) },
  },
  "void_curse": {
    name: "Void Curse",
    baseDmg: 105, atkStat: "int", defStat: "res",
    types: ["Void"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [{ status: "Nullified", stacks: 4 }],
    cooldown: 2,
  },
  "counterintuitivity": {
    name: "Counterintuitivity",
    baseDmg: 1, atkStat: "int", defStat: "res",
    types: ["Void"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    onHit: (attacker, target, gameState) => {
      if (!target) return;
      const stacks = target._lastActionType === "skill" ? 5 : 2;
      applyStatus(target, "Silenced", stacks, gameState);
    },
    cooldown: 2,
  },
  "nullish_gaze": {
    name: "Nullish Gaze",
    // vs enemies: flat 8% max HP damage + Limbo(1) + observation + unlucky
    // vs allies:  heal for INT * 4 (no damage, no Limbo)
    targeting: { scope: "single", pool: "back", canTargetAllies: true },
    description: "Deals % based damage or heals allies. Counts as observing",
    hitInfo: ["8% of target HP","--","--",["Void"],["Magic"]],
    getHits: (attacker, target, gameState) => {
      const allies = gameState.getAllies?.(attacker) ?? [];
      if (allies.includes(target)) return []; // no damage vs allies
      return [{
        baseDmg: Math.floor(target.maxHp * 0.08),
        skipStatRatio: true,
        types: ["Void"], tags: ["Magic"],
      }];
    },
    inflicts: [{ status: "Limbo", stacks: 1 },
               { status: "Unlucky", stacks: 1 }
    ],
    emitsEvent: { name: "on_observation", payload: (a) => ({ entity: a }) },
    allyEffect: {
      healAllies: {
        formula: (attacker) => attacker.getStat("int") * 8,
        target: "chosen",
      },
    },
    cooldown: 1,
  },
  "awaiting_abyss": {
    name: "Awaiting Abyss",
    fieldEffect: {
      name: "Awaiting Abyss",
      duration: 5,
      blocksStackLoss: () => true,
      disabledStatuses: ["Cleanse", "Soothe", "Decay", "Dispel"],
    },
    cooldown: 10,
  },

  // ==============================================================
  // VOIDSEEKER
  // ==============================================================

  "tendril_lash": {
    name: "Tendril Lash",
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 35, atkStat: "str", defStat: "con",
      types: ["Void"], tags: ["Contact"],
    })),
  },
  "void_bolt": {
    name: "Void Bolt",
    baseDmg: 45, atkStat: "int", defStat: "res",
    types: ["Void"], tags: ["Magic", "Front"],
    inflictDebuffs: [
      { stat: "res", value: -0.2 },
      { stat: "int", value: -0.2 },
    ],
    inflicts: [{ status: "Nullified", stacks: 1 }],
  },
  "void_swirl": {
    name: "Void Swirl",
    baseDmg: 75, atkStat: "int", defStat: "res",
    types: ["Void"], tags: ["Magic"],
    targeting: { scope: "row", pool: "back" },
    inflictEnemies: [{ status: "Nullified", stacks: 2, target: "all" }],
    cooldown: 3,
  },
  "tendrility": {
    name: "Tendrility",
    hits: [
      { baseDmg: 55, atkStat: "str", defStat: "con", types: ["Void"], tags: ["Contact"] },
      { baseDmg: 65, atkStat: "int", defStat: "int", types: ["Void"], tags: ["Magic"] },
    ],
    inflicts: [
      { status: "Snared", stacks: 2 },
      { status: "Fear",   stacks: 2 },
    ],
    cooldown: 3,
  },
  "void_pulse": {
    name: "Void Pulse",
    baseDmg: 145, atkStat: "int", defStat: "res",
    types: ["Void"], tags: ["Magic"],
    inflicts: [{ status: "Limbo", stacks: 1 }],
    cooldown: 2,
  },
  "seeker_of_absence": {
    name: "Seeker of Absence",
    targeting: { scope: "all", pool: "front" },
    description: "Deals more damage and an extra hit for each unique status on an enemy.",
    hitInfo: ["75 + (2 * uniqueStatuses)  xStatuses+1","int","res",["Void"],["Magic", "Above"]],
    getHits: (attacker, target) => {
      const uniqueCount = target.statuses.size;
      const baseDmg    = 75 + 2 * uniqueCount;
      const hitCount   = Math.max(1, 1 + uniqueCount);
      return Array.from({ length: hitCount }, () => ({
        baseDmg, atkStat: "int", defStat: "res",
        types: ["Void"], tags: ["Magic", "Above"],
      }));
    },
    cooldown: 6,
  },

  // ==============================================================
  // FORGER
  // ==============================================================

  "hot_coals": {
    name: "Hot Coals",
    baseDmg: 30, atkStat: "str", defStat: "con",
    types: ["Fire"], tags: ["Ranged", "Grounded"],
    inflicts: [{ status: "Burning", stacks: 1, chance: 50 }],
  },

  "smith": {
    name: "Smith",
    // vs enemies: damage. vs allies: shield = 40 + STR*2
    baseDmg: 40, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Heavy", "Blunt", "Melee", "Grounded"],
    targeting: { scope: "single", pool: "front", canTargetAllies: true },
    allyEffect: {
      shieldAllies: { formula: (a) => Math.floor(a.getStat("str") * 5), target: "chosen" },
    },
  },

  "reforge": {
    name: "Reforge",
    // Reduce a chosen ally's cooldowns by 1 turn
    targeting: { scope: "single", pool: "front", canTargetAllies: true },
    allyEffect: { reduceCd: { amount: 1, target: "self" } },
    // Also works as utility vs self
    reduceCd: { amount: 1, target: "chosen" },
    cooldown: 1,
  },

  "fire_up": {
    name: "Fire Up",
    // Apply Fire Up status to an ally -- TurnEngine checks on next attack dealt
    inflictAllies: [{ status: "Flash Power", stacks: 1, target: "chosen" }],
    cooldown: 3,
  },

  "heavy_smash": {
    name: "Heavy Smash",
    baseDmg: 150, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Heavy", "Melee", "Grounded"],
    inflicts: [{ status: "Staggered", stacks: 2 }],
    inflictAllies: [{ status: "Tired", stacks: 1, target: "self" }],
    cooldown: 3,
  },

  "overforge": {
    name: "Overforge",
    // Give all allies shield (100 + STR*10) and accelerate their CDs by 1
    shieldAllies: { formula: Math.floor((a) => a.getStat("str") * 15), target: "all" },
    reduceCd: { amount: 1, target: "all" },
    cooldown: 5,
  },

  // ==============================================================
  // UNDINE
  // ==============================================================

  "water_stream": {
    name: "Water Stream",
    baseDmg: 45, atkStat: "int", defStat: "con",
    types: ["Water"], tags: ["Ranged", "Front"],
    inflicts: [{ status: "Wet", stacks: 1 }],
  },

  "refreshing_stream": {
    name: "Refreshing Stream",
    // Heal a chosen ally for 5% max HP + Soothe(1)
    healAllies:    { formula: (a) => Math.floor(a.maxHp * 0.05), target: "chosen" },
    inflictAllies: [{ status: "Soothe", stacks: 1, target: "chosen" }],
  },

  "soothing_wellspring": {
    name: "Soothing Wellspring",
    // Heal chosen ally for 30% max HP, Soothe(3), +20% SPD, Wet(2)
    healAllies:    { formula: (a) => Math.floor(a.maxHp * 0.30), target: "chosen" },
    inflictAllies: [
      { status: "Soothe", stacks: 3, target: "chosen" },
      { status: "Wet",    stacks: 2, target: "chosen" },
    ],
    inflictBuffs:  [{ stat: "spd", value: 0.25, target: "chosen" }],
    cooldown: 2,
  },

  "spring_geyser": {
    name: "Spring Geyser",
    baseDmg: 75, atkStat: "int", defStat: "con",
    types: ["Water"], tags: ["Below", "Magic"],
    inflicts: [{ status: "Wet", stacks: 4 }],
    inflictEnemies: [{ status: "Wet", stacks: 2, target: "all" }],
    inflictAllies:  [{ status: "Wet", stacks: 2, target: "all" }],
    cooldown: 3,
  },

  "water_bubble": {
    name: "Water Bubble",
    // Shield ally: 90 + INT*10, bonus 25% per Wet stack the ally has
    // +20% CON and RES
    shieldAllies: {
      formula: (attacker, chosenAlly) => {
        const base = attacker.getStat("int") * 12.5;
        const wetBonus = chosenAlly ? (chosenAlly.getStatus("Wet")?.stacks ?? 0) * 0.25 : 0;
        return Math.floor(base * (1 + wetBonus));
      },
      target: "chosen",
    },
    inflictBuffs: [
      { stat: "con", value: 0.2, target: "chosen" },
      { stat: "res", value: 0.2, target: "chosen" },
    ],
    cooldown: 3,
  },

  "fountain_of_revitalization": {
    name: "Fountain of Revitalization",
    healAllies:    { formula: (a) => Math.floor(a.maxHp * 0.50), target: "all" },
    inflictAllies: [
      { status: "Soothe",  stacks: 5, target: "all" },
      { status: "Cleanse", stacks: 5, target: "all" },
    ],
    inflictBuffs: [{ stat: "str", value: 0.25, target: "all" },
                   { stat: "int", value: 0.25, target: "all" },
    ],
    cooldown: 6,
  },

  // ==============================================================
  // SPOTTER
  // ==============================================================

  "precise_shot": {
    name: "Precise Shot",
    description: "Additional 40 CR%",
    baseDmg: 45, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Ranged"],
    guaranteedCrit: (attacker, target, gameState) => {
      return gameState?.rollChance?.(attacker, attacker.crit.rate + 40) ?? false;
    },
  },

  "assisted_fire": {
    name: "Assisted Fire",
    inflictAllies: [{ status: "Follow-up", stacks: 1, target: "chosen" }],
  },

  "focus_fire": {
    name: "Focus Fire",
    // Apply Targeted(2) to an enemy, Follow-up(2) to ALL allies
    baseDmg: 45, atkStat: "str", defStat: "con",
    targeting: { scope: "single", pool: "anyone"},
    types: ["Normal"], tags: ["Ranged"],
    skipStatRatio: true,
    inflicts: [{ status: "Targeted", stacks: 2 }],
    inflictAllies: [{ status: "Follow-up", stacks: 2, target: "all" }],
    cooldown: 3,
  },

  "target_tracking": {
    name: "Target Tracking",
    // Remove Unassuming from all enemies + Vulnerable(3) on one
    baseDmg: 0, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Ranged"],
    targeting: { scope: "single", pool: "anyone"},
    skipStatRatio: true,
    inflicts: [{ status: "Vulnerable", stacks: 3 }],
    onHit: (attacker, primary, gameState) => {
      const enemies = gameState.getEnemies?.(attacker) ?? [];
      for (const e of enemies) {
        if (e.hasStatus("Unassuming")) {
          tryReduceStacks(e, "Unassuming", e.getStatus("Unassuming").stacks,gameState);
          console.log(`  [Target Tracking] ${e.name} Unassuming removed!`);
        }
      }
    },
    cooldown: 3,
  },

  "supportive_callin": {
    name: "Supportive Call-in",
    baseDmg: 125, atkStat: "str", defStat: "con",
    types: ["Bomb"], tags: ["Above", "Ranged"],
    targeting: { scope: "single", pool: "anyone", canTargetAllies: true },
    inflicts: [{ status: "Vulnerable", stacks: 2 }],
    allyEffect: {
      healAllies: { formula: (a) => Math.floor(a.maxHp * 0.75), target: "chosen" },
    },
    cooldown: 4,
  },

  "marked_for_death": {
    name: "Marked for Death",
    baseDmg: 10, atkStat: "int", defStat: "con",
    targeting: { scope: "any", pool: "front"},
    types: ["Bomb"], tags: ["Above"],
    inflicts: [
      { status: "Vulnerable",  stacks: 4 },
      { status: "Targeted",    stacks: 3 },
      { status: "Staggered",   stacks: 1 },
    ],
    inflictAllies: [{ status: "Follow-up", stacks: 2, target: "all" }],
    cooldown: 7,
  },

  // ==============================================================
  // SCOUT
  // ==============================================================

  "preemptive_fire": {
    name: "Preemptive Fire",
    // Double damage if Scout is fastest (moves first)
    hitInfo: ["55 (110 if faster than target)","str","con",["Normal"],["Ranged", "Fast", "Front"]],
    getHits: (attacker, target, gameState) => {
      const movingFirst = attacker.getStat("spd") > target.getStat("spd");
      return [{
        baseDmg: movingFirst ? 110 : 55,
        atkStat: "str", defStat: "con",
        types: ["Normal"], tags: ["Ranged", "Fast", "Front"],
      }];
    },
  },

  "go_fast": {
    name: "Go Fast!",
    inflictAllies: [{ status: "Haste", stacks: 1, target: "chosen" }],
    cooldown: 2,
  },

  "speedy_delivery": {
    name: "Speedy Delivery",
    // +25% SPD to ally, Haste(1) to self
    inflictAllies: [
      { status: "Haste", stacks: 1, target: "self" },
    ],
    inflictBuffs: [{ stat: "spd", value: 0.25, target: "chosen" }],
    cooldown: 3,
  },

  "fast_draw": {
    name: "Fast Draw",
    description: "Hits 3 extra times if Scout is faster",
    hitInfo: ["35 x2(x5 if faster than target)","str","con",["Normal"],["Ranged", "Fast", "Front"]],
    // Hits 3 extra times if Scout is faster
    getHits: (attacker, target) => {
      const movingFirst = attacker.getStat("spd") > target.getStat("spd");
      const hitCount = movingFirst ? 2 : 5;
      const base = 35;
      return Array.from({ length: hitCount }, () => ({
        baseDmg: base, atkStat: "str", defStat: "con",
        types: ["Normal"], tags: ["Ranged", "Fast", "Front"],
      }));
    },
    cooldown: 3,
  },

  "push_forward": {
    name: "Push Forward",
    inflictAllies: [{ status: "Haste", stacks: 1, target: "all" }],
    inflictBuffs:  [{ stat: "spd", value: 0.25, target: "all" }],
    cooldown: 8,
  },

  // ==============================================================
  // SYMBIOTE
  // ==============================================================

  "biomass_pummel": {
    name: "Biomass Pummel",
    baseDmg: 40, atkStat: "str", defStat: "con",
    types: ["Bio"], tags: ["Heavy", "Blunt", "Front", "Contact", "Melee", "Grounded"],
    onHit: (attacker, target, gameState) => {
      // Consume 20% shield to inflict Staggered(1)
      const consumed = Math.floor(attacker.maxHp * 0.20);
      if (attacker.shield >= consumed) {
        attacker.shield -= consumed;
        applyStatus(target, "Staggered", 1, gameState);
        console.log(`  [Biomass Pummel] Consumed ${consumed} shield to inflict Staggered!`);
      }
    },
  },

  "parasytic_regrowth": {
    name: "Parasytic Regrowth",
    shieldAllies: { formula: (a) => Math.floor(a.maxHp * 0.25), target: "self" },
  },

  "symbiotic_spike": {
    name: "Symbiotic Spike",
    // Consumes half shield, that amount is added to damage pre-multipliers
    description: "Consumes half of shield to add to damage",
    hitInfo: ["135 increased by 2x the ratio of consumed shield to hp","str","con",["Bio"],["Sharp", "Piercing", "Heavy", "Melee", "Vile"]],
    getHits: (attacker, target) => {
      const consumed = Math.floor(attacker.shield * 0.5);
      const ratio = (2 * consumed) / attacker.getStat("hp");
      attacker.shield = Math.ceil(attacker.shield * 0.5);
      console.log(`  [Symbiotic Spike] Consumed ${consumed} shield -> ${1+ratio}x base DMG`);
      return [{
        baseDmg: 135 * (1+ratio),
        atkStat: "str", defStat: "con",
        types: ["Bio"], tags: ["Sharp", "Piercing", "Heavy", "Melee", "Vile"],
      }];
    },
    cooldown: 2,
  },

  "biocrystallization": {
    name: "Biocrystallization",
    // +50% max HP shield, +30% CON/RES, -25% SPD, -25% damage for 2 turns
    shieldAllies:  { formula: (a) => Math.floor(a.maxHp * 0.50), target: "self" },
    inflictBuffs:  [
      { stat: "con", value:  0.30, target: "self" },
      { stat: "res", value:  0.30, target: "self" },
      { stat: "spd", value: -0.25, target: "self" },
    ],
    inflictAllies: [{ status: "Leadskin", stacks: 2, target: "self" }],
    cooldown: 4,
  },

  "amalgamate": {
    name: "Amalgamate",
    baseDmg: 50, atkStat: "str", defStat: "int",
    types: ["Bio"], tags: ["Ranged", "Vile"],
    onHit: (attacker, target, gameState, totalDamage) => {
      attacker.addShield(totalDamage ?? 0, attacker, gameState);
      console.log(`  [Amalgamate] ${attacker.name} gains ${totalDamage ?? 0} shield from damage dealt`);
    },
    cooldown: 2,
  },

  "perfect_symbiosis": {
    name: "Perfect Symbiosis",
    description : "Consumes all shield to deal massive damage",
    hitInfo: ["125, multiplied by +1 for every 50% shield consumed and 1 + ratio of consumed shield to hp","str","con",["Bio"],["Sharp", "Piercing", "Melee", "Vile"]],
    // Consumes ALL shield
    getHits: (attacker, target) => {
      const consumed = attacker.shield;
      const ratio = consumed / attacker.getStat("hp");
      attacker.shield = 0;
      const extraHitMul = Math.floor(consumed / (attacker.maxHp * 0.5));
      const hitDmg  = Math.max(125, (125 * extraHitMul) * (1 + ratio));
      console.log(`  [Perfect Symbiosis] Consumed ${consumed} shield`);
      return [
        {
          baseDmg: hitDmg, atkStat: "str", defStat: "con",
          skipStatRatio: true,
          types: ["Bio"], tags: ["Sharp", "Piercing", "Melee", "Vile"],
        },
      ];
    },
    cooldown: 6,
  },

  // ==============================================================
  // DUCHESS
  // ==============================================================

  "dainty_whack": {
    name: "Dainty Whack",
    baseDmg: 25, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Melee", "Front"],
    inflicts: [{ status: "Confused", stacks: 3, chance: 25 }],
  },

  "parasol_shift": {
    name: "Parasol Shift",
    // Toggles tagResists between Above(0x) [default] and Front(0x)
    onHit: (attacker) => {
      if (attacker.tagResists["Above"] === 0.0) {
        // Switch to Front immunity
        attacker.tagResists["Above"] = 1.0;
        attacker.tagResists["Front"] = 0.0;
        console.log(`  [Parasol Shift] Switched to Front immunity`);
      } else {
        // Switch back to Above immunity
        attacker.tagResists["Front"] = 1.0;
        attacker.tagResists["Above"] = 0.0;
        console.log(`  [Parasol Shift] Switched to Above immunity`);
      }
    },
  },

  "sweet_venom": {
    name: "Sweet Venom",
    hits: [
      {
        baseDmg: 15, atkStat: "int", defStat: "int",
        types: ["Normal"], tags: ["Magic"],
        inflicts: [{ status: "Confused", stacks: 2, chance: 55 }],
      },
      {
        baseDmg: 35, atkStat: "int", defStat: "int",
        types: ["Normal"], tags: ["Magic", "Vile"],
        inflicts: [{ status: "Poisoned", stacks: 5 }],
      },
    ],
    cooldown: 2,
  },

  "hidden_snake": {
    name: "Hidden Snake",
    baseDmg: 80, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Back", "Melee", "Grounded", "Sharp"],
    targeting: { scope: "single", pool: "anyone" },
    cooldown: 2,
  },

  "look_pretty": {
    name: "Look Pretty",
    inflictAllies: [
      { status: "Unassuming", stacks: 3, target: "self" },
      { status: "Healing",    stacks: 3, target: "self" },
    ],
    // 5% chance per enemy for Confused(1)
    onHit: (attacker, primary, gameState) => {
      const enemies = gameState.getEnemies?.(attacker) ?? [];
      for (const e of enemies) {
        const succeeded = gameState.rollChance?.(attacker, 25) ?? (Math.random() < 0.25);
        if (succeeded) {
          applyStatus(e, "Confused", 4, gameState);
          console.log(`  [Look Pretty] ${e.name} is confused!`);
        }
      }
    },
    cooldown: 4,
  },

  "call_the_guards": {
    name: "Call the Guards!",
    onHit: (attacker, primary, gameState) => {
      const guardHp  = Math.floor(attacker.baseStats["hp"] * 0.75);
      const guardStr = Math.floor(attacker.baseStats["str"] * 2.5);
      const guardInt = Math.floor(attacker.baseStats["int"] * 1.5);
      const guardCon = Math.floor(attacker.baseStats["con"] * 4.5);
      const guardRes = Math.floor(attacker.baseStats["res"] * 1.0);
      const guardSpd = Math.floor(attacker.baseStats["spd"] * 1.5);
      const teamKey = gameState.isPlayerTeam?.(attacker) ? "player" : "enemy";
      const guard = {
        name: "Guard",
        _isSummon: true,
        _owner: attacker._uid,
        level: attacker.level,
        stats: { hp: guardHp, spd: guardSpd, str: guardStr, int: guardInt, con: guardCon, res: guardRes },
        crit: { rate: 5, damage: 50 },
        typeResists: {}, tagResists: {},
        passive: null, row: "front",
        basicAttacks: [{
          name: "Sword Slash",
          baseDmg: 45, atkStat: "str", defStat: "con",
          types: ["Normal"], tags: ["Front", "Sharp", "Melee", "Grounded"],
        }],
        skills: [], special: null,
      };
      const spawned = gameState.spawnEntity?.(guard, teamKey);
      if (spawned) {
        applyStatus(spawned, "Targeted", 2, gameState);
      }
    },
    cooldown: 8,
  },

  // ==============================================================
  // ROBOT
  // ==============================================================

  "shock_pulse": {
    name: "Shock Pulse",
    baseDmg: 45, atkStat: "str", defStat: "res",
    inflicts: [{ status: "Shocked", stacks: 2 }],
    types: ["Electric"], tags: ["Ranged", "Front"],
  },

  "overvolt_discharge": {
    name: "Overvolt Discharge",
    baseDmg: 50, atkStat: "str", defStat: "res",
    types: ["Electric"], tags: ["Ranged"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [{ status: "Shocked", stacks: 2, target: "all" }],
    reduceCd: { amount: 1, target: "self" },
    cooldown: 2,
  },

  "power_sink": {
    name: "Power Sink",
    inflictAllies: [{ status: "Flash Power", stacks: 1, target: "self" }],
    inflictBuffs:  [{ stat: "str", value: 0.45, target: "self" }],
    cooldown: 2,
  },

  "ion_bombard": {
    name: "Ion Bombard",
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 55, atkStat: "str", defStat: "res",
      types: ["Electric"], tags: ["Ranged", "Above"],
      inflicts: [{ status: "Shocked", stacks: 1, chance: 75 }],
    })),
    cooldown: 3,
  },

  "ionocannon": {
    name: "Ionocannon",
    baseDmg: 550, atkStat: "str", defStat: "res",
    inflictAllies: [
      { status: "Tired", stacks: 1, target: "self" },
      { status: "Stun",  stacks: 2, target: "self" },
    ],
    cooldown: 6,
  },

  // ==============================================================
  // SAMURAI
  // ==============================================================

  "katana_cleave": {
    name: "Katana Cleave",
    baseDmg: 55, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Melee", "Grounded", "Front"],
    inflicts: [{ status: "Exposed", stacks: 1 }],
  },

  "armor_split": {
    name: "Armor Split",
    baseDmg: 75, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Heavy", "Grounded", "Melee"],
    inflicts: [{ status: "Exposed", stacks: 3 }],
    inflictDebuffs: [{ stat: "con", value: -0.2 }],
    cooldown: 3,
  },

  "thousand_slices": {
    name: "Thousand Slices",
    hits: Array.from({ length: 10 }, () => ({
      baseDmg: 15, atkStat: "str", defStat: "con",
      types: ["Normal"], tags: ["Sharp", "Melee", "Grounded", "Fast"],
    })),
    cooldown: 3,
  },

  "iaido": {
    name: "Iaido",
    baseDmg: 80, atkStat: "str+spd", defStat: "con+spd",
    types: ["Normal"], tags: ["Fast", "Melee", "Sharp"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [{ status: "Exposed", stacks: 2 }],
    cooldown: 3,
  },

  "bladework_onslaught": {
    name: "Bladework Onslaught",
    hits: Array.from({ length: 15 }, () => ({
      baseDmg: 35, atkStat: "str", defStat: "con",
      types: ["Normal"], tags: ["Sharp", "Melee"],
    })),
    inflicts: [{ status: "Exposed", stacks: 4 }],
    cooldown: 6,
  },

  // ==============================================================
  // CYBORG
  // ==============================================================

  "cybernetic_punch": {
    name: "Cybernetic Punch",
    baseDmg: 80, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Melee", "Blunt", "Front", "Contact"],
  },

  "cyberscan": {
    name: "Cyberscan",
    baseDmg: 20, atkStat: "str", defStat: "res",
    types: ["Normal"], tags: ["Ranged"],

    targeting: { scope: "single", pool: "anyone" },
    inflictDebuffs: [
      { stat: "str", value: -0.2 },
      { stat: "int", value: -0.2 },
    ],
  },

  "active_repair": {
    name: "Active Repair",
    healAllies:   { formula: (a) => Math.floor(a.maxHp * 0.25), target: "self" },
    inflictBuffs: [{ stat: "con", value: 0.20, target: "self" }],
    cooldown: 3,
  },

  "nanobot_assist": {
    name: "Nanobot Assist",
    healAllies:   { formula: (a) => Math.floor(a.maxHp * 0.15), target: "chosen"},
    inflictBuffs:  [{ stat: "con", value: 0.20, target: "chosen" }],
    inflictAllies: [{ status: "Barrier", stacks: 2, target: "chosen" }],
    cooldown: 3,
  },

  "cyberimpact": {
    name: "Cyberimpact",
    baseDmg: 145, atkStat: "str", defStat: "con",
    types: ["Electric"], tags: ["Blunt", "Heavy", "Melee", "Contact"],
    inflicts: [{ status: "Shocked", stacks: 2 }],
    cooldown: 2,
  },

  "auto_defense_matrix": {
    name: "Auto Defense Matrix",
    inflictAllies: [{ status: "Barrier", stacks: 2, target: "all" }],
    inflictBuffs:  [{ stat: "con", value: 0.50, target: "all" }],
    cooldown: 6,
  },

  // ==============================================================
  // ARSONIST 
  // ==============================================================

  "ember_spread": {
    name: "Ember Spread",
    baseDmg: 15, atkStat: "int", defStat: "res",
    types: ["Fire"], tags: ["Above", "Magic"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [{ status: "Burning", stacks: 1, target: "all" }],
  },

  "incinerator": {
    name: "Incinerator",
    baseDmg: 60, atkStat: "int", defStat: "res",
    types: ["Fire"], tags: ["Magic"],
    inflicts: [{ status: "Burning", stacks: 4 }],
    inflictDebuffs: [
      { stat: "con", value: -0.3 },
      { stat: "res", value: -0.3 },
    ],
    cooldown: 3,
  },

  "blazing_bomb":{
    name: "Blazing Bomb",
    targeting:{ scope:"splash", pool: "back" },
    hits: [{ baseDmg: 60, atkStat: "int", defStat: "res", types: ["Fire", "Bomb"], tags: ["Ranged", "Magic"],
            inflicts: [{status: "Burning", stacks: 3}]}],
    splashHits: [{ baseDmg: 60, atkStat: "int", defStat: "res", types: ["Fire", "Bomb"], tags: ["Ranged", "Magic"],
            inflicts: [{status: "Burning", stacks: 1}]}],
    cooldown: 2,
  },

  "postheat":{
    name: "Postheat",
    baseDmg: 10, atkStat: "int", defStat: "res",
    types: ["Fire"], tags: ["Magic"],
    inflicts: [{ status: "Burning", stacks: 1}],
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!target) return;
      let burning = target.getStatus("Burning")?.stacks ?? 0;
      burning = Math.floor(burning / 4) + 1;
      applyStatus(target, "Burning", burning, gameState);
    },
    cooldown: 3,
  },


  "sudden_scorch":{
    name: "Sudden Scorch",
    targeting:{ scope:"splash", pool: "back" },
    hits: [{ baseDmg: 150, atkStat: "int", defStat: "res", types: ["Fire", "Bomb"], tags: ["Ranged", "Magic"],
            inflicts: [{status: "Burning", stacks: 5}], inflictDebuffs: [{ stat: "spd", value: -0.5 }]}],
    splashHits: [{ baseDmg: 50, atkStat: "int", defStat: "res", types: ["Fire", "Bomb"], tags: ["Ranged", "Magic"],
            inflicts: [{status: "Burning", stacks: 2}]}],
    cooldown: 6
  },



  // ====================================================
  // Harbinger
  // ====================================================

  //TODO: continue hitInfo and descriptions

  "chaotic_deck": {
    name: "Chaotic Deck",
    getHits: (attacker, target) => {
      const bonus    = attacker._baseDmgBonus ?? 0;
      const hitCount = Math.min(5, 1 + Math.floor(bonus / 5));
      return Array.from({ length: hitCount }, () => ({
        baseDmg: 15 + bonus, atkStat: "int", defStat: "con",
        types: ["Chaotic"], tags: ["Ranged", "Front"],
      }));
    },
    onHit: (attacker, primary, gameState, totalDamage) => {
      if (!primary) return;
      const bonus    = attacker._baseDmgBonus ?? 0;
      const hitCount = Math.min(5, 1 + Math.floor(bonus / 10));
      for (let i = 0; i < hitCount; i++) {
        if (gameState.rollChance?.(attacker, 50)) {
          primary.addBuff("str", -0.15, "Chaotic Deck", gameState);
        }
        if (gameState.rollChance?.(attacker, 50)) {
          primary.addBuff("int", -0.15, "Chaotic Deck", gameState);
        }
      }
    },
  },

  "lucky_streak": {
    name: "Lucky Streak",
    // Lucky(1) to all allies + 1 extra stack per 10 bonus DMG
    inflictAllies: [{ status: "Lucky", stacks: 1, target: "all" }],
    onHit: (attacker, primary, gameState) => {
      const bonus      = attacker._baseDmgBonus ?? 0;
      const extraStacks = Math.floor(bonus / 10);
      for(let i = 0; i < extraStacks; i++){
        gameState.eventBus?.emit("on_chance_succeeded", { entity: attacker, chance: 100 });
      }
      if (extraStacks > 0) {
        const allies = gameState.getAllies?.(attacker) ?? [];
        for (const ally of allies) {
          applyStatus(ally, "Lucky", extraStacks, gameState);
        }
        console.log(`  [Lucky Streak] +${extraStacks} extra Lucky stacks from bonus DMG`);
      }
    },
    cooldown: 3,
  },

  "discordian_die": {
    name: "Discordian Die",
    // Roll 1d6 -- that many hits. Each non-1 result = % chance success
    getHits: (attacker, target, gameState) => {
      const roll = Math.ceil(Math.random() * 6);
      const bonus      = attacker._baseDmgBonus ?? 0;
      console.log(`  [Discordian Die] Rolled ${roll}!`);
      // Emit chance success for each non-1 result
      for (let i = 0; i < roll; i++) {
          gameState.eventBus?.emit("on_chance_succeeded", { entity: attacker, chance: 100 });
      }
      return Array.from({ length: roll }, () => ({
        baseDmg: 55 + (bonus+(roll*2)), atkStat: "int", defStat: "res",
        types: ["Chaotic"], tags: ["Magic"],
      }));
    },
    cooldown: 3,
  },

  "luck_of_the_house": {
    name: "Luck of the House",
    // 55% double bonus, 45% halve bonus, we love gambling B)
    onHit: (attacker, primary, gameState) => {
      // also generates a % chance event.... before we trigger double
      const succeeded = gameState.rollChance?.(attacker, 55) ?? (Math.random() < 0.55);
      const bonus = attacker._baseDmgBonus ?? 0;
      if (succeeded) {
        attacker._baseDmgBonus = bonus * 2;
        attacker.addBuff("spd", 0.35, "Luck of the House", gameState);
        attacker.addBuff("str", 0.35, "Luck of the House", gameState);
        attacker.addBuff("int", 0.35, "Luck of the House", gameState);
        console.log(`  [Luck of the House] Doubled bonus DMG! (${bonus} -> ${attacker._baseDmgBonus})`);
      } else {
        attacker._baseDmgBonus = Math.floor(bonus / 2);
        console.log(`  [Luck of the House] Halved bonus DMG! (${bonus} -> ${attacker._baseDmgBonus})`);
      }
    },
  },

  "make_it_rain": {
    name: "Make It Rain",
    targeting: { scope: "single", pool: "back" },
    // 1 + 1 per 5 bonus DMG hits, max 21
    
    getHits: (attacker, target) => {
      const bonus    = attacker._baseDmgBonus ?? 0;
      const hitCount = Math.min(21, 1 + Math.floor(bonus / 5));
      console.log(`  [Make It Rain] ${hitCount} hits (${bonus} bonus DMG)`);
      return Array.from({ length: hitCount }, () => ({
        baseDmg: 35 + bonus, atkStat: "int", defStat: "con",
        types: ["Chaotic"], tags: ["Above", "Ranged"],
      }));
    },
    cooldown: 5,
  },

  // ==================
  // Atlassy
  // ==================
  "shark_blades": {
    name: "Shark Blades",
    hits: [
      { baseDmg: 35, atkStat: "str", defStat: "con", types: ["Normal"], tags: ["Sharp", "Melee", "Grounded", "Front"] },
      { baseDmg: 35, atkStat: "str", defStat: "con", types: ["Normal"], tags: ["Sharp", "Melee", "Grounded", "Front"] },
    ],
  },

  "dive": {
    name: "Dive",
    baseDmg: 95, atkStat: "str", defStat: "con",
    types: ["Water"], tags: ["Below", "Contact", "Grounded", "Melee"],
    inflicts:      [{ status: "Riptide", stacks: 1 }],
    inflictAllies: [{ status: "Wet", stacks: 2, target: "self" }],
    cooldown: 2,
  },

  "shark_frenzy": {
    name: "Shark Frenzy",
    hits: Array.from({ length: 5 }, () => ({
      baseDmg: 25, atkStat: "str", defStat: "con",
      types: ["Normal"], tags: ["Sharp", "Front", "Grounded", "Melee"],
    })),
    cooldown: 2,
  },

  "serrated_chomp": {
    name: "Serrated Chomp",
    baseDmg: 85, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Melee", "Contact", "Grounded"],
    inflicts: [{ status: "Vulnerable", stacks: 2 }],
    inflictDebuffs: [{ stat: "con", value: -0.2}],
    onHit: (attacker, primary, gameState, totalDamage) => {
      if (!totalDamage) return;
      const healAmount = Math.floor(totalDamage);
      attacker.heal(healAmount, gameState);
      console.log(`  [Serrated Chomp] ${attacker.name} heals for ${healAmount}`);
    },
    cooldown: 2,
  },

  "rebirth_of_atlantis": {
    name: "Rebirth of Atlantis",
    onHit: (attacker, primary, gameState) => {
      const hpLoss = Math.floor(attacker.maxHp * 0.3);
      attacker.takeDamage(hpLoss, "status");
      applyStatus(attacker, "Wet", 5, gameState);
      applyStatus(attacker, "Runic Atlantis", 4, gameState);
      console.log(`  [Rebirth of Atlantis] Active for 4 turns!`);
    },
    cooldown: 6,
  },

  // ==================
  // RUINID!!
  // ==================

  "ruin_claw": {
    name: "Ruin Claw",
    hits: [
      { baseDmg: 35, atkStat: "str", defStat: "con", types: ["Bomb"], tags: ["Melee", "Sharp", "Contact"] },
      { baseDmg: 35, atkStat: "str", defStat: "con", types: ["Bomb"], tags: ["Melee", "Sharp", "Contact"] },
    ],
  },

  "ruin_impact": {
    name: "Ruin Impact",
    // Main hit on primary, 20% splash to same row
    targeting: { scope: "splash", pool: "front" },
    hits: [{ baseDmg: 85, atkStat: "str+spd", defStat: "con+spd", types: ["Bomb"], tags: ["Melee", "Fast", "Contact"] }],
    splashHits: [{ baseDmg: 17, atkStat: "str+spd", defStat: "con+spd", types: ["Bomb"], tags: ["Melee", "Contact"] }],
    // 20% of primary damage as splash -- overridden in onHit
    onHit: (attacker, primary, gameState, totalDamage) => {
      attacker.takeDamage(Math.floor(attacker.maxHp * 0.15), "status");
      gameState.eventBus?.emit("on_damage_taken", { target: attacker, damage: Math.floor(attacker.maxHp * 0.15), source: "status" });
      console.log(`  [Ruin Impact] ${attacker.name} takes 15% max HP self damage`);
    },
  },

  "light_of_ruin": {
    name: "Light of Ruin",
    baseDmg: 110, atkStat: "int", defStat: "res",
    types: ["Bomb"], tags: ["Magic"],
    inflictAllies: [
      { status: "Flash Power", stacks: 1, target: "self" },
      { status: "Valiant",     stacks: 2, target: "self" },
    ],
    cooldown: 4,
  },

  "ruin_blitz": {
    name: "Ruin Blitz",
    baseDmg: 210, atkStat: "str+spd", defStat: "con+spd",
    types: ["Bomb"], tags: ["Melee", "Fast", "Contact"],
    onHit: (attacker, primary, gameState) => {
      attacker.takeDamage(Math.floor(attacker.maxHp * 0.25), "status");
      gameState.eventBus?.emit("on_damage_taken", { target: attacker, damage: Math.floor(attacker.maxHp * 0.25), source: "status" });
      console.log(`  [Ruin Blitz] ${attacker.name} takes 25% max HP self damage`);
    },
    cooldown: 4,
  },

  "calamity_megalaser": {
    name: "Calamity-bourne Megalaser",
    baseDmg: 450, atkStat: "int", defStat: "res",
    types: ["Bomb"], tags: ["Magic"],
    inflictAllies: [
      { status: "Tired", stacks: 1, target: "self" },
      { status: "Stun",  stacks: 2, target: "self" },
    ],
    inflictBuffs: [{ stat: "spd", value: -0.5, target: "self" }],
    cooldown: 6,
  },

  "cataclysmic_supernovae": {
    name: "Cataclysmic Supernovae",
    targeting: { scope: "all", pool: "front" },
    getHits: (attacker, target) => {
      const belowHalf = attacker.currentHp < attacker.maxHp * 0.5;
      const baseDmg   = belowHalf ? 350 : 100;
      return [{ baseDmg, atkStat: "int", defStat: "con", types: ["Bomb"], tags: ["Magic"] }];
    },
    onHit: (attacker, primary, gameState) => {
      // Ruinid dies after using this
      attacker.currentHp = 0;
      attacker.alive     = false;
      console.log(`  [Supernovae] ${attacker.name} explodes and perishes!`);
      gameState.eventBus?.emit("on_ko", { target: attacker, attacker: attacker });
      gameState.eventBus?.emit("on_ko", { target: attacker, attacker: attacker });
    },
    cooldown: 99,
  },

  // -----------------------
  // Priestess
  // -----------------------
  "moon_spike": {
    //description: "Spike down with a moonlight infused halberd."
    name: "Moon Spike",
    hits: [
      { baseDmg: 40, atkStat: "str", defStat: "con", types: ["Normal"], tags: ["Sharp", "Melee", "Above", "Heavy"] },
      { baseDmg: 45, atkStat: "int", defStat: "res", types: ["Dark"],   tags: ["Magic", "Grounded"] },
    ],
  },

  "glimmering_moonlight": {
    name: "Glimmering Moonlight",
    targeting : { scope: "single", pool: "back" },
    baseDmg: 35, atkStat: "str", defStat: "res",
    types: ["Dark"], tags: ["Above", "Magic"],
    inflicts: [{ status: "Glimmer", stacks: 2 }],
    inflictAllies: [{ status: "Glimmer", stacks: 1, target: "self" }],
  },

  "shimmering_moonlight": {
    name: "Shimmering Moonlight",
    targeting : { scope: "single", pool: "back" },
    baseDmg: 35, atkStat: "int", defStat: "res",
    types: ["Dark"], tags: ["Above", "Magic"],
    inflicts: [{ status: "Shimmer", stacks: 2 }],
    inflictAllies: [{ status: "Shimmer", stacks: 1, target: "self" }],
  },

  "moon_beams" : {
    name: "Moon Beams",
    targeting : { scope: "single", pool: "back" },
    hits: Array.from({ length: 4 }, () => ({
      baseDmg: 40, atkStat: "int", defStat: "res",
      types: ["Dark"], tags: ["Magic", "Above"],
      inflicts: [{ status: "Weak", stacks: 1, chance: 40 }]
    })),
    cooldown: 3,
  },



  "moonlit_embrace" : {
    name: "Moonlit Embrace",
    healAllies:   { formula: (a) => Math.floor(a.maxHp * 0.1), target: "self" },
    inflictBuffs: [{ stat: "str", value: 0.30, target: "self" },
                   { stat: "int", value: 0.30, target: "self" },
                   { stat: "con", value: 0.30, target: "self" },
                   { stat: "res", value: 0.30, target: "self" },
                   { stat: "spd", value: 0.30, target: "self" }
    ],
    cooldown: 4,
  },

  "executor_kick": {
    name: "Executor Kick",
    getHits: (attacker, target) => {
      const belowThreshold = target.currentHp < target.maxHp * 0.35;
      return [{
        baseDmg: belowThreshold ? 270 : 135,
        atkStat: "str", defStat: "con",
        types: ["Dark"], tags: ["Front", "Contact", "Melee", "Heavy"],
        critDamageBonus: 50,
      }];
    },
    cooldown: 3,
  },

  //description: fieldeffect moon of the slayer, will last 5 turns, will heal priestess
  //             at the end of every turn for 10% of max hp. increases Dark dmg globally by 1.25x.
  //             if any death happens during this fieldeffect, priestess gains +50% SPD, STR, and INT
  //trigger: be healed 20 times.
  "moon_of_the_slayer": {
    name: "Moon of the Slayer",
    onHit: (attacker, primary, gameState) => {
      const effect = {
        name: "Moon of the Slayer",
        duration: 5,
        owner: attacker,
        // Global Dark damage boost — read in damage.js collectSources
        damageModifiers: { types: { Dark: 1.5 } },
        onTurnEnd: (gameState) => {
          if (!attacker.alive) return;
          const healAmount = Math.floor(attacker.maxHp * 0.25);
          attacker.addBuff("spd", 0.15, "Moon of the Slayer", gameState);
          attacker.addBuff("str", 0.15, "Moon of the Slayer", gameState);
          attacker.addBuff("int", 0.15, "Moon of the Slayer", gameState);
          attacker.addBuff("con", 0.15, "Moon of the Slayer", gameState);
          attacker.addBuff("res", 0.15, "Moon of the Slayer", gameState);
          attacker.heal(healAmount, gameState);
          gameState.eventBus?.emit("on_log", { message: `  [Moon of the Slayer] ${attacker.name} heals for ${healAmount} HP [${attacker.currentHp}/${attacker.maxHp}]` });
        },
      };

      // Wire on_ko listener for duration of the field effect
      const koHandler = (ctx) => {
        if (!gameState.fieldEffects.includes(effect)) return;
        if (!attacker.alive) return;
        attacker.addBuff("spd", 0.75, "Moon of the Slayer", gameState);
        attacker.addBuff("str", 0.75, "Moon of the Slayer", gameState);
        attacker.addBuff("int", 0.75, "Moon of the Slayer", gameState);
        gameState.eventBus?.emit("on_log", { message: `  [Moon of the Slayer] ${attacker.name} empowered by death! +75% SPD/STR/INT` });
      };

      gameState.eventBus?.on("on_ko", `moon_slayer_${attacker._uid}`, koHandler);

      // Clean up listener when effect expires
      const originalOnTurnEnd = effect.onTurnEnd;
      effect.onTurnEnd = (gs) => {
        originalOnTurnEnd(gs);
        if (effect.duration <= 1) {
          gs.eventBus?.off(`moon_slayer_${attacker._uid}`);
        }
      };

      gameState.fieldEffects.push(effect);
      gameState.eventBus?.emit("on_log", { message: `  [Moon of the Slayer] The moon rises! 5 turns.` });
    },
    cooldown: 10,
  },

  //------------------
  // Alchemist
  //---------------


  "acid_potion": {
    name: "Acid Potion",
    baseDmg: 50, atkStat: "int", defStat: "res",
    types: ["Bio"], tags: ["Acidic", "Ranged", "Front"],
    inflictDebuffs: [{ stat: "con", value: -0.25}],
  },

  "miasmic_brew": {
    name: "Miasmic Brew",
    baseDmg: 65, atkStat: "int", defStat: "res",
    types: ["Bio"], tags: ["Acidic", "Ranged", "Front", "Vile"],
    inflicts: [
      { status: "Grossed",  stacks: 3 },
      { status: "Poisoned", stacks: 3 },
    ],
    cooldown: 2,
  },

  "liquid_stimulants": {
    name: "Liquid_Stimulants",
    inflictAllies: [{ status: "Wrath", stacks: 3, target: "chosen" }],
    cooldown: 1,
  },

  "agonizing_acid": {
    name: "Agonizing Acid",
    baseDmg: 65, atkStat: "int", defStat: "res",
    types: ["Bio"], tags: ["Acidic", "Ranged", "Front"],
    inflicts: [{ status: "Decay",  stacks: 4 }],
    cooldown: 2,
  },

  "ultraconcoction": {
    name: "UltraConcoction",
    inflictAllies: [
      { status: "Empowered", stacks: 4, target: "chosen" },
      { status: "Focused", stacks: 4, target: "chosen" },
      { status: "Nitro", stacks: 4, target: "chosen" },
    ],
    cooldown: 6,
  },

//-------------
// Trekker
// ------------


  "frosty_shot": {
    name: "Frosty Shot",
    baseDmg: 55, atkStat: "str", defStat: "con",
    types: ["Ice"], tags: ["Ranged", "Sharp", "Front"],
    inflicts: [{ status: "Chill",  stacks: 2, chance: 50 }],
  },

  "icy_wind": {
    name: "Icy Wind",
    baseDmg: 15, atkStat: "int", defStat: "res",
    types: ["Ice", "Wind"], tags: ["Magic", "Front"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [
      { status: "Chill", stacks: 1, target: "all" , chance: 60},
    ],
  },

  "glacial_arrow": {
    name: "Glacial Arrow",
    baseDmg: 40, atkStat: "str", defStat: "con",
    targeting: { scope: "single", pool: "back" },
    types: ["Ice"], tags: ["Sharp", "Ranged", "Front"],
    inflicts: [{ status: "Freeze", stacks: 2 }],
    cooldown: 3,
  },

  "chilling_blast": {
    name: "Chilling Blast",
    baseDmg: 45, atkStat: "int", defStat: "res",
    types: ["Ice", "Wind"], tags: ["Magic", "Front"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [
      { status: "Chill", stacks: 2, target: "all", chance: 75 },
    ],
    inflictDebuffs: [{ stat: "spd", value: -0.15, target: "all"}],
    cooldown: 3,
  },

  "coldbite_shot": {
    name: "Coldbite Shot",
    getHits: (attacker, target) => {
      const spdDif = Math.max(0, attacker.getStat("spd") - target.getStat("spd"));
      const mul = 1 + Math.max(0, spdDif / attacker.getStat("spd"));
      return [{
        baseDmg: 125 * mul,
        atkStat: "str", defStat: "con",
        types: ["Ice"], tags: ["Ranged", "Sharp", "Piercing"],
        inflicts: [{ status: "Chill", stacks: 2}],
      }];
    },
    cooldown: 2,
  },

  "frostborne_predator": {
    name: "Frostborne Predator",
    getHits: (attacker, target) => {
      const spdDif = Math.max(0, attacker.getStat("spd") - target.getStat("spd"));
      const mul = 1 + Math.max(0, spdDif / attacker.getStat("spd"));
      return [{
        baseDmg: 325 * mul,
        atkStat: "str+spd", defStat: "con+spd",
        types: ["Ice"], tags: ["Ranged", "Sharp", "Piercing"],
        inflicts: [{ status: "Chill", stacks: 4}],
      }];
    },
    cooldown: 7,
  },

  // Wisp

  "accursed_flame": {
    name: "Accursed Flame",
    baseDmg: 50, atkStat: "int", defStat: "res",
    types: ["Holy"], tags: ["Magic"],
    inflicts: [{ status: "Cursed",  stacks: 2 }],
  },

  "soul_constrict": {
    name: "Soul Constrict",
    baseDmg: 40, atkStat: "int", defStat: "res",
    types: ["Holy"], tags: ["Magic", "Heavy"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [{ status: "Suppressed",  stacks: 2 }],
    cooldown: 1,
  },

  "mind_chains": {
    name: "Mind Chains",
    baseDmg: 40, atkStat: "int", defStat: "int",
    types: ["Holy"], tags: ["Magic"],
    inflicts: [{ status: "Silenced",  stacks: 2 }],
    cooldown: 2,
  },

  "soul_illumination": {
    name: "Soul Illumination",
    baseDmg: 35, atkStat: "int", defStat: "res",
    types: ["Holy"], tags: ["Magic"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [
      { status: "Cursed", stacks: 3, target: "all" },
    ],
    onHit: (attacker, primary, gameState, totalDamage) => {
      const dmg = totalDamage ?? 0;
      const healAmount = Math.max(1, Math.floor(dmg/2));
      attacker.heal(healAmount ?? 0, gameState);
      console.log(`  [Soul Illumination] ${attacker.name} heals for ${healAmount ?? 0}`);
    },
    cooldown: 3,
  },

  "dawn_soulstice": {
    name: "Dawn Soulstice",
    onHit: (attacker, primary, gameState) => {
      const allAllies = gameState.getAlliesAll?.(attacker) ?? [];
      const deadCount = allAllies.filter(a => a !== attacker && !a.alive).length;
      if (deadCount === 0) return;
      const bonus = deadCount * 0.25;
      attacker.addBuff("hp", bonus, "Dawn Soulstice", gameState);
      applyStatus(attacker, "Healing", 1, gameState);
      gameState.eventBus?.emit("on_log", {
        message: `  [Dawn Soulstice] ${attacker.name} gains +${deadCount * 25}% Max HP (${deadCount} fallen allies)`
      });
    },
    cooldown: 10,
  },

  // ===================
  // Naysayer
  // ===================

  "doom_within": {
    name: "Doom Within",
    baseDmg: 30, atkStat: "int", defStat: "res",
    targeting: { scope: "single", pool: "back" },
    types: ["Bomb"], tags: ["Magic"],
    inflicts: [{ status: "Fated", stacks: 1 }],
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!target) return;
      target._fatedDamage = (target._fatedDamage ?? 0) + ((totalDamage ?? 0));
    },
  },

  "fate_of_misfortune": {
    name: "Fate of Misfortune",
    baseDmg: 30, atkStat: "int", defStat: "res",
    types: ["Bomb"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [{ status: "Unlucky", stacks: 3 }],
    onHit: (attacker, target, gameState) => {
      if (!target) return;
      target._fatedDamage = (target._fatedDamage ?? 0) * 1.25;
    },
    cooldown: 1,
  },

  "fate_of_futility": {
    name: "Fate of Futility",
    baseDmg: 10, atkStat: "int", defStat: "res",
    types: ["Bomb"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [{ status: "Doomed", stacks: 2 }],
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!target) return;
      target._fatedDamage = (target._fatedDamage ?? 0) + (totalDamage ?? 0) * 1.5;
    },
    cooldown: 1,
  },

  "doom_foretold": {
    name: "Doom Foretold",
    baseDmg: 40, atkStat: "int", defStat: "res",
    types: ["Bomb"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [
      { status: "Fated", stacks: 1},
      { status: "Doomed", stacks: 2},
    ],
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!target) return;
      target._fatedDamage = (target._fatedDamage ?? 0) * 1.5;
    },
    cooldown: 3,
  },

  "wake_of_inevitability": {
    name: "Wake of Inevitability",
    baseDmg: 10, atkStat: "int", defStat: "res",
    types: ["Bomb"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    onHit: (attacker, target, gameState) => {
      if (!target) return;
      target._fatedRestoreHalf = true;
    },
    inflicts: [{ status: "Fated", stacks: 5 }],
    cooldown: 2,
  },

  "wake_of_desperation": {
    name: "Wake of Desperation",
    baseDmg: 100, atkStat: "int", defStat: "res",
    types: ["Bomb"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [{ status: "Fated", stacks: 1 }],
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!target) return;
      target._fatedDamage = (target._fatedDamage ?? 0) + ((totalDamage ?? 0));
    },
    cooldown: 3,
  },

  "fate_of_doom": {
    name: "Fate of Doom",
    inflictEnemies: [{ status: "Doomed", stacks: 3, target: "all" }],
    fieldEffect: {
      name: "Fate of Doom",
      duration: 5,
      damageModifiers: {},
      onTurnEnd: (gameState) => {
        const allEntities = [
          ...(gameState.teams?.player ?? []),
          ...(gameState.teams?.enemy  ?? []),
        ];
        for (const entity of allEntities) {
          if (!entity.alive) continue;
          const fated = Math.floor(entity._fatedDamage ?? 0);
          if (fated <= 0) continue;
          const actual = resolveStatusDamage(fated, ["Bomb"], [], entity, gameState);
          const taken = entity.takeDamage(actual, "status");
          gameState.eventBus?.emit("on_log", {
            message: `  [Fate of Doom] ${entity.name} takes ${taken} Fated damage! [${entity.currentHp}/${entity.maxHp} HP]`
          });
          gameState.eventBus?.emit("on_damage_taken", {
            target: entity, damage: taken, source: "status"
          });
        }
      },
    },
    cooldown: 9,
  },


  // =================
  // Extinguisher
  // ===============

  "water_hose": {
    name: "Water Hose",
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 25, atkStat: "int", defStat: "con",
      types: ["Water"], tags: ["Ranged", "Front"],
    })),
    inflicts: [{ status: "Wet", stacks: 2 }],
  },

  "axe_hack": {
    name: "Axe Hack",
    baseDmg: 60, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Melee", "Front", "Heavy", "Sharp", "Grounded"],
  },

  "dousing_flow": {
    name: "Dousing Flow",
    hits: Array.from({ length: 5 }, () => ({
      baseDmg: 20, atkStat: "int", defStat: "con",
      types: ["Water"], tags: ["Ranged", "Front"],
      inflicts: [{ status: "Wet", stacks: 1, chance: 75}],
    })),
    cooldown: 2,
  },

  "axetinguish": {
    name: "Axetinguish",
    getHits: (attacker, target) => {
      const burnStacks = target.getStatus("Burning")?.stacks ?? 0;
      return [{
        baseDmg: 50 + (burnStacks * 75),
        atkStat: "str", defStat: "con",
        types: ["Water"], tags: ["Melee", "Heavy", "Front", "Grounded", "Sharp"],
      }];
    },
    onHit: (attacker, target, gameState) => {
      if (!target) return;
      const burnStacks = target.getStatus("Burning")?.stacks ?? 0;
      if (burnStacks > 0) {
        tryReduceStacks(target, "Burning", burnStacks, "condition", gameState);
        applyStatus(target, "Wet", burnStacks, gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Axetinguish] ${burnStacks} Burning converted to ${burnStacks} Wet on ${target.name}`
        });
      }
    },
    inflictAllies: [{ status: "Soothe", stacks: 2, target: "all" }],
    cooldown: 3,
  },

  "drenching_spray": {
    name: "Drenching Spray",
    targeting:{ scope:"splash", pool: "back" },
    hits: [{ baseDmg: 80, atkStat: "int", defStat: "con", types: ["Water"], tags: ["Ranged", "Above"],
            inflicts: [{status: "Wet", stacks: 4}]}],
    splashHits: [{ baseDmg: 40, atkStat: "int", defStat: "con", types: ["Water"], tags: ["Ranged", "Above"],
            inflicts: [{status: "Wet", stacks: 2}]}],
    cooldown: 3,
  },

  "hypertorrent": {
    name: "Hypertorrent",
    targeting: { scope: "splash", pool: "front" },
    hits: Array.from({ length: 10 }, () => ({
      baseDmg: 40, atkStat: "int", defStat: "con",
      types: ["Water"], tags: ["Ranged", "Front"],
      inflicts: [{ status: "Wet", stacks: 2, chance: 75 }],
    })),
    splashHits: Array.from({ length: 10 }, () => ({
      baseDmg: 5, atkStat: "int", defStat: "con",
      types: ["Water"], tags: ["Ranged", "Front"],
      inflicts: [{ status: "Wet", stacks: 1, chance: 75 }],
    })),
    cooldown: 7,
  },

//---------------------
//Miner
//---------------------

  "mining_drill": {
    name: "Mining Drill",
    getHits: (attacker, target) => {
      const hasBuried = attacker.hasStatus("Buried");
      return Array.from({ length: 3 }, () => ({
        baseDmg: 20, atkStat: "str", defStat: "con",
        types: ["Normal"], tags: ["Melee", "Grounded", "Front", "Sharp"],
        ...(hasBuried ? { inflicts: [{ status: "Buried", stacks: 1, chance: 50 }] } : {}),
      }));
    },
  },

  "burrow": {
    // applies to self bured and deals earth below dmg.
    // can target back
    name: "Burrow",
    targeting : { scope: "single", pool: "back" },
    baseDmg: 45, atkStat: "str", defStat: "con",
    types: ["Earth"], tags: ["Below", "Grounded", "Melee"],
    inflicts: [{ status: "Buried", stacks: 3 }],
    inflictAllies: [{ status: "Buried", stacks: 3, target: "self" }],
    cooldown: 1,
  },

  "mine_blast": {
    // earth + bomb damage that will remove buried in exchange for a ton of damage per buried
    name: "Mine Blast",
    getHits: (attacker, target) => {
      const buriedStacks = target.getStatus("Buried")?.stacks ?? 0;
      return [{
        baseDmg: 60 + (buriedStacks * 15),
        atkStat: "str", defStat: "con",
        types: ["Earth", "Bomb"], tags: ["Below", "Grounded", "Ranged"],
      }];
    },
    onHit: (attacker, target, gameState) => {
      if (!target) return;
      const buriedStacks = target.getStatus("Buried")?.stacks ?? 0;
      if (buriedStacks > 0) {
        tryReduceStacks(target, "Buried", buriedStacks, "condition", gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Mine Blast] ${buriedStacks} Buried removed from ${target.name}`
        });
      }
    },
    cooldown: 3,
  },

  "drill_breaker": {
    name: "Drill Breaker",
    getHits: (attacker, target) => {
      const hasBuried = attacker.hasStatus("Buried");
      return Array.from({ length: 5 }, () => ({
        baseDmg: 15, atkStat: "str", defStat: "con",
        types: ["Normal"], tags: ["Melee", "Grounded", "Front", "Sharp"],
        ...(hasBuried ? { inflicts: [{ status: "Buried", stacks: 1, chance: 50 }] } : {}),
      }));
    },
    inflicts: [{ status: "Exposed", stacks: 2 }],
    inflictDebuffs: [{ stat: "con", value: -0.4 }],
    cooldown: 3,
  },

  "quarry_collapse": {
    name: "Quarry Collapse",
    getHits: (attacker, target, gameState) => [{
      baseDmg: 80, atkStat: "str", defStat: "con",
      types: ["Earth"], tags: ["Heavy", "Below"],
    }],
    targeting: { scope: "single", pool: "back" },
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!target) return;

      // Hit all other buried enemies for 2.5x damage
      const enemies = gameState.getEnemies?.(attacker) ?? [];
      for (const enemy of enemies) {
        if (!enemy.alive || enemy === target) continue;
        if (!enemy.hasStatus("Buried")) continue;
        const buried = enemy.getStatus("Buried").stacks;
        const dmg = Math.round(80 * 2.5 * (attacker.getStat("str") / enemy.getStat("con")));
        const actual = resolveStatusDamage(dmg, ["Earth"], ["Heavy", "Below"], enemy, gameState);
        const taken = enemy.takeDamage(actual, "aoe");
        gameState.eventBus?.emit("on_log", {
          message: `  [Quarry Collapse] ${enemy.name} takes ${taken} Earth damage!`
        });
        gameState.eventBus?.emit("on_damage_taken", { target: enemy, damage: taken, source: "aoe" });
      }

      // Primary target gets 2.5x if buried
      if (target.hasStatus("Buried")) {
        const bonus = Math.round(totalDamage * 1.5); // already dealt 1x, add 1.5x more
        const taken = target.takeDamage(bonus, "aoe");
        gameState.eventBus?.emit("on_log", {
          message: `  [Quarry Collapse] ${target.name} takes ${taken} bonus damage from Buried!`
        });
        gameState.eventBus?.emit("on_damage_taken", { target: target, damage: taken, source: "aoe" });
      }

      // Double all buried stacks on hit enemies
      const allEnemies = gameState.getEnemies?.(attacker) ?? [];
      for (const enemy of allEnemies) {
        if (!enemy.alive) continue;
        const buried = enemy.getStatus("Buried");
        if (!buried) continue;
        buried.stacks *= 2;
        gameState.eventBus?.emit("on_log", {
          message: `  [Quarry Collapse] ${enemy.name} Buried doubled to ${buried.stacks}!`
        });
      }

      // Self damage if attacker has Buried
      if (attacker.hasStatus("Buried")) {
        const selfDmg = Math.floor(attacker.maxHp * 0.2);
        attacker.takeDamage(selfDmg, "status");
        gameState.eventBus?.emit("on_log", {
          message: `  [Quarry Collapse] ${attacker.name} takes ${selfDmg} self damage from Buried!`
        });
        gameState.eventBus?.emit("on_damage_taken", { target: attacker, damage: selfDmg, source: "status" });
      }
    },
    cooldown: 6,
  },



  // ==============================================================
  // Shaman 
  // ==============================================================

  // Earth support/debuffer/statuser/healer. Buried support
  // should have 1 basic, 3 skills, 1 special

  "stone_hex": {
    name: "Stone Hex",
    baseDmg: 45, atkStat: "int", defStat: "res",
    types: ["Earth"], tags: ["Magic"],
    inflicts: [{ status: "Buried", stacks: 1 }],
  },

  "subsuming_earth": {
    name: "Subsuming Earth",
    targeting : { scope: "single", pool: "back" },
    baseDmg: 60, atkStat: "int", defStat: "res",
    types: ["Earth"], tags: ["Below", "Grounded", "Magic"],
    inflicts: [{ status: "Buried", stacks: 3 }],
    cooldown: 2,
  },

  "earth_totem": {
    name: "Earth Totem",
    onHit: (attacker, primary, gameState) => {
      const teamKey = gameState.isPlayerTeam?.(attacker) ? "player" : "enemy";
      const totem = {
        name: `${attacker.name}'s Earth Totem`,
        level: attacker.level,
        stats: {
          ...attacker.baseStats
        },
        crit: { rate: 0, damage: 0 },
        typeResists: { },
        tagResists:  { },
        passive: null, row: "front",
        basicAttacks: [{
          name: "Earth Blessing",
          inflictBuffs: [
            { stat: "con", value: 0.2, target: "all" },
            { stat: "str", value: 0.2, target: "all" },
          ],
        }],
        skills: [], special: null,
        _isSummon: true,
        _owner: attacker._uid,
      };
      gameState.spawnEntity?.(totem, teamKey);
    },
    cooldown: 7,
  },

  "geospirit_ritual": {
    name: "Geospirit Ritual",
    onHit: (attacker, primary, gameState) => {
      const allies = gameState.getAllies?.(attacker) ?? [];

      const applyRitual = (heal) => {
        for (const ally of allies) {
          applyStatus(ally, "Buried", 2, gameState);
          applyStatus(ally, "Wrath", 2, gameState);
          ally.heal(heal, gameState);
        }
      };

      applyRitual(attacker.getStat("int") * 4);
      const allAllies = gameState.getAllies?.(attacker) ?? [];
      const totems = allAllies.filter(e => e._owner === attacker._uid && e.alive);
      console.log(allAllies);
      for (let i = 0; i < totems.length; i++) {
        applyRitual(totems[i].getStat("int") * 4);
        gameState.eventBus?.emit("on_log", {
          message: `  [Geospirit Ritual] ${totems[i].name} amplifies the ritual!`
        });
      }
    },
    cooldown: 3,
  },

  "terrashatter":{
    name: "Terrashatter",
    targeting : { scope: "all", pool: "front" },
    getHits: (attacker, target) => {
      const buriedStacks = target.getStatus("Buried")?.stacks ?? 0;
      return [{
        baseDmg: 75 + (buriedStacks * 25),
        atkStat: "int", defStat: "res",
        types: ["Earth"], tags: ["Below", "Grounded", "Magic"],
      }];
    },

    cooldown: 7
  },


  //===============================
  // Nomad
  //===============================

  "wind_blade": {
    name: "Wind Blade",
    baseDmg: 55, atkStat: "int", defStat: "con",
    types: ["Wind"], tags: ["Sharp", "Piercing", "Magic"],
    critDamageBonus: 25,
  },

  "gentle_breeze": {
    name: "Gentle Breeze",
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.15), target: "chosen" },
    inflictBuffs: [{ stat: "spd", value: 0.3, target: "chosen" }],
    cooldown: 1,
  },

  "updraft": {
    name: "Updraft",
    baseDmg: 75, atkStat: "int", defStat: "con",
    types: ["Wind"], tags: ["Magic", "Below"],
    inflicts: [{status: "Airborne", stacks: 3}],
    cooldown: 2,
  },

  "tailwind": {
    name: "Tailwind",
    targeting : { scope: "all", pool: "front" },
    baseDmg: 75, atkStat: "int", defStat: "con",
    types: ["Wind"], tags: ["Magic", "Front"],
    inflictEnemies: [{status: "Airborne", stacks: 2, target: "all"}],
    inflictBuffs: [{ stat: "spd", value: 0.35, target: "all" }],
    inflictDebuffs: [{ stat: "spd", value: -0.35, target: "all"}],
    cooldown: 4,
  },

  "serene_zephyr": {
    name: "Serene Zephyr",
    targeting: { scope: "all", pool: "front" },
    getHits: (attacker, target, gameState) => {
      const airborneStacks = target.getStatus("Airborne")?.stacks ?? 0;
      const hitCount = Math.min(16, 1 + airborneStacks);
      return Array.from({ length: hitCount }, () => ({
        baseDmg: 25, atkStat: "int", defStat: "con",
        types: ["Wind"], tags: ["Magic", "Front"],
      }));
    },
    onHit: (attacker, primary, gameState, totalDamage) => {
      const enemies = gameState.getEnemies?.(attacker) ?? [];
      const totalAirborne = enemies.reduce((sum, e) => sum + (e.getStatus("Airborne")?.stacks ?? 0), 0);
      const healAmount = Math.floor(Math.max(2, totalAirborne) * attacker.getStat("spd"));

      const allies = gameState.getAllies?.(attacker) ?? [];
      for (const ally of [...allies, attacker]) {
        ally.heal(healAmount, gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Serene Zephyr] ${ally.name} healed for ${healAmount} HP`
        });
      }
    },
    cooldown: 6
  },



  //--=-=-=-=--=-=-=-=-=-=-=-=--=--=
  // Lancer
  //-==-=--==-=--=-=-==-=--===-=--=-
  "lance_thrust": {
    name: "Lance Thrust",
    baseDmg: 60, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Piercing", "Melee", "Front", "Grounded"],
  },

  "lance_rush": {
    name: "Lance Rush",
    baseDmg: 75, atkStat: "spd", defStat: "con",
    types: ["Normal"], tags: ["Fast", "Melee", "Front", "Grounded"],
    inflictBuffs:   [{ stat: "spd", value: 0.25, target: "self" }],
    cooldown: 2,
  },

  "full_speed_ahead": {
    name: "Full Speed Ahead",
    inflictAllies:  [
      { status: "Nitro", stacks: 4, target: "self" },
      { status: "Flash Power", stacks: 1, target: "self" },
    ],
    cooldown: 4,
  },

  "charging_impaler": {
    name: "Charging Impaler",
    baseDmg: 125, atkStat: "str+spd", defStat: "con+spd",
    types: ["Normal"], tags: ["Sharp", "Piercing", "Melee", "Front", "Grounded", "Fast"],
    cooldown: 3,
  },

  "hyperpiercer": {
    name: "Charging Impaler",
    baseDmg: 340, atkStat: "str+spd", defStat: "con+spd",
    types: ["Normal"], tags: ["Sharp", "Piercing", "Melee", "Front", "Grounded", "Fast"],
    cooldown: 6,
  },

//-------------------
// Cleric
//-------------------

  "smite": {
    name: "Smite",
    baseDmg: 35, atkStat: "int", defStat: "res",
    types: ["Holy"], tags: ["Above", "Magic"],
    inflicts: [{ status: "Weak", stacks: 1 }],
  },

  "pray": {
    name: "Pray",
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.10), target: "chosen" },
  },

  "purify": {
    name: "Purify",
    inflictAllies: [
      { status: "Cleanse", stacks: 3, target: "chosen" },
      { status: "Soothe",  stacks: 3, target: "chosen" },
    ],
    cooldown: 2,
  },

  "holy_light": {
    name: "Holy Light",
    baseDmg: 55, atkStat: "int", defStat: "res",
    types: ["Holy"], tags: ["Above", "Magic"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [
      { status: "Weak",   stacks: 2 },
      { status: "Dispel", stacks: 2 },
    ],
    cooldown: 2,
  },

  "divine_pact": {
    name: "Divine Pact",
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.15), target: "all" },
    inflictAllies: [{ status: "Healing", stacks: 2, target: "all" }],
    cooldown: 3,
  },

  "prayer_to_the_true_god": {
    name: "Prayer to the True God",
    targeting: { scope: "all", pool: "front" },
    hits: Array.from({ length: 4}, () => ({
      baseDmg: 40, atkStat: "int", defStat: "res",
      types: ["Holy"], tags: ["Above", "Magic"],
      inflicts: [{ status: "Decay", stacks: 2, chance: 50 }],
    })),
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.35), target: "all" },
    cooldown: 12,
  },



///-------------------------
// Plasmic
///-------------------------
  
  "plasma_shot":{
    name: "Plasma Shot",
    getHits: (attacker, target) => {
      if (attacker.row === "back") {
        return [{
          baseDmg: 65, atkStat: "int", defStat: "con",
          types: ["Energy"], tags: ["Ranged"],
          inflicts: [{ status: "Overload", stacks: 1 }],  
        }];
      }
      else {
        return [{
          baseDmg: 75, atkStat: "int", defStat: "con",
          types: ["Energy"], tags: ["Ranged"], 
          inflicts: [{ status: "Stun", stacks: 1 }],  
        }];
      }
    },
  },

  "blink":{
    // when self is front, transfer self to back and spawn a plasma spider that will have a self destruct attack
    // when self is back, transfer self to front and then gain Counter (1) and Nimble (2)
    name: "Blink",

    onHit: (attacker, primary, gameState) => {

      if (attacker.row === "front") {
        attacker.row = "back";
        //spawn spider
        const spiderHp  = Math.floor(attacker.baseStats["hp"] / 2);
        const spiderStr = Math.floor(attacker.baseStats["str"] * 1.5);
        const spiderInt = Math.floor(attacker.baseStats["int"] * 1.5);
        const spiderCon = Math.floor(attacker.baseStats["con"]);
        const spiderRes = Math.floor(attacker.baseStats["res"]);
        const spiderSpd = Math.floor(attacker.baseStats["spd"] * 1.5);
        const teamKey = gameState.isPlayerTeam?.(attacker) ? "player" : "enemy";
        const spider = {
          name: "Plasma Spider",
          _isSummon: true,
          _owner: attacker._uid,
          level: attacker.level,
          stats: { hp: spiderHp, spd: spiderSpd, str: spiderStr, int: spiderInt, con: spiderCon, res: spiderRes },
          crit: { rate: 5, damage: 50 },
          typeResists: {}, tagResists: {},
          passive: null, row: "front",
          basicAttacks: [{
            name: "Explode",
            baseDmg: 100, atkStat: "int", defStat: "con",
            types: ["Energy"], tags: ["Ranged"],
            inflicts: [{ status: "Overload", stacks: 1 }], 
            onHit: (attacker, primary, gameState) => {
              attacker.currentHp = 0;
              attacker.alive     = false;
              gameState.eventBus?.emit("on_ko", { target: attacker, attacker: attacker });
              gameState.eventBus?.emit("on_ko", { target: attacker, attacker: attacker });
            },
          }],
          skills: [], special: null,
        };
        const spawned = gameState.spawnEntity?.(spider, teamKey);

      } else { //row is back
        attacker.row = "front";
        applyStatus(attacker, "Nimble", 1, gameState);
        applyStatus(attacker, "Barrier", 1, gameState);
        applyStatus(attacker, "Haste", 1, gameState);
      }
    },
    cooldown: 1,
  },

  "plasma_grenade": {
    //apply overload 2, 135 dmg int vs con.
    //if back do overload 3 instead. if front weak 2 as well
    name: "Plasma Grenade",
    getHits: (attacker, target) => {
      if (attacker.row === "back") {
        return [{
          baseDmg: 100, atkStat: "int", defStat: "con",
          types: ["Energy"], tags: ["Ranged"],
          inflicts: [{ status: "Overload", stacks: 3 }],  
        }];
      }
      else {
        return [{
          baseDmg: 115, atkStat: "int", defStat: "con",
          types: ["Energy"], tags: ["Ranged"], 
          inflicts: [
            { status: "Overload", stacks: 2 },
            { status: "Stun", stacks: 2 },
          ],  
        }];
      }
    },
    cooldown: 2,
  },

  "energy_bubble": {
    name: "Energy Bubble",
    inflictAllies: [
      { status: "Barrier",   stacks: 2, target: "chosen" },
    ],
    shieldAllies: { formula: (a) => Math.floor((a.getStat("int") + a.getStat("res")) * 2.5), target: "chosen" },
    cooldown: 3,
  },

  "plasma_arsenal": {
    // multi hit when back
    // str energy melee that will deal way more crd when front
    name: "Plasma Arsenal",
    getHits: (attacker, target) => {
      if (attacker.row === "back") {
        const ovStacks = target.getStatus("Overload")?.stacks ?? 0;

        return Array.from({ length: ovStacks }, () => ({
          baseDmg: 35, atkStat: "int", defStat: "con",
          types: ["Energy"], tags: ["Ranged"],
          inflicts: [{ status: "Overload", stacks: 1, chance: 50 }],  
        }));
      }
      else {
        return [{
          baseDmg: 100, atkStat: "str+int", defStat: "con",
          types: ["Energy"], tags: ["Melee", "Grounded", "Sharp", "Front"], 
          critDamageBonus: 50,
        }];
      }
    },
    cooldown: 3,
  },
  
  "plasmatism": {
    name: "Plasmatism",
    inflictAllies: [
      { status: "Wrath", stacks: 2, target: "self" },
      { status: "Haste",   stacks: 2, target: "self" },
    ],
    onHit: (attacker, primary, gameState) => {
      attacker.crit.damage += 50;
      gameState.eventBus?.emit("on_log", {
        message: `  [Plasmatism] ${attacker.name} CRD increased to ${attacker.crit.damage}`
      });
    },
    cooldown: 5,
  },

  //=========================
  // Voltilizer
  //=========================

  "jolt": {
    name: "Jolt",
    baseDmg: 45, atkStat: "int", defStat: "res",
    types: ["Electric"], tags: ["Front", "Ranged"],
    inflicts: [{ status: "Shocked", stacks: 1 }],
    onHit: (attacker, primary, gameState) => {
      attacker._voltage = (attacker._voltage ?? 0) + 2;
    },
  },

  "connect": {
    name: "Connect",
    baseDmg: 25, atkStat: "int", defStat: "res",
    types: ["Electric"], tags: ["Front", "Ranged", "Contact"],
    inflicts: [{ status: "Shocked", stacks: 1 }],
    onHit: (attacker, primary, gameState) => {
      const voltageConsumed = Math.min( 5, (attacker._voltage ?? 0) );
      const bankConsumed = Math.min(10, (attacker._vbank ?? 0) );
      attacker._voltage = (attacker._voltage ?? 0) - voltageConsumed;
      attacker._vbank = (attacker._vbank ?? 0) - bankConsumed;
      applyStatus(primary, "Shocked", Math.floor(voltageConsumed / 2) + bankConsumed, gameState);
    },
  },

  "jumpstart": {
    //adds a bunch of voltage, maybe 6-7?
    name: "Jumpstart",
    baseDmg: 55, atkStat: "int", defStat: "res",
    types: ["Electric"], tags: ["Front", "Ranged", "Contact"],
    inflicts: [{ status: "Shocked", stacks: 3 }],
    onHit: (attacker, primary, gameState) => {
      attacker._voltage = (attacker._voltage ?? 0) + 8;
    },
    cooldown: 3
  },

  "capacitor": {
    //banks some voltage that can be discharged later for big damage, and based on the amount of banking,
    //gain shield? or dmg percentage?
    name: "Capacitor",
    onHit: (attacker, primary, gameState) => {
      const banked = Math.floor((attacker._voltage ?? 0) / 2);
      attacker._vbank = (attacker._vbank ?? 0) + banked;
      attacker.addBuff("int", banked * 0.05, "Capacitor", gameState);
      attacker.addShield((banked ?? 0) * attacker.getStat("hp") * 0.02, attacker, gameState);
    },
    cooldown: 2,
  },

  "tesla_coil": {
    // deal a good amount of dmg?
    name: "Tesla Coil",
    hits: Array.from({ length: 8 }, () => ({
      baseDmg: 20, atkStat: "int", defStat: "res",
      types: ["Electric"], tags: ["Ranged"],
      inflicts: [{ status: "Shocked", stacks: 1, chance: 75}],
    })),
    onHit: (attacker, primary, gameState) => {
      attacker._voltage = (attacker._voltage ?? 0) + 5;
    },
    cooldown: 2,
  },

  "voltaic_discharge": {
    // deal damage based on current voltage, banked voltage (should contribte more ) and shocking
    // to deal a bunch of damage.
    name: "Voltaic Discharge",
    
    getHits: (attacker, target, gameState) => {
      const shocked = Math.floor((target.getStatus("Shocked")?.stacks ?? 0) / 10);
      const volt_bonus =  Math.floor((attacker._voltage ?? 0) / 2);
      const bank_bonus = Math.min(20, (attacker._vbank ?? 0));
      const volt_bank_bonus = volt_bonus + bank_bonus + shocked;
      return [
        {
          baseDmg: 10 * (volt_bank_bonus), atkStat: "int", defStat: "res",
          types: ["Electric"], tags: ["Ranged"],
        },
      ];
    },

    onHit: (attacker, primary, gameState) => {
      const voltageConsumed = (attacker._voltage ?? 0);
      const bankConsumed = Math.min(20, (attacker._vbank ?? 0) );
      attacker._voltage = (attacker._voltage ?? 0) - voltageConsumed;
      attacker._vbank = (attacker._vbank ?? 0) - bankConsumed;
      applyStatus(primary, "Shocked", Math.floor(voltageConsumed / 2) + bankConsumed * 2, gameState);
    },
    cooldown: 5,
  },

  //======================
  // Gunner
  //-=-===================

  "rifle_fire": {
  // +1 hit per follow-up, up to +3 hits
    name: "Rifle Fire",
    getHits: (attacker, target, gameState) => {
      const fupStacks = attacker.getStatus("Follow-up")?.stacks ?? 0
      const hitCount = Math.min(6, 1 + fupStacks);
      return Array.from({ length: hitCount }, () => ({
        baseDmg: 35, atkStat: "str", defStat: "con",
        types: ["Normal"], tags: ["Ranged", "Front"],
      }));
    },
  },

  "reload": {
//gives self follow-up 1
    name: "Reload",
    inflictAllies: [{ status: "Follow-up", stacks: 1, target: "self" }],
    cooldown: 1,
  },

  "speedload": {
// gives self follow-up 2, Wrath 1, and +35% spd.
    name: "Speedload",
    inflictAllies: [
      { status: "Follow-up", stacks: 2, target: "self" },
      { status: "Wrath",     stacks: 1, target: "self" },
    ],
    inflictBuffs:  [{ stat: "spd", value: 0.35, target: "self" }],
    cooldown: 3,
  },

  "medkit": {
// patch self or an ally up, heals equal to 5*int
    name: "Medkit",
    healAllies:    { formula: (a) => Math.floor(a.getStat("int") * 5), target: "chosen" },
    inflictAllies: [      { status: "Healing",   stacks: 1, target: "chosen" },],
    cooldown: 3,
  },

  "headpopper": {
// extra 20 crit rate and 50 crit dmg
    name: "Headpopper",
    baseDmg: 105, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Ranged", "Piercing", "Front"],
    critDamageBonus: 150,
    guaranteedCrit: (attacker, target, gameState) => {
      return gameState?.rollChance?.(attacker, attacker.crit.rate + 35) ?? false;
    },
    cooldown: 3
  },

  "mark_of_a_marksman": {
// increases crit rate and crit damage. gain follow-up 2.
    name: "Mark of a Marksman",
    inflictAllies: [
      { status: "Follow-up", stacks: 2, target: "self" },
    ],
    onHit: (attacker, primary, gameState) => {
      attacker.crit.damage += 25;
      attacker.crit.rate += 10;
      gameState.eventBus?.emit("on_log", {
        message: `  [Mark of a Marksman] ${attacker.name} CR% increased ${attacker.crit.rate} and CRD increased ${attacker.crit.damage}`
      });
    },
    cooldown: 4,
  },


  //=========================
  // Hunter
  //=========================

  "heavy_barrel": {
    name: "Heavy Barrel",
    baseDmg: 75, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Ranged", "Heavy", "Front"], 
  },

  "netgun": {
//applies snared 2, very spammable, maybe cd 1
    name: "Netgun",
    baseDmg: 45, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Ranged"],
    inflicts: [{ status: "Snared", stacks: 2 }],
    cooldown: 1,
  },
  "cold_trap": {
// applies snared 2 and chilled 4, deals a lotta ice dmg
    name: "Cold Trap",
    baseDmg: 85, atkStat: "str", defStat: "con",
    types: ["Ice"], tags: ["Grounded", "Below"],
    inflicts: [
      { status: "Snared", stacks: 2 },
      { status: "Chill", stacks: 4 },
      { status: "Freeze", stacks: 2 },
    ],
    cooldown: 3,
  },
  "frostbite_shells": {
// 2 hit ice dmg that deals a good amt of dmg and applies freeze 2, +1 for every 5 chill.
    name: "Frostbite Shells",
    getHits: (attacker, target, gameState) => {
      const freezeStacks = target.getStatus("Freeze")?.stacks ?? 0;
      const chillStacks = target.getStatus("Chill")?.stacks ?? 0;

      return Array.from({ length: 2 }, () => ({
        baseDmg: 55 + (freezeStacks * 5) + (chillStacks * 2), atkStat: "str", defStat: "con",
        types: ["Ice"], tags: ["Ranged", "Front", "Heavy"],
      }));
    },
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!target) return;
      const chillStacks = target.getStatus("Chill")?.stacks ?? 0;
      applyStatus(target, "Freeze", 2 + Math.floor(chillStacks / 2), gameState);
    },
    cooldown: 3,
  },

  "embrittled_shattering": {
  // breaks a lot of freeze in exchange for big damage and reduced defenses
    name: "Embrittled Shattering",
    
    getHits: (attacker, target, gameState) => {
      const freezeStacks = target.getStatus("Freeze")?.stacks ?? 0;
      const consumed = Math.floor(freezeStacks / 2);
      return [
        {
          baseDmg: 325 + (consumed * 50), atkStat: "str", defStat: "con",
          types: ["Ice"], tags: ["Ranged", "Heavy"],
        },
      ];
    },
    onHit: (attacker, primary, gameState) => {
      const freezeStacks = primary.getStatus("Freeze")?.stacks ?? 0;
      const consumed = Math.floor(freezeStacks / 2);
      tryReduceStacks(primary, "Freeze", consumed , gameState);
    },
    inflictDebuffs: [
      { stat: "res", value: -0.25 },
      { stat: "con", value: -0.25 },
    ],
    cooldown: 6,
  },


  //=========================
  // Disarralion
  //=========================

  "disarray_dicer": {
    name: "Disarray Dicer",
    hits: [
      { baseDmg: 15, atkStat: "str", defStat: "con", types: ["Chaotic"], tags: ["Sharp", "Melee", "Front", "Grounded"],
        inflicts: [{ status: "Bleed", stacks: 1, chance: 75 }] },
      { baseDmg: 15, atkStat: "str", defStat: "con", types: ["Chaotic"], tags: ["Sharp", "Melee", "Front", "Grounded"],
        inflicts: [{ status: "Bleed", stacks: 1, chance: 75 }] },
      { baseDmg: 35, atkStat: "str", defStat: "con", types: ["Chaotic"], tags: ["Sharp", "Melee", "Front", "Grounded"],
        inflicts: [{ status: "Bleed", stacks: 2, chance: 75 }] },
    ],
  },

  "entropic_endothermia": {
    name: "Entropic Endothermia",
    hits: [
      {
        baseDmg: 35, atkStat: "str", defStat: "con",
        types: ["Chaotic", "Ice"], tags: ["Sharp", "Melee", "Front", "Grounded"],
        inflicts: [{status: "Chill", stacks: 2}, {status: "Freeze", stacks: 2, chance: 50}]
      },
      {
        baseDmg: 90, atkStat: "str", defStat: "con",
        types: ["Chaotic", "Ice"], tags: ["Sharp", "Below", "Grounded"],
        inflicts: [{status: "Freeze", stacks: 2, chance: 50}, {status: "Staggered", stacks: 1}]
      },
    ],
    cooldown: 3,
  },

  "discordian_discharge": {
    name: "Discordian Discharge",
    targeting: { scope: "splash", pool: "front" },
    hits: [{ baseDmg: 125, atkStat: "str", defStat: "con", types: ["Chaotic", "Electric"], tags: ["Sharp", "Melee", "Front", "Heavy"], critDamageBonus: 50,
      inflicts: [{status: "Shocked", stacks: 3}]}],
    splashHits: [{ baseDmg: 45, atkStat: "str", defStat: "res", types: ["Chaotic", "Electric"], tags: ["Magic"], critDamageBonus: 50,
      inflicts: [{status: "Shocked", stacks: 2, chance: 75}]}],
    cooldown: 3
  },

  "chaotic_conflagration": {
    name: "Chaotic Conflagration",
    baseDmg: 105, atkStat: "str", defStat: "con",
    types: ["Chaotic", "Fire"], tags: ["Melee", "Magic"],
    inflicts: [{status: "Unfocused", stacks: 2, chance: 50}, 
               {status: "Burning", stacks: 4},
              ],
    inflictDebuffs: [
      { stat: "spd", value: -0.25 },
    ],
    cooldown: 3,
  },

  "havoc_helstorm": {
    name: "Havoc Helstorm",
    targeting: { scope: "all", pool: "front" },
    hits: [
      { baseDmg: 35, atkStat: "str", defStat: "con",
        types: ["Chaotic", "Fire"],     tags: ["Magic", "Above"],
        inflicts: [{ status: "Burning", stacks: 5 , chance: 99 }] },
      { baseDmg: 35, atkStat: "str", defStat: "res",
        types: ["Chaotic", "Ice"],      tags: ["Magic", "Above"],
        inflicts: [{ status: "Chill",   stacks: 5, chance: 99 }, { status: "Freeze", stacks: 2, chance: 40 }] },
      { baseDmg: 35, atkStat: "str", defStat: "res",
        types: ["Chaotic", "Electric"], tags: ["Magic", "Above"],
        inflicts: [{ status: "Shocked", stacks: 5, chance: 99 }] },
      { baseDmg: 35, atkStat: "str", defStat: "con",
        types: ["Chaotic"],             tags: ["Sharp", "Above"],
        inflicts: [{ status: "Bleed",   stacks: 5, chance: 99 }] },
    ],
    cooldown: 6,
  },

// ==============================================================
// BEEFCAKE
// ==============================================================

  "haymaker": {
    name: "Haymaker",
    baseDmg: 65, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Contact", "Melee", "Grounded", "Heavy", "Front"],
  },

  "iron_grip": {
    name: "Iron Grip",
    baseDmg: 40, atkStat: "con", defStat: "con",
    types: ["Normal"], tags: ["Contact", "Melee", "Grounded", "Heavy", "Front"],
    inflicts: [{ status: "Snared", stacks: 2 }],
  },

  "pumping_iron": {
    name: "Pumping Iron",
    inflictAllies: [{ status: "Simple", stacks: 2, target: "chosen" }],
    inflictBuffs: [
      { stat: "str", value: 0.25, target: "chosen" },
    ],
    cooldown: 1,
  },

  "headbutt": {
    name: "Headbutt",
    baseDmg: 90, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Contact", "Melee", "Grounded", "Heavy", "Front"],
    inflicts: [{ status: "Staggered", stacks: 1 }],
    cooldown: 3,
  },

  "body_block": {
    name: "Body Block",
    inflictAllies: [
      { status: "Targeted",  stacks: 3, target: "self" },
      { status: "Protected", stacks: 2, target: "self" },
    ],
    cooldown: 4,
  },

  "maximum_overdrive": {
    name: "Maximum Overdrive",
    targeting: { scope: "all", pool: "front" },
    baseDmg: 150, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Contact", "Melee", "Grounded", "Heavy"],
    inflictAllies: [
      { status: "Simple",  stacks: 3, target: "all" },
      { status: "Valiant", stacks: 2, target: "all" },
    ],
    cooldown: 8,
  },

// ==============================================================
// Harpy
// ==============================================================


  "feather_barrage": {
    name: "Feather Barrage",
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 25, atkStat: "str", defStat: "con",
      types: ["Wind"], tags: ["Sharp", "Ranged", "Above"],
      inflicts: [{ status: "Bleed", stacks: 1, chance: 50 }],
    })),
  },

  "soar": {
    name: "Soar",
    inflictAllies: [{ status: "Airborne", stacks: 3, target: "self" }],
    cooldown: 1,
  },

  "gale_slash": {
    name: "Gale Slash",
    hits: Array.from({ length: 4 }, () => ({
      baseDmg: 30, atkStat: "str", defStat: "con",
      types: ["Wind"], tags: ["Sharp", "Magic", "Above"],
      inflicts: [{ status: "Bleed", stacks: 1, chance: 60 }],
    })),
    cooldown: 2,
  },

  "twister": {
    name: "Twister",
    baseDmg: 55, atkStat: "str", defStat: "res",
    types: ["Wind"], tags: ["Sharp", "Magic"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [{ status: "Airborne", stacks: 3, target: "all" }],
    cooldown: 3,
  },

  "skydive": {
    name: "Skydive",
    getHits: (attacker, target) => {
      const airborneStacks = attacker.getStatus("Airborne")?.stacks ?? 0;
      return [{
        baseDmg: 70 + (15 * airborneStacks),
        atkStat: "str+spd", defStat: "con+spd",
        types: ["Wind"], tags: ["Contact", "Melee", "Above", "Fast"],
        critDamageBonus: 25,
      }];
    },
    hitInfo: ["70 + (15 * self Airborne stacks)", "str+spd", "con+spd", ["Wind"], ["Contact", "Melee", "Above", "Fast"]],
    onHit: (attacker, target, gameState) => {
      const airborne = attacker.getStatus("Airborne");
      if (!airborne) return;
      const half = Math.floor(airborne.stacks / 2);
      tryReduceStacks(attacker, "Airborne", half, "condition", gameState);
      gameState.eventBus?.emit("on_log", {
        message: `  [Skydive] ${attacker.name} loses ${half} Airborne stacks`
      });
    },
    cooldown: 3,
  },



  "hurricane": {
    name: "Hurricane",
    inflictAllies: [{ status: "Airborne", stacks: 4, target: "self" }],
    fieldEffect: {
      name: "Hurricane",
      duration: 4,
      onTurnEnd: (gameState) => {
        const harpy = gameState.hurricane_owner;
        if (!harpy || !harpy.alive) return;
        const enemies = gameState.getEnemies?.(harpy) ?? [];
        for (const target of enemies) {
          if (!target.alive) continue;
          // Wind damage
          const dmg = Math.round(((harpy.level - 1) / 10 + 1) * 25);
          const actual = resolveStatusDamage(dmg, ["Wind"], ["Above"], target, gameState);
          const taken = target.takeDamage(actual, "field", harpy.name);
          gameState.eventBus?.emit("on_damage_taken", { target, damage: taken, source: "status" });
          gameState.eventBus?.emit("on_log", { message: `  [Hurricane] ${target.name} takes ${taken} Wind damage!` });
          if (target.hasStatus("Airborne")) {
            applyStatus(target, "Bleed", 2, gameState);
          }
          // Airborne on all
          applyStatus(target, "Airborne", 1, gameState);

        }
      },
    },
    onHit: (attacker, primary, gameState) => {
      const effect = gameState.fieldEffects[gameState.fieldEffects.length - 1];
      if (effect) effect.name_owner = attacker.name
      gameState.hurricane_owner = attacker;

    },
    cooldown: 8,
  },

  // ===================
  // Android
  // ===================

  "electric_buzz": {
    name: "Electric Buzz",
    baseDmg: 40, atkStat: "int", defStat: "res",
    inflicts: [{ status: "Shocked", stacks: 1 }],
    types: ["Electric"], tags: ["Magic", "Front"],
  },

  "overclock": {
    name: "Overclock",
    inflictAllies: [
      { status: "Focused", stacks: 2, target: "chosen" },
      { status: "Haste", stacks: 1, target: "chosen" },
    ],
    cooldown: 1,
  },

  "synchronize": {
    name: "Synchronize",
    inflictAllies: [{ status: "Focused", stacks: 2, target: "all" }],
    onHit: (attacker, primary, gameState) => {
      const intBuffs  = attacker.buffs.get("int") ?? [];
      const intTotal  = intBuffs.reduce((sum, mod) => sum * (1+mod.value), 1) - 1 ;
      if (intTotal <= 0) return;
      const allies = gameState.getAllies?.(attacker) ?? [];
      for (const ally of allies) {
        if (ally === attacker) continue;
        ally.addBuff("int", intTotal, "Synchronize", gameState);
        gameState.eventBus?.emit("on_log", {
          message: `  [Synchronize] ${ally.name} gains +${Math.round(intTotal * 100)}% INT`
        });
      }
    },
    cooldown: 4,
  },

  "circuit_surge": {
    name: "Circuit Surge",
    baseDmg: 65, atkStat: "int", defStat: "res",
    types: ["Electric"], tags: ["Magic"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [{ status: "Shocked", stacks: 2, target: "all" }],
    cooldown: 2,
  },

  "emergency_reboot": {
    name: "Emergency Reboot",
    inflictAllies: [
      { status: "Healing", stacks: 2, target: "chosen" },
      { status: "Cleanse", stacks: 2, target: "chosen" },
      { status: "Soothe", stacks: 2, target: "chosen" },
    ],
    inflictBuffs:  [{ stat: "spd", value: 0.35, target: "chosen" }],
    cooldown: 3,
  },


  "hyperdrive": {
    name: "Hyperdrive",
    targeting: { scope: "all", pool: "front" },
    baseDmg: 80, atkStat: "int", defStat: "res",
    types: ["Electric"], tags: ["Magic", "Above"],
    inflictEnemies: [{ status: "Shocked", stacks: 3, target: "all" }],
    inflictAllies:  [
      { status: "Haste",   stacks: 1, target: "all" },
      { status: "Focused", stacks: 3, target: "all" },
    ],
    inflictBuffs: [
      { stat: "spd", value: 0.35, target: "all" },
      { stat: "int", value: 0.35, target: "all" },
    ],
    cooldown: 6,
  },


  // ===================
  // Dancer
  // ===================
  "twirl": {
    name: "Twirl",
    hits: [
      { baseDmg: 25, atkStat: "str", defStat: "con", types: ["Wind"], tags: ["Melee", "Contact", "Grounded"] },
      { baseDmg: 25, atkStat: "str", defStat: "con", types: ["Wind"], tags: ["Melee", "Contact", "Grounded"] },
    ],
    onHit: (attacker, primary, gameState, totalDamage) => {
      const healAmount = Math.floor(attacker.maxHp * 0.05);
      attacker.heal(healAmount, gameState);
    },
  },

  "cute_pose": {
    name: "Cute Pose",
    targeting: { scope: "single", pool: "back", canTargetAllies: true },
    description: "Deals damage and inflicts Confused (1) or heals allies",
    baseDmg: 10, atkStat: "str", defStat: "res",
    types: ["Wind"], tags: ["Magic"],
    inflicts: [{ status: "Confused", stacks: 1 }],
    allyEffect: {
      shieldAllies: {
        formula: (attacker) => Math.floor(attacker.getStat("hp") * 0.15),
        target: "chosen",
      },
    },
  },


  "spotlight": {
    name: "Spotlight",
    inflictAllies: [{ status: "Targeted", stacks: 2, target: "chosen" }],
    shieldAllies:  { formula: (a) => Math.floor(a.maxHp * 0.15), target: "chosen" },
    cooldown: 3,
  },

  "encore": {
    name: "Encore",
    inflictAllies: [
      { status: "Follow-up", stacks: 1, target: "chosen" },
      { status: "Haste",     stacks: 1, target: "chosen" },
    ],
    cooldown: 2,
  },

  "idol_chant": {
    name: "Idol Chant",
    baseDmg: 35, atkStat: "int", defStat: "int",
    targeting: { scope: "all", pool: "front" },
    types: ["Wind"], tags: ["Magic"],
    inflictAllies: [{ status: "Chant", stacks: 1, target: "self" }],
    cooldown: 4,
  },

  "grand_finale": {
    name: "Grand Finale",
    // Resets all cooldowns of a chosen ally
    onHit: (attacker, primary, gameState) => {
      const allies = gameState.getAllies?.(attacker) ?? [];
      // chosenAlly passed as primary in utility path
      const target = primary ?? allies[0];
      if (!target) return;
      for (const skill of target.skills ?? []) {
        skill.currentCd = 0;
      }
      if (target.special?.currentCd) target.special.currentCd = 0;
      gameState.eventBus?.emit("on_log", {
        message: `  [Grand Finale] ${target.name}'s cooldowns reset!`
      });
    },
    cooldown: 6,
  },

//======================
// Doktor
//======================

  "big_syringe": {
    name: "Big Syringe",
    targeting: { scope: "single", pool: "front", canTargetAllies: true },
    description: "Deals damage and inflicts Poison (2) or heals allies",
    baseDmg: 45, atkStat: "int", defStat: "res",
    types: ["Bio"], tags: ["Ranged", "Vile", "Front", "Sharp"],
    inflicts: [{ status: "Poisoned", stacks: 2 }],
    allyEffect: {
      healAllies: {
        formula: (attacker) => Math.floor(attacker.getStat("hp") * 0.15),
        target: "chosen",
      },
    },
  },

  "blood_splotch": {
    name: "Blood Splotch",
    targeting: { scope: "all", pool: "front" },
    baseDmg: 15, atkStat: "int", defStat: "res",
    types: ["Bio"], tags: ["Vile", "Ranged", "Front", "Acidic"],
    inflicts: [{ status: "Grossed", stacks: 2 }],
    cooldown: 1,
  },


  "patchup": {
    name: "Patchup",
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.15), target: "chosen" },
    onHit: (attacker, primary, gameState) => {
      const target = primary ?? attacker;
      const negativeCount = [...target.statuses].filter(([n]) => statusRegistry[n]?.type === "negative").length;
      // Bonus heal per negative status
      if (negativeCount > 0) {
        const bonusHeal = Math.floor(target.maxHp * 0.05 * negativeCount);
        target.heal(bonusHeal, gameState);
      }
      applyStatus(target, "Cleanse", 1 + negativeCount, gameState);
      applyStatus(target, "Soothe",  1 + negativeCount, gameState);
    },
    cooldown: 2,
  },

  "biohazardous_payload": {
    name: "Biohazardous Payload",
    baseDmg: 55, atkStat: "int", defStat: "res",
    types: ["Bio"], tags: ["Vile", "Ranged", "Acidic"],
    inflicts: [{ status: "Diseased", stacks: 1 }],
    cooldown: 2,
  },

  "adrenaline_booster": {
    name: "Adrenaline Booster",
    inflictAllies: [{ status: "Valiant", stacks: 2, target: "chosen" }],
    inflictBuffs: [
      { stat: "str", value: 0.35, target: "chosen" },
      { stat: "int", value: 0.35, target: "chosen" },
      { stat: "spd", value: 0.35, target: "chosen" },
    ],
    cooldown: 3,
  },

  "viral_antagonist": {
    name: "Viral Antagonist",
    inflictEnemies: [
      { status: "Diseased", stacks: 2, target: "all" },
      { status: "Weak",     stacks: 2, target: "all" },
      { status: "Tired",    stacks: 1, target: "all" },
    ],
    cooldown: 8,
  },

//=======================
// General
//=======================


  "artillery_strike": {
    name: "Artillery Strike",
    baseDmg: 55, atkStat: "int", defStat: "con",
    types: ["Bomb"], tags: ["Above", "Ranged"],
    targeting: { scope: "single", pool: "back" },
  },

  "suppression_fire": {
    name: "Suppression Fire",
    targeting: { scope: "all", pool: "front" },
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 15, atkStat: "int", defStat: "con",
      types: ["Normal"], tags: ["Above", "Ranged"],
      inflicts: [{ status: "Staggered", stacks: 1, chance: 40 }],
    })),
    cooldown: 1
  },

  "cluster_bomb": {
    name: "Cluster Bomb",
    targeting: { scope: "splash", pool: "front" },
    hits:       [{ baseDmg: 80, atkStat: "int", defStat: "con", types: ["Bomb"], tags: ["Above", "Ranged"] }],
    splashHits: [{ baseDmg: 30, atkStat: "int", defStat: "con", types: ["Bomb"], tags: ["Above", "Ranged"] }],
    inflicts:      [{ status: "Exposed", stacks: 1 }],
    inflictEnemies:[{ status: "Exposed", stacks: 1, target: "all" }],
    cooldown: 3,
  },

  "carpet_bombing": {
    name: "Carpet Bombing",
    targeting: { scope: "all", pool: "front" },
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 35, atkStat: "int", defStat: "con",
      types: ["Bomb"], tags: ["Above", "Ranged"],
    })),
    cooldown: 4,
  },

  "airstrike_barrage": {
    name: "Airstrike Barrage",
    baseDmg: 110, atkStat: "int", defStat: "con",
    types: ["Bomb"], tags: ["Above", "Ranged"],
    targeting: { scope: "single", pool: "back" },
    critDamageBonus: 25,
    inflicts: [
      { status: "Exposed",    stacks: 2 },
      { status: "Vulnerable", stacks: 1 },
    ],
    cooldown: 4,
  },

  "awe_of_bombardment": {
    name: "Awe of Bombardment",
    targeting: { scope: "all", pool: "front" },
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 60, atkStat: "int", defStat: "con",
      types: ["Bomb"], tags: ["Above", "Ranged"],
      inflicts: [{ status: "Exposed", stacks: 1 }],
    })),
    cooldown: 7,
  },


//=======================
// Golem
//=======================
  "stone_fist": {
    name: "Stone Fist",
    baseDmg: 50, atkStat: "con", defStat: "con",
    types: ["Earth"], tags: ["Heavy", "Melee", "Contact", "Grounded", "Front"],
  },

  "fortify": {
    name: "Fortify",
    shieldAllies: { formula: (a) => Math.floor(a.maxHp * 0.15), target: "self" },
  },


  "boulder_toss": {
    name: "Boulder Toss",
    baseDmg: 100, atkStat: "con", defStat: "con",
    types: ["Earth"], tags: ["Above", "Heavy", "Ranged"],
    inflicts: [{ status: "Buried", stacks: 1 }],
    onHit: (attacker, primary, gameState) => {
      const cost = Math.floor(attacker.maxHp * 0.10);
      attacker.takeDamage(cost, "status");
      gameState.eventBus?.emit("on_log", { message: `  [Boulder Toss] ${attacker.name} spends ${cost} HP` });
      gameState.eventBus?.emit("on_damage_taken", { target: attacker, damage: cost, source: "status" });
    },
    cooldown: 2,
  },

  "seismic_slam": {
    name: "Seismic Slam",
    baseDmg: 100, atkStat: "con", defStat: "con",
    types: ["Earth"], tags: ["Heavy", "Melee", "Contact", "Grounded", "Below"],

    inflicts: [
      { status: "Buried",    stacks: 2 },
      { status: "Staggered", stacks: 1 },
    ],
    onHit: (attacker, primary, gameState) => {
      const cost = Math.floor(attacker.maxHp * 0.15);
      attacker.takeDamage(cost, "status");
      gameState.eventBus?.emit("on_log", { message: `  [Seismic Slam] ${attacker.name} spends ${cost} HP` });
      gameState.eventBus?.emit("on_damage_taken", { target: attacker, damage: cost, source: "status" });
    },
    cooldown: 3,
  },

  "earthen_wall": {
    name: "Earthen Wall",
    shieldAllies: { formula: (a) => Math.floor(a.maxHp * 0.3), target: "self" },
    inflictBuffs:  [{ stat: "con", value: 0.30, target: "self" }],
    cooldown: 4,
  },


  "tectonic_collapse": {
    name: "Tectonic Collapse",
    baseDmg: 140, atkStat: "con", defStat: "con",
    types: ["Earth"], tags: ["Below", "Heavy"],
    inflicts: [{ status: "Buried", stacks: 3 }],
    onHit: (attacker, primary, gameState, totalDamage) => {
      const consumed = attacker.shield;
      if (consumed <= 0) return;
      attacker.shield = 0;
      const actual = resolveStatusDamage(consumed, ["Earth"], ["Below", "Heavy"], primary, gameState);
      const taken = primary.takeDamage(actual, "hit");
      gameState.eventBus?.emit("on_log", {
        message: `  [Tectonic Collapse] ${primary.name} takes ${taken} from consumed shield!`
      });
      gameState.eventBus?.emit("on_damage_taken", { target: primary, damage: taken, source: "hit" });
      gameState.eventBus?.emit("on_log", {
        message: `  [Tectonic Collapse] ${attacker.name} consumed ${consumed} shield!`
      });
    },
    hitInfo: ["140 (+ shield consumed as flat dmg)", "con", "con", ["Earth"], ["Below", "Heavy"]],
    cooldown: 8,
  },


  //=========================
  // Fridgling
  //=========================


  "frost_touch": {
    name: "Frost Touch",
    baseDmg: 30, atkStat: "int", defStat: "res",
    types: ["Ice"], tags: ["Magic", "Contact", "Melee"],
    inflicts: [{ status: "Chill", stacks: 1 }],
  },

  "ice_patch": {
    name: "Ice Patch",
    shieldAllies: { formula: (a) => Math.floor(a.getStat("int") * 4), target: "chosen" },
  },

  "glacial_barrier": {
    name: "Glacial Barrier",
    shieldAllies:  { formula: (a) => Math.floor(a.maxHp * 0.25), target: "chosen" },
    inflictAllies: [{ status: "Barrier", stacks: 2, target: "chosen" }],
    cooldown: 3,
  },

  "frozen_embrace": {
    name: "Frozen Embrace",
    healAllies:    { formula: (a) => Math.floor(a.maxHp * 0.20), target: "chosen" },
    inflictAllies: [{ status: "Soothe", stacks: 2, target: "chosen" }],
    cooldown: 3,
  },

  "blizzard_breath": {
    name: "Blizzard Breath",
    baseDmg: 45, atkStat: "int", defStat: "res",
    types: ["Ice"], tags: ["Magic", "Front"],
    inflictEnemies: [{ status: "Chill", stacks: 2}],
    inflictDebuffs: [{ stat: "spd", value: -0.20 }],
    cooldown: 2,
  },


  "absolute_zero": {
    name: "Absolute Zero",
    targeting: { scope: "all", pool: "front" },
    baseDmg: 75, atkStat: "int", defStat: "res",
    types: ["Ice"], tags: ["Magic"],
    inflictEnemies: [
      { status: "Chill",  stacks: 3, target: "all" },
      { status: "Freeze", stacks: 1, chance: 40,  target: "all" },
    ],
    inflictDebuffs: [{ stat: "spd", value: -0.30, target: "all" }],
    shieldAllies:   { formula: (a) => Math.floor(a.maxHp * 0.35), target: "all" },
    inflictAllies:  [{ status: "Barrier", stacks: 2, target: "all" }],
    cooldown: 8,
  },



  //=========================
  // Necromancer
  //=========================

  "dark_bolt": {
    name: "Dark Bolt",
    baseDmg: 45, atkStat: "int", defStat: "res",
    types: ["Dark"], tags: ["Magic", "Front"],
    inflicts: [{ status: "Cursed", stacks: 1 }],
  },

  "raise_skeleton": {
    name: "Raise Skeleton",
    onHit: (attacker, primary, gameState) => {
      const teamKey = gameState.isPlayerTeam?.(attacker) ? "player" : "enemy";
      const skelHp  = Math.floor(attacker.baseStats["hp"]  * 0.4);
      const skelStr = Math.floor(attacker.baseStats["int"] * 0.8);
      const skelInt = Math.floor(attacker.baseStats["int"] * 0.8);
      const skelCon = Math.floor(attacker.baseStats["con"] * 1.0);
      const skelRes = Math.floor(attacker.baseStats["res"] * 0.5);
      const skelSpd = Math.floor(attacker.baseStats["spd"] * 1.2);
      const skeleton = {
        name: "Skeleton",
        _isSummon: true,
        _owner: attacker._uid,
        level: attacker.level,
        stats: { hp: skelHp, spd: skelSpd, str: skelStr, int: skelInt, con: skelCon, res: skelRes },
        crit: { rate: 5, damage: 50 },
        typeResists: { "Holy": 2 }, tagResists: { "Heavy": 1.5, "Blunt" : 1.5 },
        passive: "undying_legion", row: "front",
        basicAttacks: [{
          name: "Bone Strike",
          baseDmg: 35, atkStat: "str", defStat: "con",
          types: ["Dark", "Normal"], tags: ["Melee", "Contact", "Front", "Blunt"],
        }],
        skills: [], special: null,
      };
      const spawned = gameState.spawnEntity?.(skeleton, teamKey);
      if (spawned) {
        gameState.eventBus?.emit("on_log", {
          message: `  [Raise Skeleton] ${attacker.name} summons a Skeleton!`
        });
      }
    },
    cooldown: 2,
  },

  "bone_volley": {
    name: "Bone Volley",
    getHits: (attacker, target, gameState) => {
      const allAllies = gameState.getAlliesAll?.(attacker) ?? [];
      const skelCount = allAllies.filter(e =>
        e._isSummon && e._owner === attacker._uid && e.alive
      ).length;
      const hitCount = Math.max(1, 1 + skelCount);
      console.log(`  [Bone Volley] ${hitCount} hits (${skelCount} skeletons)`);
      return Array.from({ length: hitCount }, () => ({
        baseDmg: 40, atkStat: "int", defStat: "con",
        types: ["Dark"], tags: ["Melee", "Contact", "Front", "Blunt"],
      }));
    },
    hitInfo: ["40 x (1 + skeleton count)", "int", "res", ["Dark"], ["Melee", "Contact", "Front", "Blunt"]],
    cooldown: 3,
  },

  "death_pact": {
    name: "Death Pact",
    // Sacrifice a skeleton to heal necromancer and apply Cursed to all enemies
    description: "Sacrifice the weakest skeleton to heal necromancer and apply Cursed (2) to all enemies",
    onHit: (attacker, primary, gameState) => {
      const allAllies = gameState.getAlliesAll?.(attacker) ?? [];
      const skeletons = allAllies.filter(e =>
        e._isSummon && e._owner === attacker._uid && e.alive
      );
      if (skeletons.length === 0) {
        gameState.eventBus?.emit("on_log", {
          message: `  [Death Pact] No skeletons to sacrifice!`
        });
        return;
      }
      // Kill the weakest skeleton
      const sacrifice = skeletons.reduce((a, b) => a.currentHp < b.currentHp ? a : b);
      sacrifice.currentHp = 0;
      sacrifice.alive = false;
      gameState.eventBus?.emit("on_entity_ko", { entity: sacrifice, attacker });
      gameState.eventBus?.emit("on_ko",        { target: sacrifice, attacker });

      const healAmount = Math.floor(attacker.maxHp * 0.25);
      attacker.heal(healAmount, gameState);

      const enemies = gameState.getEnemies?.(attacker) ?? [];
      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        applyStatus(enemy, "Cursed", 2, gameState);
      }
      gameState.eventBus?.emit("on_log", {
        message: `  [Death Pact] ${sacrifice.name} sacrificed! ${attacker.name} heals ${healAmount} HP and curses all enemies!`
      });
    },
    cooldown: 4,
  },


  "spiteful_curse": {
    name: "Spiteful Curse",
    baseDmg: 65, atkStat: "int", defStat: "res",
    types: ["Dark"], tags: ["Magic"],
    inflicts: [{ status: "Unlucky", stacks: 2 }],
    targeting: { scope: "single", pool: "back" }, 
    cooldown: 2,
  },


  "army_of_darkness": {
    name: "Army of Darkness",
    // Raise 3 skeletons at once + give all skeletons Haste(1)
    onHit: (attacker, primary, gameState) => {
      const teamKey = gameState.isPlayerTeam?.(attacker) ? "player" : "enemy";
      for (let i = 0; i < 3; i++) {
        const skelHp  = Math.floor(attacker.baseStats["hp"]  * 0.4);
        const skelStr = Math.floor(attacker.baseStats["int"] * 0.8);
        const skelInt = Math.floor(attacker.baseStats["int"] * 0.8);
        const skelCon = Math.floor(attacker.baseStats["con"] * 1.0);
        const skelRes = Math.floor(attacker.baseStats["res"] * 0.5);
        const skelSpd = Math.floor(attacker.baseStats["spd"] * 1.2);
        const skeleton = {
          name: "Skeleton",
          _isSummon: true,
          _owner: attacker._uid,
          level: attacker.level,
          stats: { hp: skelHp, spd: skelSpd, str: skelStr, int: skelInt, con: skelCon, res: skelRes },
          crit: { rate: 5, damage: 50 },
          typeResists: { "Holy": 2 }, tagResists: { "Heavy": 1.5, "Blunt" : 1.5 },
          passive: "undying_legion", row: "front",
          basicAttacks: [{
            name: "Bone Strike",
            baseDmg: 35, atkStat: "str", defStat: "con",
            types: ["Dark", "Normal"], tags: ["Melee", "Contact", "Front", "Sharp"],
          }],
          skills: [], special: null,
        };
        gameState.spawnEntity?.(skeleton, teamKey);
      }

      // Give all existing skeletons Haste(1)
      const allAllies = gameState.getAlliesAll?.(attacker) ?? [];
      const skeletons = allAllies.filter(e =>
        e._isSummon && e._owner === attacker._uid && e.alive
      );
      for (const skel of skeletons) {
        applyStatus(skel, "Haste", 1, gameState);
      }
      gameState.eventBus?.emit("on_log", {
        message: `  [Army of Darkness] ${attacker.name} raises 3 Skeletons and empowers the legion!`
      });
    },
    cooldown: 8,
  },

//=====================
// Deathliege
//=====================


  "shadow_smash": {
    name: "Shadow Smash",
    baseDmg: 60, atkStat: "str", defStat: "con",
    types: ["Dark"], tags: ["Melee", "Heavy", "Front", "Sharp", "Grounded"],
    inflicts: [{ status: "Cursed", stacks: 1 }],
  },

  "soul_siphon": {
    name: "Soul Siphon",
    baseDmg: 45, atkStat: "str", defStat: "res",
    types: ["Dark"], tags: ["Melee", "Contact", "Front", "Grounded"],
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!totalDamage) return;
      const heal = Math.floor(totalDamage * 0.5);
      attacker.heal(heal, gameState);
      gameState.eventBus?.emit("on_log", {
        message: `  [Soul Siphon] ${attacker.name} siphons ${heal} HP`
      });
    },
  },

  "terror_slash": {
    name: "Terror Slash",
    baseDmg: 80, atkStat: "str", defStat: "con",
    types: ["Dark"], tags: ["Melee", "Contact", "Front", "Sharp", "Grounded", "Heavy"],
    inflicts: [{ status: "Fear", stacks: 3 }],
    inflictDebuffs: [{ stat: "str", value: -0.20 }],
    cooldown: 3,
  },

  "raise_spectre": {
    name: "Raise Spectre",
    onHit: (attacker, primary, gameState) => {
      const teamKey  = gameState.isPlayerTeam?.(attacker) ? "player" : "enemy";
      const specHp   = Math.floor(attacker.baseStats["hp"]  * 0.5);
      const specStr  = Math.floor(attacker.baseStats["str"] * 1);
      const specInt  = Math.floor(attacker.baseStats["int"] * 1);
      const specCon  = Math.floor(attacker.baseStats["con"] * 0.8);
      const specRes  = Math.floor(attacker.baseStats["res"] * 0.8);
      const specSpd  = Math.floor(attacker.baseStats["spd"] * 1.2);
      const spectre = {
        name: "Spectre",
        _isSummon: true,
        _owner: attacker._uid,
        level: attacker.level,
        passive: null,
        stats: { hp: specHp, spd: specSpd, str: specStr, int: specInt, con: specCon, res: specRes },
        crit: { rate: 15, damage: 100 },
        typeResists: { "Holy": 1.5, "Normal": 0.5 }, tagResists: { "Magic": 1.5 },
        row: "front",
        basicAttacks: [
          {
            name: "Haunt",
            baseDmg: 50, atkStat: "str", defStat: "con",
            types: ["Dark"], tags: ["Melee", "Contact", "Front", "Sharp"],
            inflicts: [{ status: "Fear", stacks: 1, chance: 30 }],
          },
        ],
        skills: [], special: null,
      };
      const spawned = gameState.spawnEntity?.(spectre, teamKey);
      if (spawned) {
        gameState.eventBus?.emit("on_log", {
          message: `  [Raise Spectre] ${attacker.name} raises a Spectre!`
        });
      }
    },
    cooldown: 5,
  },

  "death_grasp": {
    name: "Death Grasp",
    baseDmg: 110, atkStat: "str", defStat: "con",
    types: ["Dark"], tags: ["Melee", "Contact", "Front", "Grounded", "Heavy"],
    inflicts: [
      { status: "Fear",       stacks: 2 },
      { status: "Cursed",     stacks: 2 },
      { status: "Staggered",  stacks: 1 },
    ],
    onHit: (attacker, target, gameState, totalDamage) => {
      if (!totalDamage) return;
      const heal = Math.floor(totalDamage * 0.6);
      attacker.heal(heal, gameState);
      gameState.eventBus?.emit("on_log", {
        message: `  [Death Grasp] ${attacker.name} siphons ${heal} HP`
      });
    },
    cooldown: 4,
  },

  "summon_death_eater": {
    name: "Summon Death Eater",
    onHit: (attacker, primary, gameState) => {
      const teamKey = gameState.isPlayerTeam?.(attacker) ? "player" : "enemy";
      const deHp    = Math.floor(attacker.baseStats["hp"]  * 1.25);
      const deStr   = Math.floor(attacker.baseStats["str"] * 1.25);
      const deInt   = Math.floor(attacker.baseStats["int"] * 1.25);
      const deCon   = Math.floor(attacker.baseStats["con"] * 1.25);
      const deRes   = Math.floor(attacker.baseStats["res"] * 1.25);
      const deSpd   = Math.floor(attacker.baseStats["spd"] * 0.8);
      const deathEater = {
        name: "Death Eater",
        _isSummon: true,
        _owner: attacker._uid,
        level: attacker.level,
        passive: null,
        stats: { hp: deHp, spd: deSpd, str: deStr, int: deInt, con: deCon, res: deRes },
        crit: { rate: 20, damage: 150 },
        typeResists: { "Holy": 2.0, "Dark": 0.5, "Normal": 0.5 },
        tagResists:  { "Magic": 0.5 },
        row: "front",
        basicAttacks: [
          {
            name: "Devour",
            baseDmg: 90, atkStat: "str", defStat: "con",
            types: ["Dark"], tags: ["Melee", "Contact", "Front", "Sharp", "Heavy", "Grounded"],
            inflicts: [{ status: "Fear", stacks: 1, chance: 50 }],
          },
          {
            name: "Soul Rend",
            baseDmg: 60, atkStat: "str", defStat: "con",
            types: ["Dark"], tags: ["Melee", "Contact", "Front", "Sharp"],
            inflicts: [{ status: "Cursed", stacks: 2 }],
            targeting: { scope: "all", pool: "front" }, 
            cooldown: 2,
          },
        ],
        skills: [], special: null,
      };
      const spawned = gameState.spawnEntity?.(deathEater, teamKey);
      if (spawned) {
        gameState.eventBus?.emit("on_log", {
          message: `  [Summon Death Eater] ${attacker.name} calls forth the Death Eater!`
        });
      }
    },
    cooldown: 99,
  },

//============================
// Scorpious
//============================

  "venomous_sting": {
    name: "Venomous Sting",
    baseDmg: 45, atkStat: "str", defStat: "con",
    types: ["Bio"], tags: ["Sharp", "Melee", "Front", "Vile", "Grounded"],
    inflicts: [{ status: "Poisoned", stacks: 2 }],
  },

  "poison_spray": {
    name: "Poison Spray",
    baseDmg: 25, atkStat: "str", defStat: "res",
    types: ["Bio"], tags: ["Ranged", "Vile"],
    targeting: { scope: "single", pool: "back" },
    inflictEnemies: [{ status: "Poisoned", stacks: 1 }],
    cooldown: 1,
  },

  "toxic_flurry": {
    name: "Toxic flurry",
    hits: Array.from({ length: 4 }, () => ({
      baseDmg: 25, atkStat: "str", defStat: "con",
      types: ["Bio"], tags: ["Sharp", "Melee", "Front", "Vile", "Grounded"],
      inflicts: [{ status: "Poisoned", stacks: 2, chance: 75 }],
    })),
    cooldown: 2,
  },

  "virulent_sting": {
    name: "Virulent Sting",
    baseDmg: 75, atkStat: "str", defStat: "con",
    types: ["Bio"], tags: ["Sharp", "Melee", "Front", "Vile", "Grounded"],
    inflicts: [
      { status: "Poisoned",  stacks: 3 },
      { status: "Weak",  stacks: 2 },
      { status: "Grossed",   stacks: 2 },
    ],
    cooldown: 3,
  },

  "plague_cloud": {
    name: "Plague Cloud",
    baseDmg: 55, atkStat: "str", defStat: "res",
    types: ["Bio"], tags: ["Ranged", "Vile"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [
      { status: "Poisoned", stacks: 2, target: "all" },
      { status: "Tired", stacks: 2, target: "all" },
    ],
    inflictDebuffs: [
      { stat: "int", value: -0.15, target: "all" },
      { stat: "str", value: -0.15, target: "all" },
    ],
    cooldown: 4,
  },


  "lethal_injection": {
    name: "Lethal Injection",
    getHits: (attacker, target) => {
      const poisonStacks = target.getStatus("Poisoned")?.stacks ?? 0;
      return [{
        baseDmg: 80 + poisonStacks * 35,
        atkStat: "str", defStat: "con",
        types: ["Bio"], tags: ["Sharp", "Melee", "Front", "Vile", "Grounded"],
        inflicts: [{ status: "Poisoned", stacks: 3 }],
      }];
    },
    hitInfo: ["80 + (25 x Poisoned stacks on target)", "str", "con", ["Bio"], ["Sharp", "Melee", "Front", "Vile", "Grounded"]],
    cooldown: 7,
  },


};