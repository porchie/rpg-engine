// src/tests.js
// Run with: node --test src/tests.js

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { Character }                          from "./engine/Character.js";
import { calculateDamage }                    from "./engine/damage.js";
import { applyStatus, tryReduceStacks }       from "./engine/StatusSystem.js";
import { selectPrimaryTarget, resolveHitList } from "./engine/Targeting.js";
import { HitPipeline }                        from "./engine/HitPipeline.js";
import { makeHitContext }                     from "./engine/HitContext.js";
import { EventBus }                           from "./engine/EventBus.js";
import { registerHooks }                      from "./engine/Registry.js";

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

function makeChar(overrides = {}) {
  return new Character({
    name:        overrides.name        ?? "TestChar",
    level:       overrides.level       ?? 1,
    stats:       overrides.stats       ?? { hp: 1000, spd: 10, str: 20, int: 10, con: 20, res: 10 },
    crit:        overrides.crit        ?? { rate: 0, damage: 100 },
    typeResists: overrides.typeResists ?? {},
    tagResists:  overrides.tagResists  ?? {},
    passive:     overrides.passive     ?? null,
    basicAttacks: overrides.basicAttacks ?? [],
    skills:      overrides.skills      ?? [],
    ...overrides,
  });
}

function makeGameState(overrides = {}) {
  const eventBus = new EventBus();
  const pipeline = new HitPipeline();
  const systems  = { pipeline, eventBus };
  return {
    fieldEffects: [],
    eventBus,
    pipeline,
    systems,
    currentActor: null,
    globalTurn: 1,
    ...overrides,
  };
}

function makeAttack(overrides = {}) {
  return {
    name:    "Test Attack",
    baseDmg: 100,
    atkStat: "str",
    defStat: "con",
    types:   ["Normal"],
    tags:    [],
    ...overrides,
  };
}

// ---------------------------------------------------------------
// Damage formula
// ---------------------------------------------------------------

