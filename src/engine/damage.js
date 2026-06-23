// src/engine/damage.js

import { statusRegistry } from "./StatusSystem.js";
import { passiveRegistry } from "./PassiveRegistry.js";

// ---------------------------------------------------------------
// resolveSource -- apply pos/neg/zero rule to one source's multipliers
// Rules (per source):
//   - Zero beats everything -> return 0
//   - Take highest positive (>1) and lowest resistance (0 < x < 1) separately
//   - take lowest (most healing)
//   - All three are multiplied together
// ---------------------------------------------------------------
export function resolveSource(multipliers) {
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

  // DEFENDER SIDE 

  sources.push(
    getRelevantMultipliers(defender.typeResists, defender.tagResists, types, tags)
  );

  for (const [statusName] of defender.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.damageModifiers) continue;
    sources.push(
      getRelevantMultipliers(def.damageModifiers.types ?? {}, def.damageModifiers.tags ?? {}, types, tags)
    );
  }

  for (const [statusName] of defender.statuses) {
    const def = statusRegistry[statusName];
    if (def?.flatDamageMultiplier !== undefined) {
      sources.push([def.flatDamageMultiplier]);
    }
  }

  // for glim and shim
  for (const [statusName] of defender.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.statSourceModifiers) continue;
    const components = String(attack.atkStat ?? "").split("+").map(s => s.trim());
    const mults = components
      .map(s => def.statSourceModifiers[s])
      .filter(v => v !== undefined);
    if (mults.length > 0) sources.push(mults);
  }

  // curse+unluck
  if (defender.hasStatus("Cursed") && defender.hasStatus("Unlucky")) {
    sources.push([1.75]);
  }

  const defPassiveName = defender.passive?.name ?? defender.passive;
  if (defPassiveName) {
    const defPassive = passiveRegistry[defPassiveName];
    if (defPassive?.incomingDamageModifiers) {
      const { types: t = {}, tags: g = {} } = defPassive.incomingDamageModifiers;
      sources.push(getRelevantMultipliers(t, g, types, tags));
    }
  }

//attackers
  const atkPassiveName = attacker.passive?.name ?? attacker.passive;
  if (atkPassiveName) {
    const atkPassive = passiveRegistry[atkPassiveName];
    if (atkPassive?.outgoingDamageModifiers) {
      const { types: t = {}, tags: g = {} } = atkPassive.outgoingDamageModifiers;
      sources.push(getRelevantMultipliers(t, g, types, tags));
    }
  }


  for (const [statusName] of attacker.statuses) {
    const def = statusRegistry[statusName];
    if (!def?.outgoingDamageModifiers) continue;
    sources.push(
      getRelevantMultipliers(def.outgoingDamageModifiers.types ?? {}, def.outgoingDamageModifiers.tags ?? {}, types, tags)
    );
  }

  for (const mod of attacker.tempModifiers) {
    if (mod.types || mod.tags) {
      sources.push(getRelevantMultipliers(mod.types ?? {}, mod.tags ?? {}, types, tags));
    }
  }



  for (const effect of gameState.fieldEffects ?? []) {
    if (!effect.damageModifiers) continue;
    sources.push(
      getRelevantMultipliers(effect.damageModifiers.types ?? {}, effect.damageModifiers.tags ?? {}, types, tags)
    );
  }

  return sources;
}

// for elasticity, voidpest
function applyElasticity(sources, attacker, defender) {
  const defPassive = defender.passive?.name ?? defender.passive;
  const atkPassive = attacker.passive?.name ?? attacker.passive;
  if (defPassive === "elasticity" || atkPassive === "elasticity") {
    console.log("elastic!");
    console.log([...sources, ...sources]);
    return [...sources, ...sources]; // every source counted twice
  }
  return sources;
}

export function calculateDamage(attack, attacker, defender, gameState) {
  const level   = attacker.level;
  const atkStat = resolveStatExpression(attacker, attack.atkStat) * (attack.atkStatMult ?? 1);
  const defStat = resolveStatExpression(defender,  attack.defStat) * (attack.defStatMult ?? 1);

  // some bypass
  const statRatio = attack.skipStatRatio ? 1 : (atkStat / defStat);
  let base = ((level - 1) / 10 + 1) * attack.baseDmg * statRatio;

  if (attack.preMult) base += attack.preMult;

  for (const mod of attacker.tempModifiers) {
    if (mod.baseDmgMultiplier) {
      base *= mod.baseDmgMultiplier;
      if (mod.consumeOnUse) {
        attacker.tempModifiers = attacker.tempModifiers.filter(m => m !== mod);
      }
    }
  }

  const rawSources = collectSources(attack, attacker, defender, gameState);
  const sources    = applyElasticity(rawSources, attacker, defender);
  let totalMultiplier = sources.reduce((acc, mults) => acc * resolveSource(mults), 1);

  let damage = base * totalMultiplier;

  const vulnStacks = defender.getStatus("Vulnerable")?.stacks ?? 0;
  const valStacks = attacker.getStatus("Valiant")?.stacks ?? 0;
  if (attack.isCrit) {
    const crd = attacker.crit.damage + (attack.critDamageBonus ?? 0) + (25 * vulnStacks) + (25 * valStacks);
    damage *= 1 + (crd / 100);
  }

  return Math.floor(damage);
}