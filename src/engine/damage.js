// src/engine/damage.js

import { statusRegistry } from "./StatusSystem.js";
import { passiveRegistry } from "./PassiveRegistry.js";

// ---------------------------------------------------------------
// resolveSource — apply the pos/neg/zero rule to one source's multipliers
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
  let lowestHeal       = 1;

  for (const m of multipliers) {
    if (m > 1)       highestPositive  = Math.max(highestPositive, m);
    else if (m < 0)  lowestHeal       = Math.min(lowestHeal, m);
    else if (m < 1)  lowestResistance = Math.min(lowestResistance, m);
  }

  return highestPositive * lowestResistance * (lowestHeal < 0 ? lowestHeal : 1);
}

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

// Resolves a stat expression like "str", "str+int", or "con+res+spd"
function resolveStatExpression(entity, expr) {
  return String(expr)
    .split("+")
    .map(s => entity.getStat(s.trim()))
    .reduce((a, b) => a + b, 0);
}

function collectSources(attack, attacker, defender, gameState) {
  const sources = [];
  const { types, tags } = attack;

  // --- DEFENDER SIDE ---

  // 1. Inherent type/tag resistances
  sources.push(
    getRelevantMultipliers(defender.typeResists, defender.tagResists, types, tags)
  );

  // 2. Status damage modifiers (type/tag based)
  for (const [statusName] of defender.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.damageModifiers) continue;
    sources.push(
      getRelevantMultipliers(def.damageModifiers.types ?? {}, def.damageModifiers.tags ?? {}, types, tags)
    );
  }

  // 3. Flat damage multipliers from statuses (apply to ALL damage regardless of type/tag)
  //    e.g. Leadskin 0.1x, Exposed 1.25x
  for (const [statusName] of defender.statuses) {
    const def = statusRegistry[statusName];
    if (def?.flatDamageMultiplier !== undefined) {
      sources.push([def.flatDamageMultiplier]);
    }
  }

  // 4. Stat source modifiers — based on the attack's atkStat (Glimmer, Shimmer)
  //    e.g. Glimmer: { str: 2.0, int: 0.5 } — 100% more from STR, 50% less from INT
  for (const [statusName] of defender.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.statSourceModifiers) continue;
    const components = String(attack.atkStat ?? "").split("+").map(s => s.trim());
    const mults = components
      .map(s => def.statSourceModifiers[s])
      .filter(v => v !== undefined);
    if (mults.length > 0) sources.push(mults);
  }

  // 5. Cursed + Unlucky: additional 70% more damage from all sources
  if (defender.hasStatus("Cursed") && defender.hasStatus("Unlucky")) {
    sources.push([1.7]);
  }

  // 6. Defender's passive incoming damage modifiers
  const defPassiveName = defender.passive?.name ?? defender.passive;
  if (defPassiveName) {
    const defPassive = passiveRegistry[defPassiveName];
    if (defPassive?.incomingDamageModifiers) {
      const { types: t = {}, tags: g = {} } = defPassive.incomingDamageModifiers;
      sources.push(getRelevantMultipliers(t, g, types, tags));
    }
  }

  // --- ATTACKER SIDE ---

  // 7. Attacker's passive outgoing damage modifiers
  const atkPassiveName = attacker.passive?.name ?? attacker.passive;
  if (atkPassiveName) {
    const atkPassive = passiveRegistry[atkPassiveName];
    if (atkPassive?.outgoingDamageModifiers) {
      const { types: t = {}, tags: g = {} } = atkPassive.outgoingDamageModifiers;
      sources.push(getRelevantMultipliers(t, g, types, tags));
    }
  }

  // 8. Attacker status outgoing modifiers
  for (const [statusName] of attacker.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.outgoingDamageModifiers) continue;
    sources.push(
      getRelevantMultipliers(def.outgoingDamageModifiers.types ?? {}, def.outgoingDamageModifiers.tags ?? {}, types, tags)
    );
  }

  // 9. Attacker temp modifiers (Tranquility bonus etc.)
  for (const mod of attacker.tempModifiers) {
    if (mod.types || mod.tags) {
      sources.push(getRelevantMultipliers(mod.types ?? {}, mod.tags ?? {}, types, tags));
    }
  }

  // --- FIELD EFFECTS ---

  // 10. Active field effects
  for (const effect of gameState.fieldEffects ?? []) {
    if (!effect.damageModifiers) continue;
    sources.push(
      getRelevantMultipliers(effect.damageModifiers.types ?? {}, effect.damageModifiers.tags ?? {}, types, tags)
    );
  }

  return sources;
}

// Elasticity (Voidpest passive) — all multiplier sources apply twice
function applyElasticity(sources, attacker, defender) {
  const defPassive = defender.passive?.name ?? defender.passive;
  const atkPassive = attacker.passive?.name ?? attacker.passive;
  if (defPassive === "elasticity" || atkPassive === "elasticity") {
    return [...sources, ...sources]; // every source counted twice
  }
  return sources;
}

export function calculateDamage(attack, attacker, defender, gameState) {
  const level   = attacker.level;
  const atkStat = resolveStatExpression(attacker, attack.atkStat) * (attack.atkStatMult ?? 1);
  const defStat = resolveStatExpression(defender,  attack.defStat) * (attack.defStatMult ?? 1);

  // Base formula — skipStatRatio sets ratio to 1 (for flat damage like Nullish Gaze)
  const statRatio = attack.skipStatRatio ? 1 : (atkStat / defStat);
  let base = ((level - 1) / 10 + 1) * attack.baseDmg * statRatio;

  // Pre-multiplier base damage additions
  if (attack.preMult) base += attack.preMult;

  // Tranquility baseDmgMultiplier
  for (const mod of attacker.tempModifiers) {
    if (mod.baseDmgMultiplier) {
      base *= mod.baseDmgMultiplier;
      if (mod.consumeOnUse) {
        attacker.tempModifiers = attacker.tempModifiers.filter(m => m !== mod);
      }
    }
  }

  // Resolve all multiplier sources (Elasticity doubles them all)
  const rawSources = collectSources(attack, attacker, defender, gameState);
  const sources    = applyElasticity(rawSources, attacker, defender);
  let totalMultiplier = sources.reduce((acc, mults) => acc * resolveSource(mults), 1);

  // Karma Sense (Monk passive) — 1.5x damage to any enemy who attacked you this turn
  const passiveName = attacker.passive?.name ?? attacker.passive;
  if (passiveName === "karma_sense" && defender._attackedMeThisTurn?.has(attacker.name)) {
    totalMultiplier *= 1.5;
  }

  // Burning Frenzy (Arsonist passive) — 25% more Fire damage to Burning targets
  const defPassiveName2 = attacker.passive?.name ?? attacker.passive;
  if (defPassiveName2 === "burning_frenzy" && defender.hasStatus("Burning") && attack.types?.includes("Fire")) {
    totalMultiplier *= 1.25;
  }

  let damage = base * totalMultiplier;

  // Crits last — base CRD + per-attack bonus
  if (attack.isCrit) {
    const crd = attacker.crit.damage + (attack.critDamageBonus ?? 0);
    damage *= 1 + (crd / 100);
  }

  return damage;
}