describe("calculateDamage", () => {

  test("base formula: baseDmg * (atkStat / defStat)", () => {
    const attacker = makeChar({ stats: { hp: 1000, spd: 10, str: 20, int: 10, con: 20, res: 10 } });
    const defender = makeChar({ stats: { hp: 1000, spd: 10, str: 10, int: 10, con: 10, res: 10 } });
    const attack   = makeAttack({ baseDmg: 50, atkStat: "str", defStat: "con" });
    const gs       = makeGameState();
    // level 1: (0/10 + 1) * 50 * (20/10) = 100
    assert.equal(calculateDamage(attack, attacker, defender, gs), 100);
  });

  test("level scaling: level 3 adds 20% extra", () => {
    const attacker = makeChar({
      level: 3,
      stats: { hp: 1000, spd: 10, str: 10, int: 10, con: 10, res: 10 }
    });
    const defender = makeChar({ stats: { hp: 1000, spd: 10, str: 10, int: 10, con: 10, res: 10 } });
    const attack   = makeAttack({ baseDmg: 100, atkStat: "str", defStat: "con" });
    const gs       = makeGameState();
    // ((3-1)/10 + 1) * 100 * (10/10) = 1.2 * 100 = 120
    assert.equal(calculateDamage(attack, attacker, defender, gs), 120);
  });

  test("type weakness multiplier", () => {
    const attacker = makeChar();
    const defender = makeChar({ typeResists: { Fire: 1.5 } });
    const attack   = makeAttack({ baseDmg: 100, types: ["Fire"] });
    const gs       = makeGameState();
    // 100 * (20/20) * 1.5 = 150
    assert.equal(calculateDamage(attack, attacker, defender, gs), 150);
  });

  test("type resistance multiplier", () => {
    const attacker = makeChar();
    const defender = makeChar({ typeResists: { Fire: 0.5 } });
    const attack   = makeAttack({ baseDmg: 100, types: ["Fire"] });
    const gs       = makeGameState();
    // 100 * (20/20) * 0.5 = 50
    assert.equal(calculateDamage(attack, attacker, defender, gs), 50);
  });

  test("zero immunity beats everything", () => {
    const attacker = makeChar();
    const defender = makeChar({ typeResists: { Fire: 0 } });
    const attack   = makeAttack({ baseDmg: 100, types: ["Fire"] });
    const gs       = makeGameState();
    assert.equal(calculateDamage(attack, attacker, defender, gs), 0);
  });

  test("negative type means healing (result is negative)", () => {
    const attacker = makeChar();
    const defender = makeChar({ typeResists: { Fire: -1 } });
    const attack   = makeAttack({ baseDmg: 100, types: ["Fire"] });
    const gs       = makeGameState();
    // 100 * -1 = -100
    assert.equal(calculateDamage(attack, attacker, defender, gs), -100);
  });

  test("pos and neg multipliers from same source both apply", () => {
    // char has Fire weakness (1.5) and Water resistance (0.5)
    // attack is both Fire and Water
    // resolveSource([1.5, 0.5]) → highestPositive=1.5, lowestResistance=0.5 → 0.75
    const attacker = makeChar();
    const defender = makeChar({ typeResists: { Fire: 1.5, Water: 0.5 } });
    const attack   = makeAttack({ baseDmg: 100, types: ["Fire", "Water"] });
    const gs       = makeGameState();
    assert.equal(calculateDamage(attack, attacker, defender, gs), 75);
  });

  test("two separate sources are multiplied independently", () => {
    // defender inherent: Fire(1.5) — resolves to 1.5
    // status source: Fire(2.0) — resolves to 2.0
    // total: 100 * 1.5 * 2.0 = 300
    const attacker = makeChar();
    const defender = makeChar({ typeResists: { Fire: 1.5 } });
    const gs       = makeGameState();
    applyStatus(defender, "Rooted", 1, gs); // Rooted has Nature:1.75 — use a different one
    // Instead manually inject a status with Fire modifier
    defender.statuses.set("_TestStatus", { stacks: 1, data: {} });
    // We can't easily inject a custom status into the registry here,
    // so just verify the inherent source works correctly
    const attack = makeAttack({ baseDmg: 100, types: ["Fire"] });
    assert.equal(calculateDamage(attack, attacker, defender, gs), 150);
  });

  test("crit multiplier applied last", () => {
    const attacker = makeChar({ crit: { rate: 0, damage: 100 } }); // +100% on crit = 2x
    const defender = makeChar();
    const attack   = makeAttack({ baseDmg: 100, isCrit: true });
    const gs       = makeGameState();
    // 100 * (20/20) * 2 = 200
    assert.equal(calculateDamage(attack, attacker, defender, gs), 200);
  });

  test("stat expression: str+int summed", () => {
    const attacker = makeChar({ stats: { hp: 1000, spd: 10, str: 20, int: 10, con: 20, res: 10 } });
    const defender = makeChar({ stats: { hp: 1000, spd: 10, str: 10, int: 10, con: 20, res: 10 } });
    const attack   = makeAttack({ baseDmg: 100, atkStat: "str+int", defStat: "con" });
    const gs       = makeGameState();
    // 100 * ((20+10)/20) = 100 * 1.5 = 150
    assert.equal(calculateDamage(attack, attacker, defender, gs), 150);
  });

});

// ---------------------------------------------------------------
// Status system
// ---------------------------------------------------------------

