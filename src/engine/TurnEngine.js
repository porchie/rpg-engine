// src/engine/TurnEngine.js
import { calculateDamage } from "./damage.js";
import { applyStatus, processHit, processTurnEnd } from "./StatusSystem.js";
import { HitPipeline } from "./HitPipeline.js";
import { makeHitContext } from "./HitContext.js";
import { statusRegistry } from "./StatusSystem.js";
import { passiveRegistry } from "./PassiveSystem.js";

export class TurnEngine {
  constructor(playerTeam, enemyTeam, gameState) {
    this.teams = { player: playerTeam, enemy: enemyTeam };
    this.gameState = gameState;
    this.globalTurn = 0;
    this.log = [];
    this.pipeline = new HitPipeline();
    this.registerAllHooks();
  }

  // ---------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------

  allEntities() {
    return [...this.teams.player, ...this.teams.enemy];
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

  // ---------------------------------------------------------------
  // Targeting
  // ---------------------------------------------------------------

  getTarget(attacker, attack) {
    const enemies = this.aliveIn(this.getEnemyTeam(attacker));
    if (enemies.length === 0) return null;

    // Can target anyone — ignore row rules
    if (attack.canTargetAnyone) {
      return enemies[Math.floor(Math.random() * enemies.length)];
    }

    // Front row must be cleared before back row is targetable
    const frontRow = enemies.filter(e => e.row === "front");
    const pool = frontRow.length > 0 ? frontRow : enemies;

    // Respect Targeted status — draws all single target attacks
    const taunting = pool.find(e => e.hasStatus("Targeted"));
    if (taunting) return taunting;

    // Ignore Unassuming targets if others are available
    const visible = pool.filter(e => !e.hasStatus("Unassuming"));
    const finalPool = visible.length > 0 ? visible : pool;

    return finalPool[Math.floor(Math.random() * finalPool.length)];
  }

  // ---------------------------------------------------------------
  // Crit resolution
  // ---------------------------------------------------------------

  rollCrit(attacker, target, attack) {
    let rate = attacker.crit.rate;

    // Staggered: next hit is always a crit
    if (target.hasStatus("Staggered")) return true;

    // Lucky rerolls for attacker
    const lucky = attacker.getStatus("Lucky");
    const unlucky = attacker.getStatus("Unlucky");

    let rolls = 1 + (lucky?.stacks ?? 0);
    let rerollUnfav = unlucky?.stacks ?? 0;

    let didCrit = false;
    for (let i = 0; i < rolls; i++) {
      if (Math.random() * 100 < rate) { didCrit = true; break; }
    }
    // Unlucky: reroll if crit succeeded, take worst
    if (didCrit && rerollUnfav > 0) {
      didCrit = Math.random() * 100 < rate;
    }

    return didCrit;
  }

  // ---------------------------------------------------------------
  // Execute a single attack
  // ---------------------------------------------------------------

  executeAttack(attacker, attack, target) {
    const hits = Array.isArray(attack.baseDmg) ? attack.baseDmg : [attack.baseDmg];

    for (const baseDmg of hits) {
        const ctx = makeHitContext(attacker, target, attack, baseDmg, this.gameState);

        // Crit roll (pipeline can override this too via on_hit)
        ctx.isCrit = this.rollCrit(attacker, target, attack);

        // Phase 1: pre_hit (Barrier, Nimble, etc.)
        this.pipeline.run("pre_hit", ctx);
        if (ctx.cancelled) {
            ctx.log.forEach(m => this.print(`  ${m}`));
            continue;
        }

        // Phase 2: on_hit modifiers (Staggered, Flash Power, etc.)
        this.pipeline.run("on_hit", ctx);

        // Calculate damage with final context values
        ctx.damage = Math.round(
        calculateDamage({ ...attack, baseDmg: ctx.baseDmg, isCrit: ctx.isCrit }, attacker, target, this.gameState)
        );

        target.takeDamage(ctx.damage);

        ctx.log.forEach(m => this.print(`  ${m}`));
        this.print(
        `  ${attacker.name} hits ${target.name} for ${ctx.damage}` +
        `${ctx.isCrit ? " (CRIT!)" : ""}` +
        ` [${target.currentHp}/${target.maxHp} HP]`
        );

        // Phase 3: post_hit reactions (Counter, Hot Spot, elemental removals, etc.)
        this.pipeline.run("post_hit", ctx);
        
        //apply status
        if (attack.inflicts) {
            for (const { status, stacks } of attack.inflicts) {
                applyStatus(target, status, stacks, this.gameState);
                this.print(`  ${target.name} is inflicted with ${status} (${stacks})`);
            }
        }
        // Handle any queued follow-up actions (Counter, Follow-up status, etc.)
        if (ctx.pendingActions) {
            for (const pending of ctx.pendingActions) {
                this.executeAttack(pending.actor, pending.attack, pending.target);
            }
        }

        if (!this.isAlive(target)) {
            this.print(`  ${target.name} is KO'd!`);
            break;
        }
    }
  }

  registerAllHooks() {
    // Register hooks for every entity's current statuses and passives
    for (const entity of this.allEntities()) {
      this.registerEntityHooks(entity);
    }
  }

  registerEntityHooks(entity) {
    // Status hooks
    for (const [statusName] of entity.statuses) {
        const def = statusRegistry[statusName];
        def?.registerHitHooks?.(entity, this.pipeline, this.gameState);
    }

    // Passive hooks — guard against missing or hookless passives
    const passiveName = entity.passive?.name ?? entity.passive;
    if (!passiveName) return;
    
    const passiveDef = passiveRegistry[passiveName];
    passiveDef?.registerHitHooks?.(entity, this.pipeline, this.gameState);
  }

  // ---------------------------------------------------------------
  // Simple AI: just picks the first available action
  // (replace this later with real skill selection)
  // ---------------------------------------------------------------

  pickAction(entity) {
    // For now, just use the first basic attack
    return entity.basicAttacks[0];
  }

  printStatuses() {
    for (const entity of this.allEntities()) {
        if (!this.isAlive(entity)) continue;
        if (entity.statuses.size === 0) continue;

        const statusStr = [...entity.statuses.entries()]
            .map(([name, data]) => `${name}(${data.stacks})`)
            .join(", ");
        this.print(`  [${entity.name} statuses]: ${statusStr}`);
    }
  }
  // ---------------------------------------------------------------
  // Turn order
  // ---------------------------------------------------------------

  buildTurnOrder() {
    return this.allEntities()
      .filter(e => this.isAlive(e))
      .sort((a, b) => {
        const spdA = a.getStat("spd");
        const spdB = b.getStat("spd");
        if (spdA !== spdB) return spdB - spdA;
        return Math.random() - 0.5; // random tiebreak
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
      this.print(`--- Global Turn ${this.globalTurn} ---`);

      const turnOrder = this.buildTurnOrder();

      for (const entity of turnOrder) {
        if (!this.isAlive(entity)) continue;

        const winner = this.checkWin();
        if (winner) {
          this.print(`\n=== ${winner.toUpperCase()} TEAM WINS on turn ${this.globalTurn}! ===`);
          return winner;
        }

        this.printStatuses();

        // Stun check
        if (entity.hasStatus("Stun")) {
          this.print(`${entity.name} is stunned and skips their turn.`);
          continue;
        }

        const action = this.pickAction(entity);
        const target = this.getTarget(entity, action);

        if (!target) {
          this.print(`${entity.name} has no targets.`);
          continue;
        }

        this.print(`${entity.name} uses ${action.name} on ${target.name}`);
        this.executeAttack(entity, action, target);
      }

      // End of global turn — process all statuses
      this.print(`\n[End of Turn ${this.globalTurn}]`);
      for (const entity of this.allEntities()) {
        if (!this.isAlive(entity)) continue;
        // Tick cooldowns down
        for (const skill of entity.skills ?? []) {
            if (entity.hasStatus("Tired")) break; // Tired freezes cooldowns
            if (skill.currentCd > 0) {
                skill.currentCd--;
                this.print(`  [CD] ${entity.name}: ${skill.name} now at ${skill.currentCd} turns`);
            }
        }
        processTurnEnd(entity, this.gameState);
      }
    
      this.printStatuses();

      const winner = this.checkWin();
      if (winner) {
        this.print(`\n=== ${winner.toUpperCase()} TEAM WINS on turn ${this.globalTurn}! ===`);
        return winner;
      }

      this.print("");
    }

    this.print(`=== DRAW: max turns reached ===`);
    return "draw";
  }
}