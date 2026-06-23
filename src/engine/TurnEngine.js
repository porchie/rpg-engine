// src/engine/TurnEngine.js

import { calculateDamage }                                         from "./damage.js";
import { applyStatus, processTurnEnd, tryReduceStacks, statusRegistry } from "./StatusSystem.js";
import { HitPipeline }                                             from "./HitPipeline.js";
import { EventBus }                                                from "./EventBus.js";
import { makeHitContext }                                          from "./HitContext.js";
import { registerEntity }                                          from "./Registry.js";
import { passiveRegistry }                                         from "./PassiveRegistry.js";
import { TriggerSystem }                                           from "./TriggerSystem.js";
import { selectPrimaryTarget, resolveHitList, getReachableTargets, canTargetAllies } from "./Targeting.js";
import { Character }                                               from "./Character.js";

export class TurnEngine {
  constructor(playerTeam, enemyTeam, gameState) {
    this.teams      = { player: playerTeam, enemy: enemyTeam };
    this.gameState  = gameState;
    this.globalTurn = 0;
    this.log        = [];

    // AI toggles -- set to false to require player input for that team
    this.playerAI = true;
    this.enemyAI  = true;

    // Pending player input -- resolved externally when player makes a choice
    this._inputResolve = null;

    this.pipeline = new HitPipeline();
    this.eventBus = new EventBus();
    this.systems  = { pipeline: this.pipeline, eventBus: this.eventBus };

    gameState.pipeline     = this.pipeline;
    gameState.eventBus     = this.eventBus;
    gameState.systems      = this.systems;
    gameState.globalTurn   = 0;
    gameState.totalActions = 0;
    gameState.recentKills  = new Map();

    gameState.getEnemies  = (entity) => this.aliveIn(this.getEnemyTeam(entity));
    gameState.getEnemiesAll = (entity) => this.getEnemyTeam(entity);
    gameState.getAllies    = (entity) => this.aliveIn(this.getTeam(entity));
    gameState.getAlliesAll = (entity) => this.getTeam(entity);
    gameState.spawnEntity = (data, team) => this.spawnEntity(data, team);
    gameState.rollChance = (roller, chance) => this.rollChance(roller, chance);
    gameState.isPlayerTeam = (entity) => this.isPlayerTeam(entity);
    gameState.getSummonCount = (ownerUid) => this.getSummonCount(ownerUid);
    gameState.animDelay = (ms) => Promise.resolve(); // UI overrides this


    for (const entity of this.allEntities()) {
      registerEntity(entity, this.systems, this.gameState);
    }

    this.triggerSystem = new TriggerSystem(this.eventBus, this.gameState);
    for (const entity of this.allEntities()) {
      this.triggerSystem.register(entity);
    }

    this.fireBattleStart();
  }

  // ---------------------------------------------------------------
  // Player input -- called by UI to resolve a pending pickAction
  // choice: { action, target }
  // ---------------------------------------------------------------
  submitPlayerChoice(choice) {
    if (this._inputResolve) {
      this._inputResolve(choice);
      this._inputResolve = null;
    }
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
    this.eventBus.emit("on_battle_end", { result });
    return result;
  }

  getSummonCount(ownerUid) {
    const all = [...(this.teams.player ?? []), ...(this.teams.enemy ?? [])];
    return all.filter(e => e._isSummon && e._owner === ownerUid && e.alive).length;
  }

