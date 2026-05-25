// src/engine/TurnEngine.js

import { calculateDamage }                                    from "./damage.js";
import { applyStatus, processTurnEnd, tryReduceStacks }        from "./StatusSystem.js";
import { HitPipeline }                                         from "./HitPipeline.js";
import { EventBus }                                            from "./EventBus.js";
import { makeHitContext }                                      from "./HitContext.js";
import { registerEntity }                                      from "./Registry.js";
import { passiveRegistry }                                     from "./PassiveRegistry.js";
import { TriggerSystem }                                       from "./TriggerSystem.js";
export class TurnEngine {
  constructor(playerTeam, enemyTeam, gameState) {
    this.teams     = { player: playerTeam, enemy: enemyTeam };
    this.gameState = gameState;
    this.globalTurn = 0;
    this.log = [];

    // Systems — all effects register through these
    this.pipeline = new HitPipeline();
    this.eventBus = new EventBus();
    this.systems  = { pipeline: this.pipeline, eventBus: this.eventBus };

    // Make systems reachable from anywhere that has gameState
    gameState.pipeline     = this.pipeline;
    gameState.eventBus     = this.eventBus;
    gameState.systems      = this.systems;
    gameState.globalTurn   = 0;   // kept in sync with this.globalTurn
    gameState.totalActions = 0;   // incremented each time any entity acts

    // Helper so passives can get enemy lists without a direct TurnEngine reference
    gameState.getEnemies = (entity) => this.aliveIn(this.getEnemyTeam(entity));
    gameState.getAllies   = (entity) => this.aliveIn(this.getTeam(entity));

    // Register all starting entities
    for (const entity of this.allEntities()) {
      registerEntity(entity, this.systems, this.gameState);
    }

    // Trigger system — wires special conditions to EventBus events
    this.triggerSystem = new TriggerSystem(this.eventBus, this.gameState);
    for (const entity of this.allEntities()) {
      this.triggerSystem.register(entity);
    }

    // onBattleStart passives (Weakspotting, Symbiotic Growth, etc.)
    this.fireBattleStart();
  }

  // ---------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------

  printBattleSummary() {
    this.print(`\n=== BATTLE SUMMARY ===`);
    for (const entity of this.allEntities()) {
      this.print(`  ${entity.name}: ${entity.totalDamageDealt} total damage dealt`);
    }
  }

  endBattle(result) {
    if (result === "draw") {
      this.print(`=== DRAW: max turns reached ===`);
    } else {
      this.print(`\n=== ${result.toUpperCase()} TEAM WINS on turn ${this.globalTurn}! ===`);
    }
    this.printBattleSummary();
    return result;
  }

  allEntities() {
    return [...this.teams.player, ...this.teams.enemy];
  }

  getTeam(entity) {
    return this.teams.player.includes(entity) ? this.teams.player : this.teams.enemy;
  }

  getEnemyTeam(entity) {
    return this.teams.player.includes(entity) ? this.teams.enemy : this.teams.player;
  }

  isAlive(entity) {
    return entity.alive && entity.currentHp > 0;
  }

  aliveIn(team) {
    return team.filter(e => this.isAlive(e));
  }

  checkWin() {
    if (this.aliveIn(this.teams.player).length === 0) return "enemy";
    if (this.aliveIn(this.teams.enemy).length  === 0) return "player";
    return null;
  }

  print(msg) {
    this.log.push(msg);
    console.log(msg);
  }

  printStatuses() {
    for (const entity of this.allEntities()) {
      if (!this.isAlive(entity)) continue;
      if (entity.statuses.size === 0) continue;
      const str = [...entity.statuses.entries()]
        .map(([name, data]) => `${name}(${data.stacks})`)
        .join(", ");
      this.print(`  [${entity.name} statuses]: ${str}`);
    }
  }

