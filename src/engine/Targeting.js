// src/engine/Targeting.js
//
//   scope -- who gets hit
//     "single"  -- one target (default)
//     "all"     -- every enemy
//     "row"     -- entire row of the selected primary target
//     "splash"  -- primary target takes main hits, others take splashHits
//
//   pool -- enemy targeting rules (unchanged from before)
//     "front"   -- front row only, or back if front is empty (default)
//     "back"    -- can select back row even if front row exists
//     "anyone"  -- unrestricted (ignores row/Targeted/Unassuming)
//
//   canTargetAllies -- optional boolean
//     When true, ANY alive ally is also selectable as a target.
//     If the chosen target is an ally, attack.allyEffect fires instead.
//     Enemy targeting pool rules are unaffected.

function normalizeTargeting(targeting) {
  if (!targeting) return { scope: "single", pool: "front", canTargetAllies: false };
  if (typeof targeting === "string") {
    if (targeting === "anyone")  return { scope: "single", pool: "anyone", canTargetAllies: false };
    if (targeting === "all")     return { scope: "all",    pool: "front",  canTargetAllies: false };
    if (targeting === "row")     return { scope: "row",    pool: "front",  canTargetAllies: false };
    if (targeting === "backrow") return { scope: "single", pool: "back",   canTargetAllies: false };
    if (targeting === "splash")  return { scope: "splash", pool: "front",  canTargetAllies: false };
    return { scope: "single", pool: "front", canTargetAllies: false };
  }
  return {
    scope:            targeting.scope            ?? "single",
    pool:             targeting.pool             ?? "front",
    canTargetAllies:  targeting.canTargetAllies  ?? false,
  };
}

// ---------------------------------------------------------------
// canTargetAllies -- true if attack can also target allies
// ---------------------------------------------------------------
export function canTargetAllies(attack) {
  return normalizeTargeting(attack.targeting).canTargetAllies;
}

// ---------------------------------------------------------------
// getReachableTargets -- all targets this action can reach (for AI)
// ---------------------------------------------------------------
export function getReachableTargets(attacker, attack, enemies, allies = []) {
  if (enemies.length === 0 && allies.length === 0) return [];

  const { scope, pool, canTargetAllies: cta } = normalizeTargeting(attack.targeting);

  let enemyPool;
  if (scope === "all")    enemyPool = enemies;
  else if (pool === "anyone") enemyPool = enemies;
  else if (pool === "back")   enemyPool = applyPoolRestrictions(enemies, true);
  else                         enemyPool = applyPoolRestrictions(enemies, false);

  // Allies are always unrestricted when canTargetAllies is set
  return cta ? [...enemyPool, ...allies] : enemyPool;
}

function applyPoolRestrictions(enemies, ignoreRow) {
  let pool = enemies;
  if (!ignoreRow) {
    const frontRow = enemies.filter(e => e.row === "front");
    pool = frontRow.length > 0 ? frontRow : enemies;
  }
  const taunting = pool.find(e => e.hasStatus("Targeted"));
  if (taunting) return [taunting];
  const visible = pool.filter(e => !e.hasStatus("Unassuming"));
  return visible.length > 0 ? visible : pool;
}

// ---------------------------------------------------------------
// selectPrimaryTarget -- random pick from valid pool
// ---------------------------------------------------------------
export function selectPrimaryTarget(attacker, attack, enemies, allies = []) {
  if (enemies.length === 0 && allies.length === 0) return null;

  const { scope, pool, canTargetAllies: cta } = normalizeTargeting(attack.targeting);

  // Build enemy pool first
  let enemyPool;
  if (scope === "all")        enemyPool = enemies.length > 0 ? [enemies[0]] : [];
  else if (pool === "anyone") enemyPool = enemies;
  else if (pool === "back")   enemyPool = selectWithRestrictions(enemies, true) ? [selectWithRestrictions(enemies, true)] : enemies;
  else                         enemyPool = selectWithRestrictions(enemies, false) ? [selectWithRestrictions(enemies, false)] : enemies;

  // Combine with allies if canTargetAllies
  const fullPool = cta ? [...(enemies.length > 0 ? (scope === "all" ? enemies : applyPoolRestrictions(enemies, pool === "back")) : []), ...allies]
                       : applyPoolRestrictionsForSelect(enemies, pool, scope);

  return fullPool.length > 0 ? pickRandom(fullPool) : null;
}

function applyPoolRestrictionsForSelect(enemies, pool, scope) {
  if (enemies.length === 0) return [];
  if (scope === "all")    return enemies;
  if (pool === "anyone")  return enemies;
  if (pool === "back")    return applyPoolRestrictions(enemies, true);
  return applyPoolRestrictions(enemies, false);
}

function selectWithRestrictions(enemies, ignoreRow) {
  if (enemies.length === 0) return null;
  const pool = applyPoolRestrictions(enemies, ignoreRow);
  return pickRandom(pool);
}

function pickRandom(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

// ---------------------------------------------------------------
// resolveHitList -- expand primary into full target+hit list
// ---------------------------------------------------------------
export function resolveHitList(attacker, attack, primaryTarget, allEnemies, gameState) {
  const { scope } = normalizeTargeting(attack.targeting);

  const getHitsFor = (target) => {
    if (typeof attack.getHits === "function") {
      return attack.getHits(attacker, target, gameState);
    }
    return attack.hits ?? [attack];
  };

  const getSplashHitsFor = (target) => {
    if (typeof attack.getSplashHits === "function") {
      return attack.getSplashHits(attacker, target, gameState);
    }
    return attack.splashHits ?? attack.hits ?? [attack];
  };

  switch (scope) {
    case "single":
      return [{ target: primaryTarget, hits: getHitsFor(primaryTarget) }];

    case "all":
      return allEnemies
        .filter(e => !isInsecure(e) || e === primaryTarget)
        .map(e => ({ target: e, hits: getHitsFor(e) }));

    case "row": {
      const targetRow = primaryTarget.row;
      return allEnemies
        .filter(e => e.row === targetRow)
        .filter(e => !isInsecure(e) || e === primaryTarget)
        .map(e => ({ target: e, hits: getHitsFor(e) }));
    }

    case "splash": {
      const others = allEnemies.filter(e => e !== primaryTarget && !isInsecure(e));
      return [
        { target: primaryTarget, hits: getHitsFor(primaryTarget) },
        ...others.map(e => ({ target: e, hits: getSplashHitsFor(e) })),
      ];
    }

    default:
      console.warn(`[TARGETING] Unknown scope: "${scope}"`);
      return [{ target: primaryTarget, hits: getHitsFor(primaryTarget) }];
  }
}

function isInsecure(entity) {
  const name = entity.passive?.name ?? entity.passive;
  return name === "insecurity";
}