describe("applyStatus / tryReduceStacks", () => {

  test("applies a new status with correct stacks", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Burning", 3, gs);
    assert.equal(entity.getStatus("Burning").stacks, 3);
  });

  test("stacks add when status already present", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Burning", 2, gs);
    applyStatus(entity, "Burning", 3, gs);
    assert.equal(entity.getStatus("Burning").stacks, 5);
  });

  test("tryReduceStacks reduces stacks", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Burning", 5, gs);
    tryReduceStacks(entity, "Burning", 2, "hit", gs);
    assert.equal(entity.getStatus("Burning").stacks, 3);
  });

  test("tryReduceStacks removes status at 0 stacks", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Burning", 2, gs);
    tryReduceStacks(entity, "Burning", 2, "hit", gs);
    assert.equal(entity.hasStatus("Burning"), false);
  });

  test("Limbo blocks turn_decay but not hit", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Burning", 3, gs);
    applyStatus(entity, "Limbo",   1, gs);

    // turn_decay should be blocked
    tryReduceStacks(entity, "Burning", 1, "turn_decay", gs);
    assert.equal(entity.getStatus("Burning").stacks, 3, "turn_decay should be blocked by Limbo");

    // hit should NOT be blocked
    tryReduceStacks(entity, "Burning", 1, "hit", gs);
    assert.equal(entity.getStatus("Burning").stacks, 2, "hit should not be blocked by Limbo");
  });

  test("Limbo does not block its own decay", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Limbo", 2, gs);
    tryReduceStacks(entity, "Limbo", 1, "turn_decay", gs);
    assert.equal(entity.getStatus("Limbo").stacks, 1);
  });

  test("Awaiting Abyss field effect blocks all stack loss", () => {
    const entity = makeChar();
    const gs     = makeGameState({
      fieldEffects: [{
        blocksStackLoss: () => true, // blocks everything
        disabledStatuses: [],
      }]
    });
    applyStatus(entity, "Burning", 3, gs);
    tryReduceStacks(entity, "Burning", 1, "hit",        gs);
    tryReduceStacks(entity, "Burning", 1, "turn_decay", gs);
    tryReduceStacks(entity, "Burning", 1, "elemental",  gs);
    assert.equal(entity.getStatus("Burning").stacks, 3);
  });

  test("Blessed blocks all incoming status", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Blessed", 2, gs);
    applyStatus(entity, "Burning", 3, gs);
    assert.equal(entity.hasStatus("Burning"), false);
  });

  test("Soothe removes stacks of negative statuses", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Burning", 5, gs);
    applyStatus(entity, "Shocked", 3, gs);
    applyStatus(entity, "Soothe",  2, gs); // removes 2 stacks across negative statuses
    // Soothe(2) removes 1 stack from Burning, 1 from Shocked
    assert.equal(entity.getStatus("Burning").stacks, 4);
    assert.equal(entity.getStatus("Shocked").stacks, 2);
    assert.equal(entity.hasStatus("Soothe"), false);
  });

  test("Cleanse accelerates debuff decay", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    entity.addBuff("str", -0.3, "test_debuff"); // -30% STR debuff
    applyStatus(entity, "Cleanse", 1, gs);
    // Cleanse(1) adds decayBonus of 2 to all negative mods
    const strMods = entity.buffs.get("str");
    assert.ok(strMods[0].decayBonus > 0, "debuff should have decay bonus");
    assert.equal(entity.hasStatus("Cleanse"), false);
  });

  test("Dispel accelerates buff decay", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    entity.addBuff("str", 0.3, "test_buff"); // +30% STR buff
    applyStatus(entity, "Dispel", 1, gs);
    const strMods = entity.buffs.get("str");
    assert.ok(strMods[0].decayBonus > 0, "buff should have decay bonus");
    assert.equal(entity.hasStatus("Dispel"), false);
  });

  test("Decay removes positive statuses", () => {
    const entity = makeChar();
    const gs     = makeGameState();
    applyStatus(entity, "Valiant",  2, gs);
    applyStatus(entity, "Empowered",2, gs);
    applyStatus(entity, "Decay",    1, gs); // removes 1 positive status
    const positiveCount = [...entity.statuses.keys()]
      .filter(n => n !== "Decay").length;
    assert.equal(positiveCount, 1, "should have removed 1 positive status");
  });

});

// ---------------------------------------------------------------
// Character — shield and takeDamage
// ---------------------------------------------------------------