  fireBattleStart() {
    for (const entity of this.allEntities()) {
        const passiveName = entity.passive?.name ?? entity.passive;
        if (!passiveName) continue;
        const def = passiveRegistry[passiveName];
        if (!def?.onBattleStart) continue;
        const allies = this.aliveIn(this.getTeam(entity));
        def.onBattleStart(entity, allies, this.gameState);
    }
  }

  // ---------------------------------------------------------------
  // Targeting
  // ---------------------------------------------------------------

  getTarget(attacker, attack) {
    const enemies = this.aliveIn(this.getEnemyTeam(attacker));
    if (enemies.length === 0) return null;

    if (attack.canTargetAnyone) {
      return enemies[Math.floor(Math.random() * enemies.length)];
    }

    const frontRow  = enemies.filter(e => e.row === "front");
    const pool      = frontRow.length > 0 ? frontRow : enemies;
    const taunting  = pool.find(e => e.hasStatus("Targeted"));
    if (taunting) return taunting;

    const visible   = pool.filter(e => !e.hasStatus("Unassuming"));
    const finalPool = visible.length > 0 ? visible : pool;

    return finalPool[Math.floor(Math.random() * finalPool.length)];
  }

  // ---------------------------------------------------------------
  // Crit resolution
  // ---------------------------------------------------------------

  rollCrit(attacker, target, attack) {
    let rate = attacker.crit.rate;

    // Valiant: +10% crit chance per stack
    const valiant = attacker.getStatus("Valiant");
    if (valiant) rate += valiant.stacks * 10;

    // Vulnerable on target: -25% crit resistance per stack
    // (crit resistance starts at 0%, so Vulnerable lowers it below 0 = easier crits)
    const vulnerable = target.getStatus("Vulnerable");
    if (vulnerable) rate += vulnerable.stacks * 25;

    // Lucky: extra rolls, take best
    const lucky   = attacker.getStatus("Lucky");
    const unlucky = attacker.getStatus("Unlucky");
    const rolls   = 1 + (lucky?.stacks ?? 0);

    let didCrit = false;
    for (let i = 0; i < rolls; i++) {
      if (Math.random() * 100 < rate) { didCrit = true; break; }
    }

    // Unlucky: reroll if crit succeeded, take worst
    if (didCrit && (unlucky?.stacks ?? 0) > 0) {
      didCrit = Math.random() * 100 < rate;
    }

    return didCrit;
  }

  // ---------------------------------------------------------------
  // % Chance resolution — respects Lucky and Unlucky
  // "% chance triggers do NOT count crits as a trigger" (char.txt)
  // ---------------------------------------------------------------

  rollChance(roller, chance) {
    const lucky   = roller.getStatus("Lucky");
    const unlucky = roller.getStatus("Unlucky");
    const rolls   = 1 + (lucky?.stacks ?? 0);

    // Lucky: extra rolls, take best
    let succeeded = false;
    for (let i = 0; i < rolls; i++) {
      if (Math.random() * 100 < chance) { succeeded = true; break; }
    }

    // Unlucky: reroll if succeeded, take worst
    if (succeeded && (unlucky?.stacks ?? 0) > 0) {
      succeeded = Math.random() * 100 < chance;
    }

    if (succeeded) {
      // Both Lucky and Unlucky lose 1 stack on a success
      if (lucky)   tryReduceStacks(roller, "Lucky",   1, "condition", this.gameState);
      if (unlucky) tryReduceStacks(roller, "Unlucky",  1, "condition", this.gameState);
      this.eventBus.emit("on_chance_succeeded", { entity: roller });
    }

    return succeeded;
  }

  // ---------------------------------------------------------------
  // Execute a single attack (handles multi-hit)
  // ---------------------------------------------------------------

