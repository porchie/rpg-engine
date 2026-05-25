// src/engine/Character.js

export class Character {
  constructor(data) {
    this.name  = data.name;
    this.level = data.level ?? 1;
    this.totalDamageDealt = 0;
    this.baseStats = { ...data.stats };

    // buffs: stat -> [{ value, original, source, decayBonus }]
    // positive value = buff, negative = debuff
    // each entry decays independently at 5% of original per turn
    this.buffs = new Map();

    this.maxHp     = data.stats.hp;
    this.currentHp = data.stats.hp;
    this.shield    = 0;   // flat shield value on top of HP

    this.crit = { rate: data.crit.rate, damage: data.crit.damage };

    // type and tag resistances — multipliers on incoming damage
    this.typeResists = data.typeResists ?? {};
    this.tagResists  = data.tagResists  ?? {};

    // passive is stored as a string key into passiveRegistry
    this.passive = data.passive ?? null;

    this.statuses      = new Map(); // statusName -> { stacks, data: {} }
    this.tempModifiers = [];        // transient mid-fight modifiers (Tranquility bonus etc.)

    this.basicAttacks = data.basicAttacks ?? [];
    this.skills       = data.skills       ?? [];
    this.special      = data.special      ?? [];

    this.row   = data.row ?? "front";
    this.alive = true;

    // tracking flags used by passives / status effects
    this._tookDamageThisTurn = false;
  }

  // Always use this — respects all active buffs and debuffs
  getStat(name) {
    const base = this.baseStats[name] ?? 0;
    const mods = this.buffs.get(name) ?? [];
    const totalMod = mods.reduce((sum, mod) => sum + mod.value, 0);
    return base * (1 + totalMod);
  }

  // Add a buff or debuff. Positive value = buff, negative = debuff.
  addBuff(stat, value, source) {
    if (!this.buffs.has(stat)) this.buffs.set(stat, []);
    this.buffs.get(stat).push({ value, original: value, source, decayBonus: 0 });
  }

  getStatus(name) { return this.statuses.get(name) ?? null; }
  hasStatus(name) { return this.statuses.has(name); }

  takeDamage(amount) {
    this._tookDamageThisTurn = true;

    // Damage hits shield first, overflow goes to HP
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed;
      amount -= absorbed;
    }

    this.currentHp = Math.max(0, this.currentHp - amount);
    if (this.currentHp === 0) this.alive = false;
    return amount;
  }

  heal(amount) {
    this.currentHp = Math.min(this.maxHp, this.currentHp + amount);
  }

  addShield(amount) {
    this.shield += amount;
  }

  toString() {
    const shieldStr = this.shield > 0 ? ` | Shield: ${this.shield}` : "";
    return `${this.name} | HP: ${this.currentHp}/${this.maxHp}${shieldStr} | Alive: ${this.alive}`;
  }
}