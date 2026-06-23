// src/engine/Character.js
import { passiveRegistry } from "./PassiveRegistry.js";

import { statusRegistry } from "./StatusSystem.js";

export class Character {
  constructor(data) {
    this.name  = data.name;
    this.level = data.level ?? 1;
    this.totalDamageDealt = 0;
    this.damageSourceModifiers = {}; // e.g. { status: 0, aoe: 0, field: 0 }


    this._uid = Math.random().toString(36).slice(2, 8);
    this.baseStats = { ...data.stats };
    this.leveledStats = {};
    for (const k in this.baseStats) {
      this.leveledStats[k] = Math.floor(this.baseStats[k] * (1+((this.level - 1) * 0.1)));
    } 

    // buffs: stat -> [{ value, original, source, decayBonus }]
    // positive = buff, negative = debuff, each decays at 5% of original per turn
    this.buffs = new Map();

    this.maxHp     = this.leveledStats["hp"];
    this.currentHp = this.maxHp;
    this.shield    = 0;

    this.crit = { rate: data.crit.rate, damage: data.crit.damage };

    this.typeResists = data.typeResists ?? {};
    this.tagResists  = data.tagResists  ?? {};

    this.passive = data.passive ?? null;

    this.statuses      = new Map(); // statusName -> { stacks, data: {}, statModifiers }
    this.tempModifiers = [];

    this.basicAttacks = data.basicAttacks ?? [];
    this.skills       = data.skills       ?? [];
    this.special      = data.special      ?? null;

    this.row   = data.row ?? "front";
    this.alive = true;

    this._tookDamageThisTurn = false;
    this._lastAttacker       = null; // tracked for Angered (reserved)
  }

  // Always use this -- respects buffs, debuffs, and status-based stat modifiers
  getStat(name) {
    const base      = this.leveledStats[name] ?? 0;
    const scaled    = base;

    const mods = this.buffs.get(name) ?? [];
    let totalMod = 1;
    for (const mod of mods){
      const val = 1 + mod.value;
      console.log(val);
      totalMod *= val;
    }

   // let totalMod = mods.reduce((sum, mod) => sum + mod.value, 0);
    for (const [, statusData] of this.statuses) {
      if (statusData.statModifiers?.[name] !== undefined) {
        totalMod *= 1 + (statusData.statModifiers[name] * statusData.stacks);
      //totalMod += statusData.statModifiers[name] * statusData.stacks;
      }
    }

    const result = Math.max(1, scaled * (totalMod));

    // Ruin Engine
    const passiveName = this.passive?.name ?? this.passive;
    if (passiveName === "ruin_engine" && (name === "str" || name === "int")) {
      const missingHp = Math.max(0, this.maxHp - this.currentHp);
      return Math.floor(result + missingHp * 0.1);
    }

    return name === "hp" ? Math.ceil(result) : Math.floor(result);
  }

  recomputeMaxHp() {
    const newMax = Math.floor(this.getStat("hp"));
    if (newMax < this.maxHp) {
      // HP pool shrunk — clamp currentHp
      this.currentHp = Math.min(this.currentHp, newMax);
    }
    this.maxHp = newMax;
  }

  // Add a buff or debuff. Positive = buff, negative = debuff.
  addBuff(stat, value, source, gameState = null) {
    if (value < 0) {
      const ownPassive = passiveRegistry[this.passive?.name ?? this.passive];
      if (ownPassive?.protectsStats?.includes(stat)) return;

      const allies = gameState?.getAllies?.(this) ?? [];
      for (const ally of allies) {
        const allyPassive = passiveRegistry[ally.passive?.name ?? ally.passive];
        if (allyPassive?.protectsAllies?.includes(stat)) return;
      }
    }

    if (value > 0) {
      for (const [statusName] of this.statuses) {
        const def = statusRegistry[statusName];
        if (def?.blocksPositiveBuffs?.includes(stat)) return;
      }
    }
    if (!this.buffs.has(stat)) this.buffs.set(stat, []);
    this.buffs.get(stat).push({ value, original: value, source, decayBonus: 0 });
    gameState?.eventBus?.emit("on_buff_added", { target: this, stat, value, source });
    if (stat === "hp") this.recomputeMaxHp();
  }

  getStatus(name) { return this.statuses.get(name) ?? null; }
  hasStatus(name) { return this.statuses.has(name); }

  // source: "hit" | "status" | "field" | "aoe"
  // "status" bypasses shield (status damage always goes to HP directly)
  // "hit" bypasses shield when entity has Exposed
  takeDamage(amount, source = "hit", attackerName = null) {
    const sourceMod = this.damageSourceModifiers?.[source] ?? 1;
    if (sourceMod === 0) return 0;
    amount = Math.floor(amount * sourceMod);
    if (amount <= 0) return 0;
    let dealtAmt = amount;
    this._tookDamageThisTurn = true;
    const curHp = this.currentHp;
    // Shield bypass: status damage always bypasses, Exposed also bypasses
    const bypassesShield = source === "status" || this.hasStatus("Exposed");
    let shieldTaken = 0;
    if (this.shield > 0 && !bypassesShield) {
      const absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed;
      shieldTaken += absorbed
      amount -= absorbed;
    }

    // Brave: cannot die in 1 hit from above 50% HP
    // Lethal damage from above 50% HP puts you at 1 HP instead
    if (
      amount >= this.currentHp &&
      this.hasStatus("Brave") &&
      this.currentHp > this.maxHp * 0.5
    ) {
      amount = this.currentHp - 1;
    }
    this.currentHp = Math.max(0, this.currentHp - amount);
    if (this.currentHp === 0) {
      this.alive = false;
      dealtAmt = curHp + shieldTaken;
    }
    return Math.max(1,Math.ceil(dealtAmt));
  }

  // Heal -- Grossed reduces effectiveness by 20% per stack
  // Blind loses all stacks when healed (gameState needed to unregister hooks)
  heal(amount, gameState = null) {
    const grossed = this.getStatus("Grossed");
    const poisoned = this.getStatus("Poisoned");
    amount = Math.floor(amount);
    if (grossed) {
      amount = Math.floor(amount * Math.max(0, 1 - 0.2 * grossed.stacks));
    }
    if (poisoned){
      amount = Math.floor(amount * 0.8);
    }
    this.currentHp = Math.floor(Math.min(this.maxHp, this.currentHp + amount));

    gameState?.eventBus?.emit("on_heal", { target: this, amount });

    // Blind loses all stacks on heal
    if (this.hasStatus("Blind")) {
      this.statuses.delete("Blind");
      gameState?.systems?.pipeline?.unregister(`Blind__${this.name}`);
      gameState?.systems?.eventBus?.off(`Blind__${this.name}`);
    }
  }

  addShield(amount, source = null, gameState = null) {
    this.shield += Math.floor(amount);
    gameState?.eventBus?.emit("on_shield_applied", { target: this, source, amount });
  }

  toString() {
    const shieldStr = this.shield > 0 ? ` Shield:${Math.round(this.shield)}` : "";
    return `${this.name} | HP:${this.currentHp}/${this.maxHp}${shieldStr}`;
  }
}