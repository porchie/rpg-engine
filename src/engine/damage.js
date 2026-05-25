// src/engine/damage.js

import { statusRegistry } from "./StatusSystem.js";
import { passiveRegistry } from "./PassiveRegistry.js";

// ---------------------------------------------------------------
// resolveSource — apply the pos/neg/zero rule to one source's multipliers
//
// Rules (per source):
//   - Zero beats everything → return 0
//   - Take highest positive (>1) and lowest resistance (0 < x < 1) separately
//   - Negative means heal — take lowest (most healing)
//   - All three are multiplied together
// ---------------------------------------------------------------
function resolveSource(multipliers) {
  if (multipliers.length === 0) return 1;
  if (multipliers.some(m => m === 0)) return 0;

  let highestPositive  = 1;
  let lowestResistance = 1;
  let lowestHeal       = 1; // negative = heals

  for (const m of multipliers) {
    if (m > 1)       highestPositive  = Math.max(highestPositive, m);
    else if (m < 0)  lowestHeal       = Math.min(lowestHeal, m);
    else if (m < 1)  lowestResistance = Math.min(lowestResistance, m);
  }

  return highestPositive * lowestResistance * (lowestHeal < 0 ? lowestHeal : 1);
}

// Pull out only the multipliers relevant to this attack's types and tags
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

// Collect all independent multiplier sources for this attack instance.
// Each source is resolved separately, then all are multiplied together.
function collectSources(attack, attacker, defender, gameState) {
  const sources = [];
  const { types, tags } = attack;

  // --- DEFENDER SIDE ---

  // 1. Defender's inherent type/tag resistances
  sources.push(
    getRelevantMultipliers(defender.typeResists, defender.tagResists, types, tags)
  );

  // 2. Each status on the defender that modifies incoming damage
  for (const [statusName] of defender.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.damageModifiers) continue;
    sources.push(
      getRelevantMultipliers(def.damageModifiers.types ?? {}, def.damageModifiers.tags ?? {}, types, tags)
    );
  }

  // 3. Defender's passive incoming damage modifiers
  const defPassiveName = defender.passive?.name ?? defender.passive;
  if (defPassiveName) {
    const defPassive = passiveRegistry[defPassiveName];
    if (defPassive?.incomingDamageModifiers) {
      const { types: t = {}, tags: g = {} } = defPassive.incomingDamageModifiers;
      sources.push(getRelevantMultipliers(t, g, types, tags));
    }
  }

  // --- ATTACKER SIDE ---

  // 4. Attacker's passive outgoing damage modifiers
  const atkPassiveName = attacker.passive?.name ?? attacker.passive;
  if (atkPassiveName) {
    const atkPassive = passiveRegistry[atkPassiveName];
    if (atkPassive?.outgoingDamageModifiers) {
      const { types: t = {}, tags: g = {} } = atkPassive.outgoingDamageModifiers;
      sources.push(getRelevantMultipliers(t, g, types, tags));
    }
  }

  // 5. Each status on the attacker that modifies outgoing damage
  for (const [statusName] of attacker.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.outgoingDamageModifiers) continue;
    sources.push(
      getRelevantMultipliers(def.outgoingDamageModifiers.types ?? {}, def.outgoingDamageModifiers.tags ?? {}, types, tags)
    );
  }

  // 6. Attacker's temp modifiers (Tranquility bonus, trinket effects, etc.)
  for (const mod of attacker.tempModifiers) {
    if (mod.types || mod.tags) {
      sources.push(getRelevantMultipliers(mod.types ?? {}, mod.tags ?? {}, types, tags));
    }
  }

  // --- FIELD EFFECTS ---

  // 7. Active field effects
  for (const effect of gameState.fieldEffects ?? []) {
    if (!effect.damageModifiers) continue;
    sources.push(
      getRelevantMultipliers(effect.damageModifiers.types ?? {}, effect.damageModifiers.tags ?? {}, types, tags)
    );
  }

  return sources;
}

// Resolves a stat expression like "str", "str+int", or "con+res+spd"
// Each part is looked up via getStat (so buffs/debuffs apply), then summed.
function resolveStatExpression(entity, expr) {
  return String(expr)
    .split("+")
    .map(s => entity.getStat(s.trim()))
    .reduce((a, b) => a + b, 0);
}

export function calculateDamage(attack, attacker, defender, gameState) {
  const level   = attacker.level;
  const atkStat = resolveStatExpression(attacker, attack.atkStat) * (attack.atkStatMult ?? 1);
  const defStat = resolveStatExpression(defender,  attack.defStat) * (attack.defStatMult ?? 1);

  // Base formula (level scaling + stat ratio)
  let base = ((level - 1) / 10 + 1) * attack.baseDmg * (atkStat / defStat);

  // Pre-multiplier additions (e.g. Symbiote's shield consumption)
  if (attack.preMult) base += attack.preMult;

  // baseDmgMultiplier on a tempModifier
  for (const mod of attacker.tempModifiers) {
    if (mod.baseDmgMultiplier) {
      base *= mod.baseDmgMultiplier;
      if (mod.consumeOnUse) {
        attacker.tempModifiers = attacker.tempModifiers.filter(m => m !== mod);
      }
    }
  }

  // Resolve all multiplier sources and combine
  const sources = collectSources(attack, attacker, defender, gameState);
  const totalMultiplier = sources.reduce((acc, mults) => acc * resolveSource(mults), 1);

  let damage = base * totalMultiplier;

  // Crits applied last, outside the source system
  if (attack.isCrit) {
    damage *= 1 + (attacker.crit.damage / 100);
  }

  return damage;
}