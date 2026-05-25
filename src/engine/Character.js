export class Character {
  constructor(data) {
    this.name = data.name;
    this.level = data.level ?? 1;

    this.baseStats = { ...data.stats };
    this.buffs = new Map();

    this.maxHp = data.stats.hp;
    this.currentHp = data.stats.hp;

    this.crit = { rate: data.crit.rate, damage: data.crit.damage };

    this.typeResists = data.typeResists ?? {};
    this.tagResists  = data.tagResists  ?? {};

    // passive declares modifiers like:
    // incomingDamageModifiers: { types: {}, tags: {} }
    // outgoingDamageModifiers: { types: {}, tags: {} }
    this.passive = data.passive ?? null;

    this.statuses  = new Map();
    this.cooldowns = new Map();
    this.tempModifiers = []; // mid-fight buffs from skills/trinkets etc.

    this.basicAttacks = data.basicAttacks ?? [];
    this.skills       = data.skills       ?? [];
    this.specials     = data.specials     ?? [];


    this.row   = "front";
    this.alive = true;
  }

  getStat(name) {
    const base = this.baseStats[name];
    const mods = this.buffs.get(name) ?? [];
    const totalMod = mods.reduce((sum, mod) => sum + mod.value, 0);
    return base * (1 + totalMod);
  }

  addBuff(stat, value, source) {
    if (!this.buffs.has(stat)) this.buffs.set(stat, []);
    this.buffs.get(stat).push({
        value,
        original: value, //idk we may not need this..
        source,
        decayBonus: 0, //nor this?
    });
  }

  getStatus(name)  { return this.statuses.get(name) ?? null; }
  hasStatus(name)  { return this.statuses.has(name); }

  takeDamage(amount) {
    this.currentHp = Math.max(0, this.currentHp - amount);
    if (this.currentHp === 0) this.alive = false;
    return amount;
  }

  heal(amount) {
    this.currentHp = Math.min(this.maxHp, this.currentHp + amount);
  }

  toString() {
    return `${this.name} | HP: ${this.currentHp}/${this.maxHp} | Alive: ${this.alive}`;
  }
}