  executeAttack(attacker, attack, target) {
    // Resolve hits:
    //   getHits(attacker, target, gameState) — dynamic (variable count or damage)
    //   hits — static array of hit descriptors
    //   fallback — wrap the attack itself as a single hit
    const hits = typeof attack.getHits === "function"
      ? attack.getHits(attacker, target, this.gameState)
      : attack.hits ?? [attack];
    const hasExplicitHits = typeof attack.getHits === "function" || attack.hits != null;

    for (const hit of hits) {
      const ctx = makeHitContext(attacker, target, hit, hit.baseDmg, this.gameState);
      ctx.isCrit = this.rollCrit(attacker, target, hit);

      // Phase 1: pre_hit — cancel/redirect (Barrier, Nimble)
      this.pipeline.run("pre_hit", ctx);
      if (ctx.cancelled) {
        ctx.log.forEach(m => this.print(`  ${m}`));
        continue;
      }

      // Phase 2: on_hit — modify damage/crit before calculation (Staggered, Flash Power)
      this.pipeline.run("on_hit", ctx);

      // Calculate final damage using the hit's own stat/type/tag definitions
      ctx.damage = Math.round(
        calculateDamage(
          { ...hit, baseDmg: ctx.baseDmg, isCrit: ctx.isCrit },
          attacker, target, this.gameState
        )
      );

      target.takeDamage(ctx.damage);
      attacker.totalDamageDealt += ctx.damage;

      ctx.log.forEach(m => this.print(`  ${m}`));
      this.print(
        `  ${attacker.name} hits ${target.name} for ${ctx.damage}` +
        `${ctx.isCrit ? " (CRIT!)" : ""}` +
        ` [${target.currentHp}/${target.maxHp} HP]`
      );

      // Phase 3: post_hit — reactions (Counter, Hot Spot, elemental removals)
      this.pipeline.run("post_hit", ctx);

      // Emit damage events for passives
      this.eventBus.emit("on_damage_dealt", {
        attacker, target, attack: hit, damage: ctx.damage, isCrit: ctx.isCrit
      });
      this.eventBus.emit("on_damage_taken", {
        attacker, target, attack: hit, damage: ctx.damage, isCrit: ctx.isCrit
      });

      if (hasExplicitHits && hit.inflicts) {
        for (const { status, stacks, chance } of hit.inflicts) {
          if (chance === undefined || this.rollChance(attacker, chance)) {
            applyStatus(target, status, stacks, this.gameState);
            this.print(`  ${target.name} is inflicted with ${status} (${stacks})`);
          }
        }
      }

      // Execute any queued follow-up actions (Counter, Follow-up status, etc.)
      for (const pending of ctx.pendingActions ?? []) {
        this.executeAttack(pending.actor, pending.attack, pending.target);
      }

      if (!this.isAlive(target)) {
        this.print(`  ${target.name} is KO'd!`);
        break;
      }
    }

    // Post-hit callback — for cleanup effects like Flamb-raze removing Burning
    attack.onHit?.(attacker, target, this.gameState);

    // Apply statuses the attack inflicts — once after all hits resolve
    // Each entry can have an optional `chance` (0-100). No chance = always applies.
    if (this.isAlive(target) && attack.inflicts) {
      for (const { status, stacks, chance } of attack.inflicts) {
        if (chance === undefined || this.rollChance(attacker, chance)) {
          applyStatus(target, status, stacks, this.gameState);
          this.print(`  ${target.name} is inflicted with ${status} (${stacks})`);
        }
      }
    }
  }

  // ---------------------------------------------------------------
  // Default AI — override per test or replace with real AI later
  // Checks special readiness first, then falls back to basic attack.
  // ---------------------------------------------------------------

  pickAction(entity) {
    // Use special if it's ready and off cooldown
    if (entity.specialReady && entity.special && (entity.special.currentCd ?? 0) === 0) {
      return entity.special;
    }
    return entity.basicAttacks[0];
  }

  // ---------------------------------------------------------------
  // Turn order
  // ---------------------------------------------------------------

  buildTurnOrder() {
    return this.allEntities()
      .filter(e => this.isAlive(e))
      .sort((a, b) => {
        const diff = b.getStat("spd") - a.getStat("spd");
        return diff !== 0 ? diff : Math.random() - 0.5;
      });
  }