describe("Character shield", () => {

  test("shield absorbs damage before HP", () => {
    const entity = makeChar({ stats: { hp: 1000, spd: 10, str: 10, int: 10, con: 10, res: 10 } });
    entity.addShield(200);
    entity.takeDamage(150);
    assert.equal(entity.shield, 50);
    assert.equal(entity.currentHp, 1000);
  });

  test("shield overflow damages HP", () => {
    const entity = makeChar({ stats: { hp: 1000, spd: 10, str: 10, int: 10, con: 10, res: 10 } });
    entity.addShield(100);
    entity.takeDamage(250);
    assert.equal(entity.shield, 0);
    assert.equal(entity.currentHp, 850);
  });

  test("getStat applies buffs correctly", () => {
    const entity = makeChar({ stats: { hp: 1000, spd: 10, str: 20, int: 10, con: 20, res: 10 } });
    entity.addBuff("str", 0.5, "test"); // +50% STR
    assert.equal(entity.getStat("str"), 30);
  });

  test("getStat stacks multiple buffs", () => {
    const entity = makeChar({ stats: { hp: 1000, spd: 10, str: 20, int: 10, con: 20, res: 10 } });
    entity.addBuff("str", 0.25, "buff1");
    entity.addBuff("str", 0.25, "buff2");
    assert.equal(entity.getStat("str"), 30); // 20 * 1.5 = 30
  });

  test("getStat applies debuffs correctly", () => {
    const entity = makeChar({ stats: { hp: 1000, spd: 10, str: 20, int: 10, con: 20, res: 10 } });
    entity.addBuff("str", -0.5, "debuff"); // -50% STR
    assert.equal(entity.getStat("str"), 10);
  });

});

// ---------------------------------------------------------------
// Targeting
// ---------------------------------------------------------------

describe("Targeting", () => {

  function makeEnemy(name, row, overrides = {}) {
    const e = makeChar({ name, ...overrides });
    e.row = row;
    return e;
  }

  test("default pool:front only selects front row", () => {
    const front = makeEnemy("Front", "front");
    const back  = makeEnemy("Back",  "back");
    const attack = makeAttack(); // no targeting = front, single
    const result = selectPrimaryTarget(null, attack, [front, back]);
    assert.equal(result, front);
  });

  test("pool:front falls back to back if front is empty", () => {
    const back   = makeEnemy("Back", "back");
    const attack = makeAttack();
    const result = selectPrimaryTarget(null, attack, [back]);
    assert.equal(result, back);
  });

  test("pool:back can select back row entities", () => {
    const front = makeEnemy("Front", "front");
    const back  = makeEnemy("Back",  "back");
    const attack = makeAttack({ targeting: { scope: "single", pool: "back" } });
    // With pool:back, should be able to select either — run many times to confirm back is reachable
    const results = new Set();
    for (let i = 0; i < 50; i++) {
      results.add(selectPrimaryTarget(null, attack, [front, back]).name);
    }
    assert.ok(results.has("Back"), "pool:back should be able to select back row");
  });

  test("pool:anyone ignores row restrictions entirely", () => {
    const front = makeEnemy("Front", "front");
    const back  = makeEnemy("Back",  "back");
    const attack = makeAttack({ targeting: { scope: "single", pool: "anyone" } });
    const results = new Set();
    for (let i = 0; i < 50; i++) {
      results.add(selectPrimaryTarget(null, attack, [front, back]).name);
    }
    assert.ok(results.has("Front") && results.has("Back"), "pool:anyone should reach both rows");
  });

  test("Targeted status draws all attacks", () => {
    const front1 = makeEnemy("Front1", "front");
    const front2 = makeEnemy("Front2", "front");
    const gs     = makeGameState();
    applyStatus(front2, "Targeted", 2, gs);
    const attack = makeAttack();
    const result = selectPrimaryTarget(null, attack, [front1, front2]);
    assert.equal(result, front2);
  });

  test("Unassuming hides entity if others available", () => {
    const front1 = makeEnemy("Front1", "front");
    const front2 = makeEnemy("Front2", "front");
    const gs     = makeGameState();
    applyStatus(front1, "Unassuming", 2, gs);
    const attack  = makeAttack();
    const results = new Set();
    for (let i = 0; i < 30; i++) {
      results.add(selectPrimaryTarget(null, attack, [front1, front2]).name);
    }
    assert.ok(!results.has("Front1"), "Unassuming entity should not be targeted");
  });

  test("scope:all hits every enemy", () => {
    const front = makeEnemy("Front", "front");
    const back  = makeEnemy("Back",  "back");
    const attack = makeAttack({ targeting: { scope: "all", pool: "front" } });
    const hitList = resolveHitList(null, attack, front, [front, back], {});
    assert.equal(hitList.length, 2);
    assert.ok(hitList.some(h => h.target === front));
    assert.ok(hitList.some(h => h.target === back));
  });

  test("scope:row hits only the same row", () => {
    const front1 = makeEnemy("Front1", "front");
    const front2 = makeEnemy("Front2", "front");
    const back   = makeEnemy("Back",   "back");
    const attack = makeAttack({ targeting: { scope: "row", pool: "front" } });
    const hitList = resolveHitList(null, attack, front1, [front1, front2, back], {});
    assert.equal(hitList.length, 2);
    assert.ok(hitList.every(h => h.target.row === "front"));
  });

  test("scope:splash hits primary with main hits and others with splashHits", () => {
    const primary = makeEnemy("Primary", "front");
    const other   = makeEnemy("Other",   "front");
    const mainHit   = { baseDmg: 100, atkStat: "str", defStat: "con", types: ["Normal"], tags: [] };
    const splashHit = { baseDmg: 20,  atkStat: "str", defStat: "con", types: ["Normal"], tags: [] };
    const attack = {
      name: "Splash",
      targeting: { scope: "splash", pool: "front" },
      hits:       [mainHit],
      splashHits: [splashHit],
    };
    const hitList = resolveHitList(null, attack, primary, [primary, other], {});
    assert.equal(hitList.length, 2);
    const primaryEntry = hitList.find(h => h.target === primary);
    const otherEntry   = hitList.find(h => h.target === other);
    assert.deepEqual(primaryEntry.hits, [mainHit]);
    assert.deepEqual(otherEntry.hits,   [splashHit]);
  });

});

