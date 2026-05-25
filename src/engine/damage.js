import { statusRegistry } from "./StatusSystem.js";

// Each "source" of multipliers is resolved independently:
// - Zero beats everything
// - Take highest positive (>1), lowest resistance (0 < x < 1), and any heal (<0)
// - All resolved sources are multiplied together at the end

function resolveSource(multipliers) {
  if (multipliers.length === 0) return 1;
  if (multipliers.some(m => m === 0)) return 0;

  let highestPositive = 1;
  let lowestResistance = 1;
  let lowestHeal = 1; // negative means heals

  for (const m of multipliers) {
    if (m > 1)      highestPositive  = Math.max(highestPositive, m);
    else if (m < 0) lowestHeal       = Math.min(lowestHeal, m);
    else if (m < 1) lowestResistance = Math.min(lowestResistance, m);
  }

  const healMult = lowestHeal < 0 ? lowestHeal : 1;
  return highestPositive * lowestResistance * healMult;
}

// Pull out only multipliers relevant to this attack's types and tags
function getRelevantMultipliers(typeMap = {}, tagMap = {}, attackTypes = [], attackTags = []) {
  const mults = [];

  for (const type of attackTypes) {
    if (typeMap[type] !== undefined) mults.push(typeMap[type]);
  }
  for (const tag of attackTags) {
    if (tagMap[tag] !== undefined) mults.push(tagMap[tag]);
  }

  return mults;
}

// Collect all multiplier sources for this attack instance.
// Each entry in the returned array is one independent source.
function collectSources(attack, attacker, defender, gameState) {
  const sources = [];
  const { types, tags } = attack;

  // --- DEFENDER SIDE ---

  // 1. Defender's inherent type/tag resistances
  sources.push(
    getRelevantMultipliers(defender.typeResists, defender.tagResists, types, tags)
  );

  // 2. Each status on the defender that modifies incoming damage
  for (const [statusName, statusData] of defender.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.damageModifiers) continue;

    const typeMods = def.damageModifiers.types ?? {};
    const tagMods  = def.damageModifiers.tags  ?? {};
    sources.push(getRelevantMultipliers(typeMods, tagMods, types, tags));
  }

  // 3. Defender's passive (if it modifies incoming damage)
  if (defender.passive?.incomingDamageModifiers) {
    const { types: t = {}, tags: g = {} } = defender.passive.incomingDamageModifiers;
    sources.push(getRelevantMultipliers(t, g, types, tags));
  }

  // --- ATTACKER SIDE ---

  // 4. Attacker's passive (if it modifies outgoing damage)
  if (attacker.passive?.outgoingDamageModifiers) {
    const { types: t = {}, tags: g = {} } = attacker.passive.outgoingDamageModifiers;
    sources.push(getRelevantMultipliers(t, g, types, tags));
  }

  // 5. Each status on the attacker that modifies outgoing damage
  for (const [statusName, statusData] of attacker.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.outgoingDamageModifiers) continue;

    const typeMods = def.outgoingDamageModifiers.types ?? {};
    const tagMods  = def.outgoingDamageModifiers.tags  ?? {};
    sources.push(getRelevantMultipliers(typeMods, tagMods, types, tags));
  }

  // --- FIELD EFFECTS ---

  // 6. Any active field effects that modify damage
  for (const effect of gameState.fieldEffects) {
    if (!effect.damageModifiers) continue;

    const typeMods = effect.damageModifiers.types ?? {};
    const tagMods  = effect.damageModifiers.tags  ?? {};
    sources.push(getRelevantMultipliers(typeMods, tagMods, types, tags));
  }

  return sources;
}

export function calculateDamage(attack, attacker, defender, gameState) {
  const level = attacker.level;
  const atkStat = attacker.getStat(attack.atkStat);
  const defStat = defender.getStat(attack.defStat);

  // Base formula
  const base = ((level - 1) / 10 + 1) * attack.baseDmg * (atkStat / defStat);

  // Resolve each source independently, multiply all together
  const sources = collectSources(attack, attacker, defender, gameState);
  const totalMultiplier = sources.reduce((acc, mults) => acc * resolveSource(mults), 1);

  let damage = base * totalMultiplier;

  // Crits (applied after multipliers, not part of the source system)
  if (attack.isCrit) {
    const critMult = 1 + (attacker.crit.damage / 100);
    damage *= critMult;
  }

  return damage;
}