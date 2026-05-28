// src/data/attacks.js

import { applyStatus, tryReduceStacks } from "../engine/StatusSystem.js";

export const attackRegistry = {
  // dummy test
  "dummy_slap": {
    name: "Dummy slap",
    baseDmg: 1, atkStat: "str", defStat: "con",
    types: [], tags: [],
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
    baseDmg: 30, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Melee", "Front"],
    inflicts: [{ status: "Vulnerable", stacks: 4 }],
    cooldown: 3,
  },
  "shadestep": {
    name: "Shadestep",
    inflictAllies: [{ status: "Unassuming", stacks: 4, target: "self" }],
    inflictBuffs:  [{ stat: "spd", value: 0.5, target: "self" }],
    cooldown: 4,
  },
  "fakeout": {
    name: "Fakeout",
    baseDmg: 40, atkStat: "spd", defStat: "spd",
    types: ["Normal"], tags: ["Fast", "Melee"],
    guaranteedCrit: (attacker, target) => attacker.getStat("spd") > target.getStat("spd"),
    cooldown: 2,
  },
  "lucky_coin": {
    name: "Lucky Coin",
    baseDmg: 150, atkStat: "str", defStat: "con",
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
    cooldown: 3,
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
    baseDmg: 50, atkStat: "int", defStat: "res",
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
    shieldAllies: { formula: (a) => 40 + a.getStat("con") * 2, target: "self" },
  },
  "holy_breaker": {
    name: "Holy Breaker",
    baseDmg: 40, atkStat: "str", defStat: "con",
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
    baseDmg: 70, atkStat: "str", defStat: "con",
    types: ["Holy"], tags: ["Blunt", "Heavy", "Front", "Melee", "Grounded"],
    inflicts: [{ status: "Staggered", stacks: 1 }],
    cooldown: 3,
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
    hits: Array.from({ length: 2 }, () => ({
      baseDmg: 30, atkStat: "str", defStat: "con",
      types: ["Normal"], tags: ["Sharp", "Ranged"],
    })),
  },
  "pinning_shot": {
    name: "Pinning Shot",
    baseDmg: 40, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Ranged"],
    inflicts: [{ status: "Snared", stacks: 3 }],
    cooldown: 3,
  },
  "smeared_arrow": {
    name: "Smeared Arrow",
    baseDmg: 45, atkStat: "str", defStat: "con",
    types: ["Bio"], tags: ["Sharp", "Ranged", "Vile"],
    inflicts: [{ status: "Poisoned", stacks: 5 }],
    cooldown: 3,
  },
  "barrage": {
    name: "Barrage",
    hits: Array.from({ length: 3 }, () => ({
      baseDmg: 40, atkStat: "str", defStat: "con",
      types: ["Normal"], tags: ["Sharp", "Ranged"],
    })),
    inflictAllies: [{ status: "Follow-up", stacks: 1, target: "self" }],
    cooldown: 2,
  },
  "deadeye": {
    name: "Deadeye",
    baseDmg: 130, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Piercing", "Ranged"],
    guaranteedCrit: () => true,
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
    inflicts: [{ status: "Airborne", stacks: 2 }],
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
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.15), target: "random" },
  },
  "bountiful_bloom": {
    name: "Bountiful Bloom",
    healAllies: { formula: (a) => Math.floor(a.maxHp * 0.45), target: "all" },
    cooldown: 5,
  },
  "twisting_vines": {
    name: "Twisting Vines",
    baseDmg: 50, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Below", "Grounded"],
    inflicts: [{ status: "Rooted", stacks: 2 }],
    cooldown: 3,
  },
  "forest_guardian": {
    name: "Forest Guardian",
    inflictAllies: [
      { status: "Protected", stacks: 3, target: "chosen" },
      { status: "Barrier",   stacks: 2, target: "chosen" },
      { status: "Healing",   stacks: 1, target: "chosen" },
    ],
    cooldown: 5,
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
    baseDmg: 60, atkStat: "str", defStat: "con",
    types: ["Nature"], tags: ["Ranged", "Sharp", "Front"],
  },
  "vine_rupture": {
    name: "Vine Rupture",
    baseDmg: 100, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Sharp", "Grounded"],
    inflicts: [{ status: "Staggered", stacks: 1 }],
    cooldown: 2,
  },
  "razor_leaf": {
    name: "Razor Leaf",
    baseDmg: 70, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Sharp", "Piercing", "Ranged"],
    critDamageBonus: 50,
    cooldown: 3,
  },
  "bramblevine": {
    name: "Bramblevine",
    baseDmg: 70, atkStat: "int", defStat: "con",
    types: ["Nature"], tags: ["Sharp", "Below", "Grounded"],
    inflicts: [
      { status: "Rooted", stacks: 2 },
      { status: "Snared", stacks: 2 },
    ],
    cooldown: 3,
  },
  "overgrown": {
    name: "Overgrown",
    // Activates a field effect that hits all enemies at end of each turn for 6 turns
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
            ((attacker.level - 1) / 10 + 1) * 60 * (attacker.getStat("int") / target.getStat("con"))
          );
          target.takeDamage(dmg, "status");
          console.log(`  [Overgrown] ${target.name} takes ${dmg} Nature damage`);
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
      baseDmg: 5, atkStat: "int", defStat: "res",
      types: ["Fire"], tags: ["Magic", "Front"],
      inflicts: [{ status: "Burning", stacks: 1, chance: 50 }],
    })),
  },
  "total_torch": {
    name: "Total Torch",
    hits: Array.from({ length: 10 }, () => ({
      baseDmg: 5, atkStat: "int", defStat: "res",
      types: ["Fire"], tags: ["Magic"],
      inflicts: [{ status: "Burning", stacks: 1, chance: 50 }],
    })),
    cooldown: 2,
  },
  "flame_burst": {
    name: "Flame Burst",
    baseDmg: 70, atkStat: "int", defStat: "res",
    types: ["Fire"], tags: ["Magic"],
    inflicts: [{ status: "Burning", stacks: 3 }],
    cooldown: 3,
  },
  "blaze_fumes": {
    name: "Blaze Fumes",
    // Hits all enemies with Dry(2) + activates a field effect for 2 turns
    // that adds +1 to every Burning stack application
    targeting: { scope: "all", pool: "front" },
    baseDmg: 0, atkStat: "int", defStat: "res",   // 0 dmg — just the effects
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
    getHits: (attacker, target, gameState) => {
      const burning = target.getStatus("Burning")?.stacks ?? 0;
      const fireDmg = 10 * (burning * (burning + 1) / 2);
      console.log(`  [Flamb-raze] ${burning} Burning stacks → Fire base DMG: ${fireDmg}`);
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
    baseDmg: 10, atkStat: "str", defStat: "res",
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
      { stat: "res", value: -0.2 },
      { stat: "con", value: -0.2 },
    ],
    cooldown: 2,
  },
  "slick_skin": {
    name: "Slick Skin",
    healAllies:   { formula: (a) => Math.floor(a.maxHp * 0.2), target: "self" },
    inflictAllies: [{ status: "Protected", stacks: 1, target: "self" }],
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
      const tailHp  = Math.floor(attacker.maxHp * 0.5);
      const teamKey = gameState.getAlliesAll?.(attacker).includes(attacker) ? "player" : "enemy";
      const tail = {
        name: `${attacker.name}'s Tail`,
        level: attacker.level,
        stats: { hp: tailHp, spd: 1, str: 1, int: 1, con: tailHp, res: tailHp },
        crit: { rate: 0, damage: 0 },
        typeResists: {}, tagResists: {},
        passive: null, row: attacker.row,
        basicAttacks: [],
        skills: [],
        row: "front",
        special: null,
        _isTail: true,
        _tailOwner: attacker.name,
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
    baseDmg: 20, atkStat: "str", defStat: "res",
    types: ["Dark"], tags: ["Ranged"],
    inflicts: [{ status: "Blind", stacks: 1 }],
  },
  "consolidate": {
    name: "Consolidate",
    healAllies:   { formula: (a) => Math.floor(a.maxHp * 0.05), target: "self" },
    shieldAllies: { formula: (a) => 20 + a.getStat("con") + a.getStat("res"), target: "self" },
  },
  "malleable_goo": {
    name: "Malleable Goo",
    baseDmg: 40, atkStat: "str", defStat: "res",
    types: ["Void"], tags: ["Ranged"],
    inflicts: [{ status: "Conduit", stacks: 2 }],
    cooldown: 2,
  },
  "void_rain_pest": {
    name: "Void Rain",
    baseDmg: 10, atkStat: "str", defStat: "res",
    types: ["Void"], tags: ["Above", "Ranged"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [{ status: "Conduit", stacks: 1, target: "all" }],
    cooldown: 3,
  },
  "gelatinitity": {
    name: "Gelatinitity",
    inflictBuffs: [
      { stat: "con", value: 0.25, target: "self" },
      { stat: "res", value: 0.25, target: "self" },
    ],
    shieldAllies: {
      formula: (a) => 60 + (a.getStat("con") + a.getStat("res")) * 4,
      target: "self",
    },
    cooldown: 4,
  },
  "ravenous_void": {
    name: "Ravenous Void",
    targeting: { scope: "all", pool: "front" },
    getHits: (attacker, target) => [{
      baseDmg: 10, atkStat: "hp", defStat: "con+res+spd",
      types: ["Void"], tags: ["Contact"],
    }],
    inflictEnemies: [{ status: "Conduit", stacks: 1, target: "all" }],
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
      baseDmg: 35, atkStat: "str", defStat: "con",
      types: ["Dark"], tags: ["Sharp", "Melee", "Contact", "Grounded", "Front"],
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
    baseDmg: 140, atkStat: "str", defStat: "con",
    types: ["Dark"], tags: ["Back", "Piercing", "Sharp", "Melee", "Contact"],
    inflicts: [{ status: "Nullified", stacks: 1 }],
    targeting: { scope: "single", pool: "anyone" },
    cooldown: 3,
  },
  "reality_ripper": {
    name: "Reality Ripper",
    baseDmg: 750, atkStat: "str", defStat: "con",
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
    baseDmg: 35, atkStat: "int", defStat: "res",
    types: ["Void"], tags: ["Magic"],
    targeting: { scope: "single", pool: "back" },
    emitsEvent: { name: "on_observation", payload: (a) => ({ entity: a }) },
  },
  "void_curse": {
    name: "Void Curse",
    baseDmg: 60, atkStat: "int", defStat: "res",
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
    cooldown: 3,
  },
  "nullish_gaze": {
    name: "Nullish Gaze",
    // vs enemies: flat 2% max HP damage + Limbo(1) + observation
    // vs allies:  heal for INT * 4 (no damage, no Limbo)
    targeting: { scope: "single", pool: "back", canTargetAllies: true },
    getHits: (attacker, target, gameState) => {
      const allies = gameState.getAlliesAll?.(attacker) ?? [];
      if (allies.includes(target)) return []; // no damage vs allies
      return [{
        baseDmg: Math.floor(target.maxHp * 0.05),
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
        formula: (attacker) => attacker.getStat("int") * 4,
        target: "chosen",
      },
    },
    cooldown: 2,
  },
  "awaiting_abyss": {
    name: "Awaiting Abyss",
    fieldEffect: {
      name: "Awaiting Abyss",
      duration: 4,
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
      baseDmg: 25, atkStat: "str", defStat: "con",
      types: ["Dark"], tags: ["Contact"],
    })),
  },
  "void_bolt": {
    name: "Void Bolt",
    baseDmg: 35, atkStat: "int", defStat: "res",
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
      { baseDmg: 50, atkStat: "str", defStat: "con", types: ["Dark"], tags: ["Contact"] },
      { baseDmg: 60, atkStat: "int", defStat: "int", types: ["Void"], tags: ["Magic"] },
    ],
    inflicts: [
      { status: "Snared", stacks: 2 },
      { status: "Fear",   stacks: 2 },
    ],
    cooldown: 3,
  },
  "void_pulse": {
    name: "Void Pulse",
    baseDmg: 85, atkStat: "int", defStat: "res",
    types: ["Void"], tags: ["Magic"],
    inflicts: [{ status: "Limbo", stacks: 1 }],
    cooldown: 2,
  },
  "seeker_of_absence": {
    name: "Seeker of Absence",
    targeting: { scope: "all", pool: "front" },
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
    inflicts: [{ status: "Burning", stacks: 1, chance: 30 }],
  },

  "smith": {
    name: "Smith",
    // vs enemies: damage. vs allies: shield = 40 + STR*2
    baseDmg: 40, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Heavy", "Blunt", "Melee", "Grounded"],
    targeting: { scope: "single", pool: "front", canTargetAllies: true },
    allyEffect: {
      shieldAllies: { formula: (a) => 40 + a.getStat("str") * 2, target: "chosen" },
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
    // Apply Fire Up status to an ally — TurnEngine checks on next attack dealt
    inflictAllies: [{ status: "Flash Power", stacks: 1, target: "random" }],
    // Flash Power is the closest proxy — it adds 150% base DMG to next hit
    // True Fire Up (30% of total dealt as bonus Fire) needs engine support
    // Using Flash Power as a placeholder with a note
    cooldown: 3,
  },

  "heavy_smash": {
    name: "Heavy Smash",
    baseDmg: 100, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Heavy", "Melee", "Grounded"],
    inflicts: [{ status: "Staggered", stacks: 1 }],
    inflictAllies: [{ status: "Tired", stacks: 1, target: "self" }],
    cooldown: 3,
  },

  "overforge": {
    name: "Overforge",
    // Give all allies shield (100 + STR*10) and accelerate their CDs by 1
    shieldAllies: { formula: (a) => 100 + a.getStat("str") * 10, target: "all" },
    reduceCd: { amount: 1, target: "all" },
    cooldown: 5,
  },

  // ==============================================================
  // UNDINE
  // ==============================================================

  "water_stream": {
    name: "Water Stream",
    baseDmg: 25, atkStat: "int", defStat: "con",
    types: ["Water"], tags: ["Ranged", "Front"],
    inflicts: [{ status: "Wet", stacks: 1 }],
  },

  "refreshing_stream": {
    name: "Refreshing Stream",
    // Heal a chosen ally for 5% max HP + Soothe(1)
    healAllies:    { formula: (a) => Math.floor(a.maxHp * 0.05), target: "random" },
    inflictAllies: [{ status: "Soothe", stacks: 1, target: "random" }],
  },

  "soothing_wellspring": {
    name: "Soothing Wellspring",
    // Heal chosen ally for 30% max HP, Soothe(3), +20% SPD, Wet(2)
    healAllies:    { formula: (a) => Math.floor(a.maxHp * 0.30), target: "random" },
    inflictAllies: [
      { status: "Soothe", stacks: 3, target: "random" },
      { status: "Wet",    stacks: 2, target: "random" },
    ],
    inflictBuffs:  [{ stat: "spd", value: 0.2, target: "random" }],
    cooldown: 2,
  },

  "spring_geyser": {
    name: "Spring Geyser",
    // Damages target + Wet(2) on target, Wet(1) on all allies and all other enemies
    baseDmg: 60, atkStat: "int", defStat: "con",
    types: ["Water"], tags: ["Below", "Grounded"],
    inflicts: [{ status: "Wet", stacks: 2 }],
    inflictEnemies: [{ status: "Wet", stacks: 1, target: "all" }],
    inflictAllies:  [{ status: "Wet", stacks: 1, target: "all" }],
    cooldown: 3,
  },

  "water_bubble": {
    name: "Water Bubble",
    // Shield ally: 90 + INT*10, bonus 10% per Wet stack the ally has
    // +20% CON and RES
    shieldAllies: {
      formula: (attacker, chosenAlly) => {
        const base = 90 + attacker.getStat("int") * 10;
        const wetBonus = chosenAlly ? (chosenAlly.getStatus("Wet")?.stacks ?? 0) * 0.1 : 0;
        return Math.floor(base * (1 + wetBonus));
      },
      target: "random",
    },
    inflictBuffs: [
      { stat: "con", value: 0.2, target: "random" },
      { stat: "res", value: 0.2, target: "random" },
    ],
    cooldown: 3,
  },

  "fountain_of_revitalization": {
    name: "Fountain of Revitalization",
    healAllies:    { formula: (a) => Math.floor(a.maxHp * 0.70), target: "all" },
    inflictAllies: [
      { status: "Soothe",  stacks: 5, target: "all" },
      { status: "Cleanse", stacks: 5, target: "all" },
    ],
    cooldown: 6,
  },

  // ==============================================================
  // SPOTTER
  // ==============================================================

  "precise_shot": {
    name: "Precise Shot",
    baseDmg: 30, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Ranged"],
    // +20 CR% on this attack specifically — roll with boosted rate
    guaranteedCrit: (attacker) => Math.random() * 100 < (attacker.crit.rate + 20),
  },

  "assisted_fire": {
    name: "Assisted Fire",
    inflictAllies: [{ status: "Follow-up", stacks: 1, target: "random" }],
  },

  "focus_fire": {
    name: "Focus Fire",
    // Apply Targeted(2) to an enemy, Follow-up(2) to ALL allies
    baseDmg: 0, atkStat: "str", defStat: "con",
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
    skipStatRatio: true,
    inflicts: [{ status: "Vulnerable", stacks: 3 }],
    onHit: (attacker, primary, gameState) => {
      const enemies = gameState.getEnemies?.(attacker) ?? [];
      for (const e of enemies) {
        if (e.hasStatus("Unassuming")) {
          e.statuses.delete("Unassuming");
          gameState?.systems?.pipeline?.unregister(`Unassuming__${e.name}`);
          gameState?.systems?.eventBus?.off(`Unassuming__${e.name}`);
          console.log(`  [Target Tracking] ${e.name} Unassuming removed!`);
        }
      }
    },
    cooldown: 3,
  },

  "supportive_callin": {
    name: "Supportive Call-in",
    baseDmg: 80, atkStat: "int", defStat: "con",
    types: ["Bomb"], tags: ["Above"],
    targeting: { scope: "single", pool: "front", canTargetAllies: true },
    inflicts: [{ status: "Vulnerable", stacks: 1 }],
    allyEffect: {
      healAllies: { formula: (a) => Math.floor(a.maxHp * 0.40), target: "chosen" },
    },
    cooldown: 4,
  },

  "marked_for_death": {
    name: "Marked for Death",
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
    getHits: (attacker, target, gameState) => {
      const movingFirst = attacker.getStat("spd") > target.getStat("spd");
      return [{
        baseDmg: movingFirst ? 60 : 30,
        atkStat: "str", defStat: "con",
        types: ["Normal"], tags: ["Ranged", "Fast", "Front"],
      }];
    },
  },

  "go_fast": {
    name: "Go Fast!",
    inflictAllies: [{ status: "Haste", stacks: 1, target: "random" }],
    cooldown: 2,
  },

  "speedy_delivery": {
    name: "Speedy Delivery",
    // +25% SPD to ally, Haste(1) to self
    inflictAllies: [
      { status: "Haste", stacks: 1, target: "self" },
    ],
    inflictBuffs: [{ stat: "spd", value: 0.25, target: "random" }],
    cooldown: 3,
  },

  "fast_draw": {
    name: "Fast Draw",
    // Hits 1 extra time for each turn Scout is ahead of target in SPD
    getHits: (attacker, target) => {
      const spdDiff  = attacker.getStat("spd") - target.getStat("spd");
      const hitCount = Math.max(1, 1 + Math.floor(spdDiff / 10));
      const base = 25+spdDiff;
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
    shieldAllies: { formula: (a) => Math.floor(a.maxHp * 0.20), target: "self" },
  },

  "symbiotic_spike": {
    name: "Symbiotic Spike",
    // Consumes half shield, that amount is added to damage pre-multipliers
    getHits: (attacker, target) => {
      const consumed = Math.floor(attacker.shield * 0.5);
      attacker.shield = Math.ceil(attacker.shield * 0.5);
      console.log(`  [Symbiotic Spike] Consumed ${consumed} shield → +${consumed} base DMG`);
      return [{
        baseDmg: 90 + consumed,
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
    baseDmg: 40, atkStat: "int", defStat: "int",
    types: ["Bio"], tags: ["Ranged", "Vile"],
    onHit: (attacker, target, gameState, totalDamage) => {
      attacker.addShield(totalDamage ?? 0, attacker, gameState);
      console.log(`  [Amalgamate] ${attacker.name} gains ${totalDamage ?? 0} shield from damage dealt`);
    },
    cooldown: 2,
  },

  "perfect_symbiosis": {
    name: "Perfect Symbiosis",
    // Consumes ALL shield, hits 1 + 1 per 25% max HP consumed
    getHits: (attacker, target) => {
      const consumed = attacker.shield;
      attacker.shield = 0;
      const extraHits = Math.floor(consumed / (attacker.maxHp * 0.25));
      const hitCount  = 1 + extraHits;
      console.log(`  [Perfect Symbiosis] Consumed ${consumed} shield → ${hitCount} hits`);
      return [
        { baseDmg: 100, atkStat: "str", defStat: "con", types: ["Bio"], tags: ["Sharp", "Piercing", "Melee", "Vile"] },
        ...Array.from({ length: extraHits }, () => ({
          baseDmg: consumed, atkStat: "str", defStat: "con",
          skipStatRatio: true,
          types: ["Bio"], tags: ["Sharp", "Piercing", "Melee", "Vile"],
        })),
      ];
    },
    cooldown: 6,
  },

  // ==============================================================
  // DUCHESS
  // ==============================================================

  "dainty_whack": {
    name: "Dainty Whack",
    baseDmg: 10, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Melee", "Front"],
    inflicts: [{ status: "Confused", stacks: 1, chance: 5 }],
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
        baseDmg: 5, atkStat: "int", defStat: "int",
        types: ["Normal"], tags: ["Magic", "Vile"],
        inflicts: [{ status: "Confused", stacks: 1, chance: 5 }],
      },
      {
        baseDmg: 30, atkStat: "int", defStat: "int",
        types: ["Normal"], tags: ["Magic"],
        inflicts: [{ status: "Poisoned", stacks: 2 }],
      },
    ],
    cooldown: 2,
  },

  "hidden_snake": {
    name: "Hidden Snake",
    baseDmg: 60, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Back", "Melee", "Grounded", "Sharp"],
    targeting: { scope: "single", pool: "anyone" },
    cooldown: 2,
  },

  "look_pretty": {
    name: "Look Pretty",
    inflictAllies: [
      { status: "Unassuming", stacks: 2, target: "self" },
      { status: "Healing",    stacks: 2, target: "self" },
    ],
    // 5% chance per enemy for Confused(1)
    onHit: (attacker, primary, gameState) => {
      const enemies = gameState.getEnemies?.(attacker) ?? [];
      for (const e of enemies) {
        const succeeded = gameState.rollChance?.(attacker, 5) ?? (Math.random() < 0.05);
        if (succeeded) {
          applyStatus(e, "Confused", 1, gameState);
          console.log(`  [Look Pretty] ${e.name} is confused!`);
        }
      }
    },
    cooldown: 4,
  },

  "call_the_guards": {
    name: "Call the Guards!",
    onHit: (attacker, primary, gameState) => {
      const guardHp  = Math.floor(attacker.maxHp * 0.5);
      const guardStr = Math.floor(attacker.getStat("str") * 2.5);
      const guardInt = Math.floor(attacker.getStat("int") * 2.5);
      const guardCon = Math.floor(attacker.getStat("con") * 4.5);
      const guardRes = Math.floor(attacker.getStat("res") * 1.0);
      const guardSpd = Math.floor(attacker.getStat("spd") * 1.5);
      const teamKey  = gameState.getAlliesAll?.(attacker).includes(attacker) ? "player" : "enemy";
      const guard = {
        name: "Guard",
        level: attacker.level,
        stats: { hp: guardHp, spd: guardSpd, str: guardStr, int: guardInt, con: guardCon, res: guardRes },
        crit: { rate: 5, damage: 50 },
        typeResists: {}, tagResists: {},
        passive: null, row: "front",
        basicAttacks: [{
          name: "Sword Slash",
          baseDmg: 40, atkStat: "str", defStat: "con",
          types: ["Normal"], tags: ["Front", "Sharp", "Melee", "Grounded"],
        }],
        skills: [], special: null,
      };
      const spawned = gameState.spawnEntity?.(guard, teamKey);
      if (spawned) {
        applyStatus(spawned, "Targeted", 99, gameState);
      }
    },
    cooldown: 10,
  },

  // ==============================================================
  // ROBOT
  // ==============================================================

  "shock_pulse": {
    name: "Shock Pulse",
    baseDmg: 40, atkStat: "str", defStat: "res",
    types: ["Electric"], tags: ["Ranged", "Front"],
  },

  "overvolt_discharge": {
    name: "Overvolt Discharge",
    baseDmg: 50, atkStat: "str", defStat: "res",
    types: ["Electric"], tags: ["Ranged"],
    targeting: { scope: "all", pool: "front" },
    inflictEnemies: [{ status: "Shocked", stacks: 1, target: "all" }],
    reduceCd: { amount: 1, target: "self" },
    cooldown: 2,
  },

  "power_sink": {
    name: "Power Sink",
    inflictAllies: [{ status: "Flash Power", stacks: 1, target: "self" }],
    inflictBuffs:  [{ stat: "str", value: 0.25, target: "self" }],
    cooldown: 3,
  },

  "ion_bombard": {
    name: "Ion Bombard",
    hits: Array.from({ length: 8 }, () => ({
      baseDmg: 10, atkStat: "str", defStat: "res",
      types: ["Electric"], tags: ["Ranged", "Above"],
      inflicts: [{ status: "Shocked", stacks: 1, chance: 30 }],
    })),
    cooldown: 3,
  },

  "ionocannon": {
    name: "Ionocannon",
    // Massive Electric beam — simplified: immediate 5-hit + self gets Tired+Stun
    hits: Array.from({ length: 5 }, () => ({
      baseDmg: 90, atkStat: "str", defStat: "res",
      types: ["Electric"], tags: ["Ranged", "Front"],
    })),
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
    baseDmg: 50, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Melee", "Grounded", "Front"],
    inflicts: [{ status: "Exposed", stacks: 1 }],
  },

  "armor_split": {
    name: "Armor Split",
    baseDmg: 70, atkStat: "str", defStat: "con",
    types: ["Normal"], tags: ["Sharp", "Heavy", "Grounded", "Melee"],
    inflicts: [{ status: "Exposed", stacks: 3 }],
    inflictDebuffs: [{ stat: "con", value: -0.2 }],
    cooldown: 3,
  },

  "thousand_slices": {
    name: "Thousand Slices",
    hits: Array.from({ length: 10 }, () => ({
      baseDmg: 10, atkStat: "str", defStat: "con",
      types: ["Normal"], tags: ["Sharp", "Melee", "Grounded", "Fast"],
    })),
    cooldown: 3,
  },

  "iaido": {
    name: "Iaido",
    baseDmg: 60, atkStat: "str+spd", defStat: "con+spd",
    types: ["Normal"], tags: ["Fast", "Melee", "Sharp"],
    targeting: { scope: "single", pool: "back" },
    inflicts: [{ status: "Exposed", stacks: 2 }],
    cooldown: 3,
  },

  "bladework_onslaught": {
    name: "Bladework Onslaught",
    hits: Array.from({ length: 15 }, () => ({
      baseDmg: 15, atkStat: "str", defStat: "con",
      types: ["Normal"], tags: ["Sharp", "Melee"],
    })),
    inflicts: [{ status: "Exposed", stacks: 4 }],
    cooldown: 8,
  },

  // ==============================================================
  // CYBORG
  // ==============================================================

  "cybernetic_punch": {
    name: "Cybernetic Punch",
    baseDmg: 40, atkStat: "str", defStat: "con",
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
    healAllies:   { formula: (a) => Math.floor(a.maxHp * 0.15), target: "random"},
    inflictBuffs:  [{ stat: "con", value: 0.20, target: "random" }],
    inflictAllies: [{ status: "Barrier", stacks: 2, target: "random" }],
    cooldown: 3,
  },

  "cyberimpact": {
    name: "Cyberimpact",
    baseDmg: 80, atkStat: "str", defStat: "con",
    types: ["Electric"], tags: ["Blunt", "Heavy", "Melee", "Contact"],
    inflicts: [{ status: "Shocked", stacks: 2 }],
    cooldown: 2,
  },

  "auto_defense_matrix": {
    name: "Auto Defense Matrix",
    inflictAllies: [{ status: "Barrier", stacks: 2, target: "all" }],
    inflictBuffs:  [{ stat: "con", value: 0.50, target: "all" }],
    cooldown: 8,
  },

  // ==============================================================
  // ARSONIST (incomplete — missing 3rd skill and special)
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

  // ====================================================
  // Harbinger
  // ====================================================


  "chaotic_deck": {
    name: "Chaotic Deck",
    getHits: (attacker, target) => {
      const bonus    = attacker._baseDmgBonus ?? 0;
      const hitCount = Math.min(5, 1 + Math.floor(bonus / 10));
      return Array.from({ length: hitCount }, () => ({
        baseDmg: 10 + bonus, atkStat: "int", defStat: "con",
        types: ["Chaotic"], tags: ["Ranged", "Front"],
      }));
    },
    onHit: (attacker, primary, gameState, totalDamage) => {
      if (!primary) return;
      const bonus    = attacker._baseDmgBonus ?? 0;
      const hitCount = Math.min(5, 1 + Math.floor(bonus / 10));
      for (let i = 0; i < hitCount; i++) {
        if (gameState.rollChance?.(attacker, 75)) {
          primary.addBuff("str", -0.1, "Chaotic Deck", gameState);
        }
        if (gameState.rollChance?.(attacker, 75)) {
          primary.addBuff("int", -0.1, "Chaotic Deck", gameState);
        }
      }
    },
  },

  "lucky_streak": {
    name: "Lucky Streak",
    // Lucky(1) to all allies + 1 extra stack per 15 bonus DMG
    inflictAllies: [{ status: "Lucky", stacks: 1, target: "all" }],
    onHit: (attacker, primary, gameState) => {
      gameState.eventBus?.emit("on_chance_succeeded", { entity: attacker, chance: 100 });
      const bonus      = attacker._baseDmgBonus ?? 0;
      const extraStacks = Math.floor(bonus / 15);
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
    // Roll 1d6 — that many hits. Each non-1 result = % chance success
    getHits: (attacker, target, gameState) => {
      const roll = Math.ceil(Math.random() * 6);
      console.log(`  [Discordian Die] Rolled ${roll}!`);
      // Emit chance success for each non-1 result
      for (let i = 0; i < roll; i++) {
          gameState.eventBus?.emit("on_chance_succeeded", { entity: attacker, chance: 100 });
      }
      return Array.from({ length: roll }, () => ({
        baseDmg: 45, atkStat: "int", defStat: "res",
        types: ["Chaotic"], tags: ["Magic"],
      }));
    },
    cooldown: 3,
  },

  "luck_of_the_house": {
    name: "Luck of the House",
    // 55% double bonus, 45% halve bonus — both use rollChance so Lady Luck tracks it
    onHit: (attacker, primary, gameState) => {
      // Use rollChance via gameState so Lucky/Unlucky and on_chance events fire properly
      // We need access to TurnEngine.rollChance — store a reference on gameState
      const succeeded = gameState.rollChance?.(attacker, 55) ?? (Math.random() < 0.55);
      const bonus = attacker._baseDmgBonus ?? 0;
      if (succeeded) {
        attacker._baseDmgBonus = bonus * 2;
        console.log(`  [Luck of the House] Doubled bonus DMG! (${bonus} → ${attacker._baseDmgBonus})`);
      } else {
        attacker._baseDmgBonus = Math.floor(bonus / 2);
        console.log(`  [Luck of the House] Halved bonus DMG! (${bonus} → ${attacker._baseDmgBonus})`);
      }
    },
    cooldown: 3,
  },

  "make_it_rain": {
    name: "Make It Rain",
    // 1 + 1 per 10 bonus DMG hits, max 21
    getHits: (attacker, target) => {
      const bonus    = attacker._baseDmgBonus ?? 0;
      const hitCount = Math.min(21, 1 + Math.floor(bonus / 10));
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
    // 20% of primary damage as splash — overridden in onHit
    onHit: (attacker, primary, gameState, totalDamage) => {
      attacker.takeDamage(Math.floor(attacker.maxHp * 0.15), "status");
      gameState.eventBus?.emit("on_damage_taken", { target: attacker, damage: 0, source: "status" });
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
      gameState.eventBus?.emit("on_damage_taken", { target: attacker, damage: 0, source: "status" });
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
      const baseDmg   = belowHalf ? 550 : 100;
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


};