  spawnEntity(entityData, team) {

    if (entityData._owner && this.getSummonCount(entityData._owner) >= 5) {
      console.log(`  [SUMMON] Cap reached for ${entityData._owner} - blocked`);
      return null;
    }

    const entity = entityData instanceof Character
      ? entityData
      : new Character(entityData);
      
    entity._isSummon = entityData._isSummon ?? entity._isSummon ?? false;
    entity._owner = entityData._owner ?? entity._owner ?? "000000";
    this.teams[team].push(entity);
    registerEntity(entity, this.systems, this.gameState);
    this.triggerSystem.register(entity);

    const passiveName = entity.passive?.name ?? entity.passive;
    if (passiveName) {
      const def = passiveRegistry[passiveName];
      if (def?.onBattleStart) {
        const allies = this.aliveIn(this.getTeam(entity));
        def.onBattleStart(entity, allies, this.gameState);
      }
    }

    this.print(`  [SUMMON] ${entity.name} enters the battle on the ${team} team!`);
    this.eventBus.emit("on_summon", { entity, team });
    return entity;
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

  isPlayerTeam(entity) {
    return this.teams.player.includes(entity);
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
    this.eventBus.emit("on_log", { message: msg });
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

  printState() {
    this.print(`\n[STATE]`);
    for (const entity of this.allEntities()) {
      const alive = this.isAlive(entity) ? "" : " (KO'd)";
      this.print(`  ${entity.name}: ${entity.currentHp}/${entity.maxHp} HP${alive}`);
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
  // Crit resolution
  // ---------------------------------------------------------------

  rollCrit(attacker, target, attack) {
    if (attack.guaranteedCrit?.(attacker, target, this.gameState)) return true;
    if (target.hasStatus("Staggered")) return true;

    let rate = attacker.crit.rate;

    const valiant    = attacker.getStatus("Valiant");
    const vulnerable = target.getStatus("Vulnerable");
    if (valiant)    rate += valiant.stacks * 10;
    if (vulnerable) rate += vulnerable.stacks * 10;

    const lucky   = attacker.getStatus("Lucky");
    const unlucky = attacker.getStatus("Unlucky");
    const rolls   = 1 + (lucky?.stacks ?? 0);

    let didCrit = false;
    for (let i = 0; i < rolls; i++) {
      if (Math.random() * 100 < rate) { didCrit = true; break; }
    }
    if (didCrit && (unlucky?.stacks ?? 0) > 0) {
      didCrit = Math.random() * 100 < rate;
    }

    return didCrit;
  }

  // ---------------------------------------------------------------
  // % Chance resolution
  // ---------------------------------------------------------------

  rollChance(roller, chance) {
    const lucky   = roller.getStatus("Lucky");
    const unlucky = roller.getStatus("Unlucky");
    const rolls   = 1 + (lucky?.stacks ?? 0);

    let succeeded = false;
    for (let i = 0; i < rolls; i++) {
      if (Math.random() * 100 < chance) { succeeded = true; break; }
    }
    if (succeeded && (unlucky?.stacks ?? 0) > 0) {
      succeeded = Math.random() * 100 < chance;
    }

    if (succeeded) {
      if (lucky) tryReduceStacks(roller, "Lucky", 1, "condition", this.gameState);
      this.eventBus.emit("on_chance_succeeded", { entity: roller });
    }
    else {
      this.eventBus.emit("on_chance_failed", { entity: roller, chance });
    }
    if (unlucky && (unlucky.stacks ?? 0) > 0) {
      tryReduceStacks(roller, "Unlucky", 1, "condition", this.gameState);
    }

    return succeeded;
  }

  // ---------------------------------------------------------------
  // Execute a single attack against one target with a resolved hit list
  // ---------------------------------------------------------------

  async executeAttack(attacker, attack, target, hits) {
    const hasExplicitHits = typeof attack.getHits === "function" || attack.hits != null;

    for (const hit of hits) {
      const ctx = makeHitContext(attacker, target, hit, hit.baseDmg, this.gameState);
      ctx.isCrit = this.rollCrit(attacker, target, hit);
      if(ctx.isCrit) this.eventBus.emit("on_chance_succeeded", { entity: attacker });
      else           this.eventBus.emit("on_chance_failed",    { entity: attacker });

      this.pipeline.run("pre_hit", ctx);
      if (ctx.cancelled) {
        ctx.log.forEach(m => this.print(`  ${m}`));
        continue;
      }

      this.pipeline.run("on_hit", ctx);

      ctx.damage = Math.round(
        calculateDamage(
          { ...ctx.attack, baseDmg: ctx.baseDmg, isCrit: ctx.isCrit },
          attacker, target, this.gameState
        )
      );
      
      const isAoe = ["all", "row", "splash"].includes(attack.targeting?.scope ?? attack.targeting);
      const dmgSource = isAoe ? "aoe" : "hit";
      const taken = target.takeDamage(ctx.damage, dmgSource, attacker.name);
      attacker.totalDamageDealt += taken;

      await this.gameState.animDelay?.(ctx.isCrit 
        ? (this.gameState.critDelay ?? 350) 
        : (this.gameState.hitDelay  ?? 150)
      );

      ctx.log.forEach(m => this.print(`  ${m}`));
      const shieldStr = target.shield > 0 ? ` Shield:${Math.round(target.shield)}` : "";
      this.print(
        `  ${attacker.name} hits ${target.name} for ${taken}` +
        `${ctx.isCrit ? " (CRIT!)" : ""}` +
        ` [${target.currentHp}/${target.maxHp} HP${shieldStr}]`
      );

      this.pipeline.run("post_hit", ctx);

      if (ctx.isCrit && attack.inflictsOnCrit) {
        for (const { status, stacks } of attack.inflictsOnCrit) {
          applyStatus(target, status, stacks, this.gameState);
          this.print(`  ${target.name} is inflicted with ${status} (${stacks}) from crit!`);
        }
      }

      this.eventBus.emit("on_damage_dealt", {
        attacker, target, attack: hit, damage: taken, isCrit: ctx.isCrit
      });
      this.eventBus.emit("on_damage_taken", {
        attacker, target, attack: hit, damage: taken, isCrit: ctx.isCrit
      });

      if (hasExplicitHits && hit.inflicts) {
        for (const { status, stacks, chance } of hit.inflicts) {
          if (chance === undefined || this.rollChance(attacker, chance)) {
            applyStatus(target, status, stacks, this.gameState);
            this.print(`  ${target.name} is inflicted with ${status} (${stacks})`);
          }
        }
      }

      for (const pending of ctx.pendingActions ?? []) {
        // Use the pending target directly if specified,
        // otherwise fall back to selectPrimaryTarget
        const pendingTarget = pending.target ?? (() => {
          const pendingEnemies = this.aliveIn(this.getEnemyTeam(pending.actor));
          return selectPrimaryTarget(pending.actor, pending.attack, pendingEnemies);
        })();

        if (pendingTarget) {
          const pendingHits = typeof pending.attack.getHits === "function"
            ? pending.attack.getHits(pending.actor, pendingTarget, this.gameState)
            : pending.attack.hits ?? [pending.attack];
          await this.executeAttack(pending.actor, pending.attack, pendingTarget, pendingHits);
        }
      }

      if (!this.isAlive(target)) {
        if (target.hasStatus("Immortal")) {
          target.currentHp = 1;
          target.alive     = true;
          this.print(`  ${target.name} survives with Immortal!`);
          tryReduceStacks(target, "Immortal", 1, "condition", this.gameState);
        } else {
          this.print(`  ${target.name} is KO'd!`);
          this.eventBus.emit("on_entity_ko", { entity: target, attacker });
          break;
        }
      }
    }
  }

  // ---------------------------------------------------------------
  // Execute an action -- resolves targeting then calls executeAttack
  // ---------------------------------------------------------------

  async executeAction(attacker, attack, overrideTarget = null) {
    const enemies = this.aliveIn(this.getEnemyTeam(attacker));

    if (this.isUtilityMove(attack)) {
      this.print(`${attacker.name} uses ${attack.name}`);
      attack.onHit?.(attacker, overrideTarget, this.gameState, 0);
      if (attack.emitsEvent) {
        const { name, payload } = attack.emitsEvent;
        this.eventBus.emit(name, payload(attacker));
      }
      await this.applyActionEffects(attacker, attack, attacker, [], overrideTarget);
      this.eventBus.emit("on_action", { attacker, attack, isUtility: true });
      return;
    }

    const allies  = this.aliveIn(this.getTeam(attacker));
    const primary = overrideTarget ?? selectPrimaryTarget(attacker, attack, enemies, allies);
    if (!primary) {
      this.print(`  ${attacker.name} has no targets.`);
      return;
    }

    // Check if the chosen target is an ally (only relevant when canTargetAllies is set)
    const targetIsAlly = canTargetAllies(attack) && this.getTeam(attacker).includes(primary);

    if (targetIsAlly && attack.allyEffect) {
      // Route to ally effect instead of damage
      this.print(`${attacker.name} uses ${attack.name} on ${primary.name}`);
      this.eventBus.emit("on_action", { attacker, attack, primary, hitList: [] });
      if (attack.emitsEvent) {
        this.eventBus.emit(attack.emitsEvent.name, attack.emitsEvent.payload(attacker));
      }
      await this.applyActionEffects(attacker, attack.allyEffect, primary, [], primary);
      return;
    }

    const hitList = resolveHitList(attacker, attack, primary, enemies, this.gameState);
    attacker._dmgBeforeAction = attacker.totalDamageDealt;

    const targetNames = [...new Set(hitList.map(e => e.target.name))].join(", ");
    this.print(`${attacker.name} uses ${attack.name} on ${targetNames}`);
    this.eventBus.emit("on_action", { attacker, attack, primary, hitList });

    for (const { target, hits } of hitList) {
      if (!this.isAlive(target)) continue;
      await this.executeAttack(attacker, attack, target, hits);

      if (!this.isAlive(target)) {
        this.eventBus.emit("on_ko", { target, attacker });
        if (!this.gameState.recentKills) this.gameState.recentKills = new Map();
        const kills = this.gameState.recentKills.get(attacker.name) ?? [];
        kills.push(this.gameState.globalTurn);
        this.gameState.recentKills.set(attacker.name, kills);
      }
    }

    if (attack.emitsEvent) {
      const { name, payload } = attack.emitsEvent;
      this.eventBus.emit(name, payload(attacker));
    }

    const dmgThisAction = attacker.totalDamageDealt - (attacker._dmgBeforeAction ?? 0);
    attack.onHit?.(attacker, primary, this.gameState, dmgThisAction);
    await this.applyActionEffects(attacker, attack, primary, hitList);
  }

  // ---------------------------------------------------------------
  // All post-hit non-damage effects
  // ---------------------------------------------------------------

  async applyActionEffects(attacker, attack, primary, hitList, chosenAlly = null) {
    if (attack.fieldEffect) {
      const effect = typeof attack.fieldEffect === "function"
        ? attack.fieldEffect(attacker, this.gameState)
        : { ...attack.fieldEffect };
      this.gameState.fieldEffects.push(effect);
      this.print(`  [FIELD] ${effect.name ?? "Field effect"} activated!`);
    }

    if (primary && this.isAlive(primary) && attack.inflicts && !this.isUtilityMove(attack)) {
      for (const { status, stacks, chance } of attack.inflicts) {
        if (chance === undefined || this.rollChance(attacker, chance)) {
          applyStatus(primary, status, stacks, this.gameState);
          this.print(`  ${primary.name} is inflicted with ${status} (${stacks})`);
        }
      }
    }

    if (attack.inflictEnemies) {
      const enemies = this.aliveIn(this.getEnemyTeam(attacker));
      for (const { status, stacks, target: targetScope, chance } of attack.inflictEnemies) {
        const targets = targetScope === "all" ? enemies : [enemies[0]].filter(Boolean);
        for (const t of targets) {
          if (chance === undefined || this.rollChance(attacker, chance)) {
            applyStatus(t, status, stacks, this.gameState);
            this.print(`  ${t.name} is inflicted with ${status} (${stacks})`);
          }
        }
      }
    }

    if (attack.inflictDebuffs) {
      for (const { stat, value, target: targetScope } of attack.inflictDebuffs) {
        const targets = targetScope === "all"
          ? (hitList ?? []).map(h => h.target).filter(t => this.isAlive(t))
          : [primary].filter(t => t && this.isAlive(t));
        for (const t of targets) {
          t.addBuff(stat, value, attack.name, this.gameState);
          this.print(`  ${t.name}: ${stat} ${value > 0 ? "+" : ""}${Math.round(value * 100)}%`);
        }
      }
    }

    if (attack.inflictAllies) {
      const allies = this.aliveIn(this.getTeam(attacker));
      for (const { status, stacks, target: targetScope } of attack.inflictAllies) {
        const targets = targetScope === "self"   ? [attacker]
          : targetScope === "chosen" ? [chosenAlly ?? attacker]
          : targetScope === "random" ? [chosenAlly ?? allies[Math.floor(Math.random() * allies.length)]]
          : allies;
        for (const t of targets) {
          applyStatus(t, status, stacks, this.gameState);
          this.print(`  ${t.name} gains ${status} (${stacks})`);
        }
      }
    }

    if (attack.inflictBuffs) {
      const allies = this.aliveIn(this.getTeam(attacker));
      for (const { stat, value, target: targetScope } of attack.inflictBuffs) {
        const targets = targetScope === "self"   ? [attacker]
          : targetScope === "chosen" ? [chosenAlly ?? attacker]
          : targetScope === "random" ? [chosenAlly ?? allies[Math.floor(Math.random() * allies.length)]]
          : allies;
        for (const t of targets) {
          t.addBuff(stat, value, attack.name, this.gameState);
          this.print(`  ${t.name}: ${stat} ${value > 0 ? "+" : ""}${Math.round(value * 100)}%`);
        }
      }
    }

    if (attack.healAllies) {
      const allies = this.aliveIn(this.getTeam(attacker));
      const { formula, amount, percentOfStat, stat, target: targetScope } = attack.healAllies;
      const healAmount = formula
        ? formula(attacker)
        : amount ?? Math.floor(attacker.getStat(stat ?? "hp") * (percentOfStat ?? 0));
      const targets = targetScope === "self"   ? [attacker]
        : targetScope === "chosen" ? [chosenAlly ?? attacker]
          : targetScope === "random" ? [chosenAlly ?? allies[Math.floor(Math.random() * allies.length)]]
        : allies;
      for (const t of targets) {
        t.heal(healAmount, this.gameState);
        this.print(`  ${t.name} healed for ${healAmount} HP [${t.currentHp}/${t.maxHp}]`);
        await this.gameState.animDelay?.(this.gameState.hitDelay  ?? 150);
      }
    }

    if (attack.shieldAllies) {
      const allies = this.aliveIn(this.getTeam(attacker));
      const { formula, base, stat, statMult, target: targetScope } = attack.shieldAllies;
      const targets = targetScope === "self"   ? [attacker]
        : targetScope === "chosen" ? [chosenAlly ?? attacker]
        : targetScope === "random" ? [chosenAlly ?? allies[Math.floor(Math.random() * allies.length)]]
        : allies;
      for (const t of targets) {
        // Pass the resolved target as second arg so formulas can read target stats (e.g. Wet stacks)
        const shieldAmount = formula
          ? formula(attacker, t)
          : (base ?? 0) + (stat ? attacker.getStat(stat) * (statMult ?? 1) : 0);
        t.addShield(shieldAmount, attacker, this.gameState);
        this.print(`  ${t.name} gains ${Math.round(shieldAmount)} shield`);
        await this.gameState.animDelay?.(this.gameState.hitDelay  ?? 150);
      }
    }

    if (attack.reduceCd) {
      const allies = this.aliveIn(this.getTeam(attacker));
      const { amount, target: targetScope } = attack.reduceCd;
      const targets = targetScope === "self" ? [attacker] : allies;
      for (const t of targets) {
        for (const skill of t.skills ?? []) {
          if (skill.currentCd > 0) skill.currentCd = Math.max(0, skill.currentCd - amount);
        }
        if (t.special?.currentCd > 0) {
          t.special.currentCd = Math.max(0, t.special.currentCd - amount);
        }
      }
    }

    if (attack.summons) {
      for (const { data, team } of attack.summons) {
        const resolvedTeam = team ?? (this.teams.player.includes(attacker) ? "player" : "enemy");
        this.spawnEntity(data, resolvedTeam);
      }
    }
  }

  // ---------------------------------------------------------------
  // Utility move detection
  // ---------------------------------------------------------------

  isUtilityMove(attack) {
    return attack.baseDmg === undefined && !attack.hits && !attack.getHits;
  }

  // ---------------------------------------------------------------
  // AI -- picks best action. When AI is off for a team, returns a
  // Promise that resolves when submitPlayerChoice() is called.
  // ---------------------------------------------------------------

  async pickAction(entity) {
    const isPlayer = this.isPlayerTeam(entity);
    const useAI    = isPlayer ? this.playerAI : this.enemyAI;

    if (!useAI) {
      const available = this.getAvailableActions(entity);
      const hasAny = available.basicAttacks.length > 0
        || available.skills.length > 0
        || available.special !== null;

      // No valid actions (e.g. Fear + Silenced) -- skip without waiting
      if (!hasAny) return null;

      // Check at least one action has a reachable target or is a utility move
      const enemies = this.aliveIn(this.getEnemyTeam(entity));
      const allActions = [
        ...available.basicAttacks,
        ...available.skills,
        ...(available.special ? [available.special] : []),
      ];
      const anyReachable = allActions.some(a =>
        this.isUtilityMove(a) || getReachableTargets(entity, a, enemies, this.aliveIn(this.getTeam(entity))).length > 0
      );
      if (!anyReachable) return null;

      // Emit event so UI knows to show action panel
      this.eventBus.emit("on_awaiting_input", {
        entity,
        availableActions: available,
        reachableTargets: this.getReachableTargetsForAll(entity),
      });
      // Wait for player to call submitPlayerChoice()
      return new Promise(resolve => { this._inputResolve = resolve; });
    }

    return this.aiPickAction(entity);
  }

  // ---------------------------------------------------------------
  // Expose available actions and reachable targets for UI
  // ---------------------------------------------------------------

  getAvailableActions(entity) {
    const isSilenced = entity.hasStatus("Silenced");
    const isFeared   = entity.hasStatus("Fear");
    const actions = {
      basicAttacks: isFeared ? [] : entity.basicAttacks.filter(a => (a.currentCd ?? 0) === 0),
      skills: isSilenced ? [] : (entity.skills ?? []).filter(s => (s.currentCd ?? 0) === 0),
      special: (
        !isSilenced &&
        entity.specialReady &&
        entity.special &&
        (entity.special.currentCd ?? 0) === 0
      ) ? entity.special : null,
    };
    return actions;
  }

  getReachableTargetsForAll(entity) {
    const enemies = this.aliveIn(this.getEnemyTeam(entity));
    const allies  = this.aliveIn(this.getTeam(entity));
    const { basicAttacks, skills, special } = this.getAvailableActions(entity);
    const allActions = [
      ...basicAttacks,
      ...skills,
      ...(special ? [special] : []),
    ];
    const map = new Map();
    for (const action of allActions) {
      if (this.isUtilityMove(action)) {
        map.set(action.name, allies);
      } else {
        map.set(action.name, getReachableTargets(entity, action, enemies, allies));
      }
    }
    return map;
  }

  // ---------------------------------------------------------------
  // AI logic (separated so it can be called directly for AI teams)
  // ---------------------------------------------------------------

  aiPickAction(entity) {
    const enemies = this.aliveIn(this.getEnemyTeam(entity));
    const allies  = this.aliveIn(this.getTeam(entity));
    if (enemies.length === 0 && allies.length === 0) return null;

    const isSilenced = entity.hasStatus("Silenced");
    const isFeared   = entity.hasStatus("Fear");

    // Priority 1: Special
    if (!isSilenced && entity.specialReady && entity.special && (entity.special.currentCd ?? 0) === 0) {
      const special = entity.special;
      if (this.isUtilityMove(special)) return { action: special, target: null };
      if (enemies.length > 0) {
        const target = selectPrimaryTarget(entity, special, enemies) ?? enemies[0];
        return { action: special, target };
      }
    }

    const available = [
      ...(isFeared ? [] : entity.basicAttacks),
      ...(isSilenced ? [] : (entity.skills ?? []).filter(s => (s.currentCd ?? 0) === 0)),
    ];

    if (available.length === 0) return null;

    const utilityMoves = available.filter(a => this.isUtilityMove(a));
    const damageMoves  = available.filter(a => !this.isUtilityMove(a));

    const allAllies    = this.getTeam(entity);
    const hasDead      = allAllies.some(a => !a.alive);
    const needsHealing = allies.some(a => a.currentHp < a.maxHp * 0.5);

    if (hasDead && utilityMoves.some(a => a.onHit)) {
      return { action: utilityMoves.find(a => a.onHit), target: null };
    }
    if (needsHealing && utilityMoves.some(a => a.healAllies || a.inflictAllies?.some(i => i.status === "Healing"))) {
      return { action: utilityMoves.find(a => a.healAllies || a.inflictAllies?.some(i => i.status === "Healing")), target: null };
    }
    if (damageMoves.length === 0 && utilityMoves.length > 0) {
      return { action: utilityMoves[0], target: null };
    }

    if (enemies.length === 0) return null;

    const actionReachable = damageMoves.map(action => ({
      action, reachable: getReachableTargets(entity, action, enemies, allies),
    })).filter(p => p.reachable.length > 0);

    for (const action of utilityMoves) {
      if (enemies[0]) actionReachable.push({ action, reachable: [enemies[0]] });
    }

    if (actionReachable.length === 0) return null;

    const allReachable = actionReachable.flatMap(p => p.reachable);
    const lowestHp = allReachable.reduce((lowest, t) =>
      t.currentHp < lowest.currentHp ? t : lowest
    );

    const canReachLowest = actionReachable.filter(p => p.reachable.includes(lowestHp));
    const pick = (
      canReachLowest.find(p => entity.skills?.includes(p.action)) ??
      canReachLowest[0]
    );

    return { action: pick.action, target: this.isUtilityMove(pick.action) ? null : lowestHp };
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



// Add this helper method to TurnEngine:
applyActionCosts(entity, action) {
  entity._lastActionType = entity.skills?.includes(action) ? "skill"
    : action === entity.special ? "special"
    : "basic";

  if (entity.basicAttacks?.includes(action) && action.cooldown) {
    action.currentCd = action.cooldown + 1;
  }

  if (entity.skills?.includes(action)) {
    if (action.cooldown) action.currentCd = action.cooldown + 1;
    action.hasBeenUsed = true;
    this.eventBus.emit("on_skill_used", { entity, skill: action });
  }

  if (entity.special && action === entity.special) {
    if (entity.special.cooldown) {
      entity.special.currentCd = entity.special.cooldown + 1;
      this.print(`  [CD] ${entity.name}: ${entity.special.name} on cooldown for ${entity.special.cooldown} turns`);
    }
    this.triggerSystem.resetAfterUse(entity);
  }
}

  // ---------------------------------------------------------------
  // Main loop -- async to support player input
  // ---------------------------------------------------------------

  async run(maxTurns = 50) {
    this.print(`\n=== BATTLE START ===`);
    this.print(`${this.teams.player.map(e => e.name).join(", ")} vs ${this.teams.enemy.map(e => e.name).join(", ")}\n`);
    this.eventBus.emit("on_battle_start", {
      playerTeam: this.teams.player,
      enemyTeam:  this.teams.enemy,
    });

    while (this.globalTurn < maxTurns) {
      this.globalTurn++;
      this.gameState.globalTurn = this.globalTurn;
      this.print(`--- Global Turn ${this.globalTurn} ---`);
      this.eventBus.emit("on_turn_start_global", { turn: this.globalTurn });

      const turnOrder = this.buildTurnOrder();
      this.eventBus.emit("on_turn_order", { order: turnOrder });

      for (const entity of turnOrder) {
        if (!this.isAlive(entity)) continue;

        const winner = this.checkWin();
        if (winner) return this.endBattle(winner);

        this.printStatuses();

        if (entity.hasStatus("Stun") || entity.hasStatus("Freeze")) {
          const reason = entity.hasStatus("Stun") ? "stunned" : "frozen";
          this.print(`${entity.name} is ${reason} and skips their turn.`);
          this.eventBus.emit("on_turn_skipped", { entity, reason });
          continue;
        }

        this.eventBus.emit("on_entity_turn_start", { entity });
        this.gameState.currentActor = entity;

        const picked = await this.pickAction(entity);

        if (!picked) {
          this.print(`${entity.name} cannot act!`);
          continue;
        }

        const { action, target: pickedTarget } = picked;

        if (entity.hasStatus("Blind")) {
          const missChance = entity.getStatus("Blind").stacks * 10;
          if (Math.random() * 100 < missChance) {
            this.print(`${entity.name} misses! (Blind)`);
            this.gameState.totalActions = (this.gameState.totalActions ?? 0) + 1;
            this.eventBus.emit("on_action_taken", { entity, action });
            continue;
          }
        }

        await this.executeAction(entity, action, pickedTarget);
        this.applyActionCosts(entity, action);


        if (
          entity.hasStatus("Follow-up") &&
          this.isAlive(entity) &&
          entity.basicAttacks.includes(action)
        ) {
          for (let f = 0; entity.hasStatus("Follow-up") && f < 3; f++){
            this.print(`  ${entity.name} follows up! (Follow-up)`);
            const followUp = entity.basicAttacks[0];
            if (followUp) {
              const followEnemies = this.aliveIn(this.getEnemyTeam(entity));
              const followTarget = selectPrimaryTarget(entity, followUp, followEnemies.length > 0 ? followEnemies : this.aliveIn(this.getEnemyTeam(entity)));
              if (followTarget) await this.executeAction(entity, followUp, followTarget);
              tryReduceStacks(entity,"Follow-up", 1, "condition", this.gameState);
            }
          }
        }
  
        if (entity.hasStatus("Haste") && this.isAlive(entity)) {
          this.print(`  ${entity.name} acts again! (Haste)`);
          tryReduceStacks(entity, "Haste", 1, "condition", this.gameState);
          const hastePicked = await this.pickAction(entity);
          if (hastePicked) {
            await this.executeAction(entity, hastePicked.action, hastePicked.target);
            this.applyActionCosts(entity, hastePicked.action);  
            this.gameState.totalActions = (this.gameState.totalActions ?? 0) + 1;
            this.eventBus.emit("on_action_taken", { entity, action: hastePicked.action });
          }
        }
        this.gameState.totalActions = (this.gameState.totalActions ?? 0) + 1;
        this.eventBus.emit("on_action_taken", { entity, action });
        this.eventBus.emit("on_entity_turn_end", { entity });
      }

      this.print(`\n[End of Turn ${this.globalTurn}]`);
      this.printState();
      for (const entity of this.allEntities()) {
        if (!this.isAlive(entity)) continue;

        if (!entity.hasStatus("Tired")) {

          for (const attack of entity.basicAttacks ?? []) {
            if ((attack.currentCd ?? 0) > 0) {
              attack.currentCd--;
              if (attack.currentCd === 0) {
                this.print(`  [CD] ${entity.name}: ${attack.name} is ready!`);
              }
            }
          }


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
          
          if (entity.special?.currentCd > 0) {
            entity.special.currentCd--;
            if (entity.special.currentCd === 0) {
              this.print(`  [CD] ${entity.name}: ${entity.special.name} is ready!`);
            }
          }
        }

        processTurnEnd(entity, this.gameState);
      }

      this.gameState.fieldEffects = this.gameState.fieldEffects.filter(effect => {
        effect.onTurnEnd?.(this.gameState);
        if (effect.duration !== undefined) {
          effect.duration--;
          if (effect.duration <= 0) {
            this.print(`  [FIELD] ${effect.name ?? "Field effect"} expired.`);
            return false;
          }
        }
        return true;
      });
      // this.teams.player = this.teams.player.filter(e => e.alive || !e._isSummon);
      // this.teams.enemy  = this.teams.enemy.filter(e => e.alive  || !e._isSummon);

      this.teams.player = this.teams.player.filter(e => {
        const remove = !e.alive && e._isSummon;
        if (remove) console.log(`[CLEANUP] Removing dead summon: ${e.name}`);
        return !remove;
      });
      this.teams.enemy = this.teams.enemy.filter(e => {
        const remove = !e.alive && e._isSummon;
        if (remove) console.log(`[CLEANUP] Removing dead summon: ${e.name}`);
        return !remove;
      });

      this.printStatuses();
      this.eventBus.emit("on_end_of_turn", {
        turn: this.globalTurn,
        playerTeam: this.teams.player,
        enemyTeam:  this.teams.enemy,
      });

      const winner = this.checkWin();
      if (winner) return this.endBattle(winner);

      this.print("");
    }

    return this.endBattle("draw");
  }
}