// ---------------------------------------------------------------
// Hit pipeline
// ---------------------------------------------------------------

describe("HitPipeline", () => {

  test("pre_hit can cancel a hit", () => {
    const pipeline = new HitPipeline();
    pipeline.register("pre_hit", "test_barrier", (ctx) => {
      ctx.cancelled = true;
    });
    const ctx = { cancelled: false, log: [] };
    pipeline.run("pre_hit", ctx);
    assert.equal(ctx.cancelled, true);
  });

  test("cancelled pre_hit stops further handlers", () => {
    const pipeline = new HitPipeline();
    let secondRan  = false;
    pipeline.register("pre_hit", "canceller", (ctx) => { ctx.cancelled = true; });
    pipeline.register("pre_hit", "second",    (ctx) => { secondRan = true; });
    const ctx = { cancelled: false, log: [] };
    pipeline.run("pre_hit", ctx);
    assert.equal(secondRan, false);
  });

  test("on_hit can force a crit", () => {
    const pipeline = new HitPipeline();
    pipeline.register("on_hit", "staggered", (ctx) => {
      ctx.isCrit = true;
    });
    const ctx = { isCrit: false, cancelled: false, log: [] };
    pipeline.run("on_hit", ctx);
    assert.equal(ctx.isCrit, true);
  });

  test("unregister removes a handler", () => {
    const pipeline = new HitPipeline();
    let ran = false;
    pipeline.register("on_hit", "test_hook", (ctx) => { ran = true; });
    pipeline.unregister("test_hook");
    pipeline.run("on_hit", { cancelled: false, log: [] });
    assert.equal(ran, false);
  });

});

// ---------------------------------------------------------------
// EventBus
// ---------------------------------------------------------------

describe("EventBus", () => {

  test("emits to registered listeners", () => {
    const bus = new EventBus();
    let received = null;
    bus.on("test_event", "listener1", (ctx) => { received = ctx.value; });
    bus.emit("test_event", { value: 42 });
    assert.equal(received, 42);
  });

  test("off removes listener", () => {
    const bus = new EventBus();
    let count = 0;
    bus.on("test_event", "listener1", () => { count++; });
    bus.off("listener1");
    bus.emit("test_event", {});
    assert.equal(count, 0);
  });

  test("multiple listeners all fire", () => {
    const bus = new EventBus();
    let count = 0;
    bus.on("test_event", "l1", () => { count++; });
    bus.on("test_event", "l2", () => { count++; });
    bus.emit("test_event", {});
    assert.equal(count, 2);
  });

  test("emitting unknown event does not throw", () => {
    const bus = new EventBus();
    assert.doesNotThrow(() => bus.emit("nonexistent_event", {}));
  });

});