  // ---------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------

  run(maxTurns = 50) {
    this.print(`\n=== BATTLE START ===`);
    this.print(`${this.teams.player.map(e => e.name).join(", ")} vs ${this.teams.enemy.map(e => e.name).join(", ")}\n`);

    while (this.globalTurn < maxTurns) {
      this.globalTurn++;
      this.gameState.globalTurn = this.globalTurn;
      this.print(`--- Global Turn ${this.globalTurn} ---`);

      const turnOrder = this.buildTurnOrder();

      for (const entity of turnOrder) {
        if (!this.isAlive(entity)) continue;

        const winner = this.checkWin();
        if (winner) {
          this.print(`\n=== ${winner.toUpperCase()} TEAM WINS on turn ${this.globalTurn}! ===`);
          return this.endBattle(winner);
        }

        this.printStatuses();

        // Stun — skip turn
        if (entity.hasStatus("Stun")) {
          this.print(`${entity.name} is stunned and skips their turn.`);
          continue;
        }

        // Emit turn start
        this.eventBus.emit("on_turn_start", { entity });

        this.gameState.currentActor = entity;
        const action = this.pickAction(entity);
        const target = this.getTarget(entity, action);

        if (!target) {
          this.print(`${entity.name} has no targets.`);
          continue;
        }

        this.print(`${entity.name} uses ${action.name} on ${target.name}`);
        this.executeAttack(entity, action, target);

        // Track total actions for Scout trigger
        this.gameState.totalActions = (this.gameState.totalActions ?? 0) + 1;
        this.eventBus.emit("on_action_taken", { entity, action });

        // If the action was a skill, mark it used and emit
        if (entity.skills?.includes(action)) {
          action.hasBeenUsed = true;
          this.eventBus.emit("on_skill_used", { entity, skill: action });
        }

        // If the action was a special, put it on cooldown and reset the trigger
        if (entity.special && action === entity.special) {
          if (entity.special.cooldown) {
            entity.special.currentCd = entity.special.cooldown + 1;
            this.print(`  [CD] ${entity.name}: ${entity.special.name} on cooldown for ${entity.special.cooldown} turns`);
          }
          this.triggerSystem.resetAfterUse(entity);
        }

        // Emit KO event if target just died (needed for Paladin, Voidreaver triggers)
        if (!this.isAlive(target)) {
          this.eventBus.emit("on_ko", { target, attacker: entity });
        }
      }

      // End of global turn
      this.print(`\n[End of Turn ${this.globalTurn}]`);

      for (const entity of this.allEntities()) {
        if (!this.isAlive(entity)) continue;

        // Tick cooldowns (Tired freezes them)
        if (!entity.hasStatus("Tired")) {
          for (const skill of entity.skills ?? []) {
            if (skill.currentCd > 0) {
              skill.currentCd--;
              if (skill.currentCd > 0) {
                this.print(`  [CD] ${entity.name}: ${skill.name} ready in ${skill.currentCd - 1} turn(s)`);
              } else {
                this.print(`  [CD] ${entity.name}: ${skill.name} is ready!`);
              }
            }
          }
          // Tick special cooldown too
          if (entity.special?.currentCd > 0) {
            entity.special.currentCd--;
            if (entity.special.currentCd === 0) {
              this.print(`  [CD] ${entity.name}: ${entity.special.name} is ready!`);
            }
          }
        }

        processTurnEnd(entity, this.gameState);
      }

      this.printStatuses();

      const winner = this.checkWin();
      if (winner) {
        this.print(`\n=== ${winner.toUpperCase()} TEAM WINS on turn ${this.globalTurn}! ===`);
        this.endBattle(winner);
      }

      this.print("");
    }

    this.print(`=== DRAW: max turns reached ===`);
    this.endBattle("draw");
  }
}