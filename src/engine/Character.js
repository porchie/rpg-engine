// src/engine/Character.js

export class Character {
  constructor(data) {
    this.name  = data.name;
    this.level = data.level ?? 1;
    this.totalDamageDealt = 0;


    this._uid = Math.random().toString(36).slice(2, 8);
    this.baseStats = { ...data.stats };

    // buffs: stat -> [{ value, original, source, decayBonus }]
    // positive = buff, negative = debuff, each decays at 5% of original per turn
    this.buffs = new Map();

    this.maxHp     = data.stats.hp;
    this.currentHp = data.stats.hp;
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

  // Always use this — respects buffs, debuffs, and status-based stat modifiers
  getStat(name) {
    const base = this.baseStats[name] ?? 0;
    const mods = this.buffs.get(name) ?? [];
    let totalMod = mods.reduce((sum, mod) => sum + mod.value, 0);
    for (const [, statusData] of this.statuses) {
      if (statusData.statModifiers?.[name] !== undefined) {
        totalMod += statusData.statModifiers[name] * statusData.stacks;
      }
    }

    const result = Math.max(1, base * (1 + totalMod));

    // Ruin Engine — +10% of missing HP to STR and INT
    const passiveName = this.passive?.name ?? this.passive;
    if (passiveName === "ruin_engine" && (name === "str" || name === "int")) {
      const missingHp = Math.max(0, this.maxHp - this.currentHp);
      return Math.floor(result + missingHp * 0.1);
    }

    return result;
  }

  // Add a buff or debuff. Positive = buff, negative = debuff.
  // Wither prevents positive RES and CON buffs.
  addBuff(stat, value, source, gameState = null) {
    if (value > 0 && (stat === "res" || stat === "con") && this.hasStatus("Wither")) {
      return; // Wither prevents positive RES/CON buffs
    }
    if (!this.buffs.has(stat)) this.buffs.set(stat, []);
    this.buffs.get(stat).push({ value, original: value, source, decayBonus: 0 });
    // Magituned listens to this event to mirror RES→INT
    gameState?.eventBus?.emit("on_buff_added", { target: this, stat, value, source });
  }

  getStatus(name) { return this.statuses.get(name) ?? null; }
  hasStatus(name) { return this.statuses.has(name); }

  // source: "hit" | "status" | "field"
  // "status" bypasses shield (status damage always goes to HP directly)
  // "hit" bypasses shield when entity has Exposed
  takeDamage(amount, source = "hit", attackerName = null) {
    this._tookDamageThisTurn = true;

    // Karma Sense tracking — record who attacked this entity this turn
    if (attackerName && source === "hit") {
      if (!this._attackedMeThisTurn) this._attackedMeThisTurn = new Set();
      this._attackedMeThisTurn.add(attackerName);
    }

    // Grossed reduces heal effectiveness — handled in heal()
    // Impeccable Exterior: 50% less from status damage
    const passiveName = this.passive?.name ?? this.passive;
    if (source === "status" && passiveName === "impeccable_exterior") {
      amount = Math.floor(amount * 0.5);
    }

    // Shield bypass: status damage always bypasses, Exposed also bypasses
    const bypassesShield = source === "status" || this.hasStatus("Exposed");
    if (this.shield > 0 && !bypassesShield) {
      const absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed;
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
    if (this.currentHp === 0) this.alive = false;
    return amount;
  }

  // Heal — Grossed reduces effectiveness by 20% per stack
  // Blind loses all stacks when healed (gameState needed to unregister hooks)
  heal(amount, gameState = null) {
    const grossed = this.getStatus("Grossed");
    if (grossed) {
      amount = Math.floor(amount * Math.max(0, 1 - 0.2 * grossed.stacks));
    }
    this.currentHp = Math.min(this.maxHp, this.currentHp + amount);

    gameState?.eventBus?.emit("on_heal", { target: this, amount });

    // Blind loses all stacks on heal
    if (this.hasStatus("Blind")) {
      this.statuses.delete("Blind");
      gameState?.systems?.pipeline?.unregister(`Blind__${this.name}`);
      gameState?.systems?.eventBus?.off(`Blind__${this.name}`);
    }
  }

  addShield(amount, source = null, gameState = null) {
    this.shield += amount;
    gameState?.eventBus?.emit("on_shield_applied", { target: this, source, amount });
  }

  toString() {
    const shieldStr = this.shield > 0 ? ` Shield:${Math.round(this.shield)}` : "";
    return `${this.name} | HP:${this.currentHp}/${this.maxHp}${shieldStr}`;
  }
}