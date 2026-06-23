// src/engine/TriggerSystem.js
//
// Each trigger type declares:
//   init(entity, trigger, state)    -- runs at registration, sets up state
//   eventHooks: { eventName: fn }   -- fn returns true when trigger fires
//   reset(entity, state, trigger)   -- called after special is used
//
// Adding a new trigger type = add an entry here. Nothing else changes.

export const triggerRegistry = {

  // Always available -- Druid's Overgrown, Atlassy's Rebirth
  "none": {
    init: (entity) => { entity.specialReady = true; },
    eventHooks: {},
    reset: (entity) => { entity.specialReady = true; } // stays permanently ready
  },

  // Swordsman: HP drops below threshold
  "hp_below": {
    init: () => {},
    eventHooks: {
      "on_damage_taken": (entity, ctx, state, trigger) => {
        if (ctx.target !== entity) return false;
        return entity.currentHp / entity.maxHp < trigger.threshold;
      }
    }
  },

  // Rogue: land N crits in a row (resets on non-crit)
  "consecutive_crits": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_damage_dealt": (entity, ctx, state, trigger) => {
        if (ctx.attacker !== entity) return false;
        if (ctx.isCrit) state.count++;
        else            state.count = 0;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Archer: land N crits total in the battle
  "total_crits": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_damage_dealt": (entity, ctx, state, trigger) => {
        if (ctx.attacker !== entity) return false;
        if (ctx.isCrit) state.count++;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Elf: N instances of damage dealt to the player's team
  "team_damage_instances": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_damage_taken": (entity, ctx, state, trigger, gameState) => {
        // getAlliesAll includes dead allies -- damage to a just-KO'd ally still counts
        const allies = gameState.getAlliesAll?.(entity) ?? gameState.getAllies(entity);
        if (!allies.includes(ctx.target)) return false;
        state.count++;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Wizard: all skills have been used at least once
  "all_skills_used": {
    init: () => {},
    eventHooks: {
      "on_skill_used": (entity, ctx, state, trigger) => {
        if (ctx.entity !== entity) return false;
        return entity.skills.every(s => s.hasBeenUsed);
      }
    }
  },

  // Paladin: any ally KO'd OR self HP drops below threshold
  "ally_ko_or_self_hp_below": {
    init: () => {},
    eventHooks: {
      "on_ko": (entity, ctx, state, trigger, gameState) => {
        if (ctx.target === entity) return false;
        // getAlliesAll includes dead -- KO'd ally is already dead when event fires
        const allies = gameState.getAlliesAll?.(entity) ?? gameState.getAllies(entity);
        return allies.includes(ctx.target);
      },
      "on_damage_taken": (entity, ctx, state, trigger) => {
        if (ctx.target !== entity) return false;
        return entity.currentHp / entity.maxHp < trigger.threshold;
      }
    }
  },

  // Monk: take more than N hits in a single turn
  "hits_taken_in_turn": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_damage_taken": (entity, ctx, state, trigger) => {
        if (ctx.target !== entity) return false;
        state.count++;
        return state.count > trigger.count;
      },
      "on_turn_end": (entity, ctx, state) => {
        if (ctx.entity !== entity) return false;
        state.count = 0; // reset each global turn
        return false;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Dryad: any ally drops below threshold HP
  "ally_hp_below": {
    init: () => {},
    eventHooks: {
      "on_damage_taken": (entity, ctx, state, trigger, gameState) => {
        if (ctx.target === entity) return false;
        const allies = gameState.getAllies(entity);
        if (!allies.includes(ctx.target)) return false;
        return ctx.target.currentHp / ctx.target.maxHp < trigger.threshold;
      }
    }
  },

  // inflict a total of N stacks of a specific status
  "total_status_stacks_inflicted": {
    init: (entity, trigger, state) => { state.total = 0; },
    eventHooks: {
      "on_status_applied": (entity, ctx, state, trigger) => {
        if (ctx.source !== entity) return false;
        if (trigger.status !== "any" && ctx.statusName !== trigger.status) return false;
        state.total += ctx.stacks;
        console.log(`  [TRIGGER] ${entity.name}: ${state.total}/${trigger.count} ${trigger.status} stacks inflicted`);
        return state.total >= trigger.count;
      }
    },
    reset: (entity, state) => { state.total = 0; }
  },


  "flash_power_gained": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_status_applied": (entity, ctx, state, trigger) => {
        if (ctx.target !== entity) return false;
        if (ctx.statusName !== "Flash Power") return false;
        state.count += ctx.stacks;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  "total_status_stacks_gained": {
    init: (entity, trigger, state) => {  state.count = 0; },
    eventHooks: {
      "on_status_applied": (entity, ctx, state, trigger) => {
        if (ctx.target !== entity) return false;
        if (ctx.statusName !== trigger.status) return false;
        state.count += ctx.stacks;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Salamander / Voidpest: take total damage >= threshold * maxHp
  "total_damage_taken_percent": {
    init: (entity, trigger, state) => { state.total = 0; },
    eventHooks: {
      "on_damage_taken": (entity, ctx, state, trigger) => {
        if (ctx.target !== entity) return false;
        state.total += ctx.damage;
        return state.total >= entity.maxHp * trigger.threshold;
      }
    },
    reset: (entity, state) => { state.total = 0; }
  },

  // Duchess: take any damage at all
  "take_any_damage": {
    init: () => {},
    eventHooks: {
      "on_damage_taken": (entity, ctx) => {
        return ctx.target === entity && ctx.damage > 0;
      }
    }
  },

  // Forger: give allies shield N times
  "shield_given_count": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_shield_applied": (entity, ctx, state, trigger) => {
        if (ctx.source !== entity) return false;
        state.count++;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Undine: heal allies for total > threshold * maxHp
  "total_healed_percent": {
    init: (entity, trigger, state) => { state.total = 0; },
    eventHooks: {
      "on_heal": (entity, ctx, state, trigger) => {
        if (ctx.source !== entity) return false;
        state.total += ctx.amount;
        return state.total >= entity.maxHp * trigger.threshold;
      }
    },
    reset: (entity, state) => { state.total = 0; }
  },
  
  "total_heal_events": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_heal": (entity, ctx, state, trigger, gameState) => {
        const t = trigger.target ?? "self";
        if (t === "self" && ctx.target !== entity) return false;
        if (t === "allies") {
          const allies = gameState.getAlliesAll?.(entity) ?? [];
          if (!allies.includes(ctx.target)) return false;
        }
        state.count++;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },
  // Spotter: allied team total crits over N
  "team_total_crits": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_damage_dealt": (entity, ctx, state, trigger, gameState) => {
        const allies = gameState.getAllies(entity);
        if (!allies.includes(ctx.attacker)) return false;
        if (ctx.isCrit) state.count++;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Scout: total global actions taken over N
  "total_actions_global": {
    init: () => {},
    eventHooks: {
      "on_action_taken": (entity, ctx, state, trigger, gameState) => {
        return (gameState.totalActions ?? 0) >= trigger.count;
      }
    }
  },

  // Symbiote: shield applied to self totals over threshold * maxHp
  "shield_applied_to_self_percent": {
    init: (entity, trigger, state) => { state.total = 0; },
    eventHooks: {
      "on_shield_applied": (entity, ctx, state, trigger) => {
        if (ctx.target !== entity) return false;
        state.total += ctx.amount;
        return state.total >= entity.maxHp * trigger.threshold;
      }
    },
    reset: (entity, state) => { state.total = 0; }
  },

  // Robot: gain N stacks of Flash Power total
  "flash_power_gained": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_status_applied": (entity, ctx, state, trigger) => {
        if (ctx.target !== entity) return false;
        if (ctx.statusName !== "Flash Power") return false;
        state.count += ctx.stacks;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Voidcreep: make N observations
  "observations": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_observation": (entity, ctx, state, trigger) => {
        if (ctx.entity !== entity) return false;
        state.count++;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  // Voidreaver: get N kills within M turns
  "kills_in_turns": {
    init: (entity, trigger, state) => { state.killTurns = []; },
    eventHooks: {
      "on_ko": (entity, ctx, state, trigger, gameState) => {
        if (ctx.attacker !== entity) return false;
        const turn = gameState.globalTurn;
        state.killTurns.push(turn);
        state.killTurns = state.killTurns.filter(t => turn - t < trigger.turns);
        return state.killTurns.length >= trigger.kills;
      }
    },
    reset: (entity, state) => { state.killTurns = []; }
  },

  // Voidseeker: more than N unique statuses present across enemies
  "unique_statuses_on_enemies": {
    init: () => {},
    eventHooks: {
      "on_status_applied": (entity, ctx, state, trigger, gameState) => {
        const enemies = gameState.getEnemies(entity);
        const unique = new Set(enemies.flatMap(e => [...e.statuses.keys()]));
        return unique.size >= trigger.count;
      }
    }
  },

  // Harbinger: total % chance successes across anyone reaches N
  "chance_successes_total": {
    init: (entity, trigger, state) => { state.count = 0; },
    eventHooks: {
      "on_chance_succeeded": (entity, ctx, state, trigger) => {
        state.count++;
        return state.count >= trigger.count;
      }
    },
    reset: (entity, state) => { state.count = 0; }
  },

  "ally_deaths_in_turns": {
    init: (entity, trigger, state) => { state.deathTurns = []; },
    eventHooks: {
      "on_ko": (entity, ctx, state, trigger, gameState) => {
        const allies = gameState.getAlliesAll?.(entity) ?? [];
        if (!allies.includes(ctx.entity) && ctx.entity !== entity) return false;
        if (ctx.entity === entity) return false; // don't count own death
        const turn = gameState.globalTurn;
        state.deathTurns.push(turn);
        state.deathTurns = state.deathTurns.filter(t => turn - t < trigger.turns);
        return state.deathTurns.length >= trigger.kills;
      }
    },
    reset: (entity, state) => { state.deathTurns = []; }
  },
};

// ---------------------------------------------------------------

export class TriggerSystem {
  constructor(eventBus, gameState) {
    this.eventBus  = eventBus;
    this.gameState = gameState;
    this.states    = new Map(); // entity -> state object
  }

  register(entity) {
    if (!entity.special?.trigger) return;
    const trigger = entity.special.trigger;
    const def     = triggerRegistry[trigger.type];

    if (!def) {
      console.warn(`[TRIGGER] Unknown trigger type: "${trigger.type}" on ${entity.name}`);
      return;
    }

    const state = {};
    def.init?.(entity, trigger, state);
    this.states.set(entity, state);

    // "none" type is always ready -- no events to listen for
    if (trigger.type === "none") return;

    // Wire each event hook
    for (const [event, handler] of Object.entries(def.eventHooks ?? {})) {
      this.eventBus.on(event, `trigger_${event}_${entity.name}_${entity._uid}`, (ctx) => {
        if (entity.specialReady) return;  // already ready, don't re-fire
        if (!entity.alive) return;

        const fired = handler(entity, ctx, state, trigger, this.gameState);
        if (fired) {
          entity.specialReady = true;
          console.log(`  [TRIGGER] ${entity.name}'s special "${entity.special.name}" is ready!`);
        }
      });
    }
  }

  // Call after a special is used -- resets counters and specialReady flag
  resetAfterUse(entity) {
    if (!entity.special?.trigger) return;
    const trigger = entity.special.trigger;
    const def     = triggerRegistry[trigger.type];
    const state   = this.states.get(entity) ?? {};

    def?.reset?.(entity, state, trigger);
    // "none" stays permanently ready, everything else needs re-triggering
    entity.specialReady = trigger.type === "none";
  }

  unregister(entity) {
    if (!entity.special?.trigger) return;
    const trigger = entity.special.trigger;
    const def = triggerRegistry[trigger.type];
    for (const event of Object.keys(def?.eventHooks ?? {})) {
      this.eventBus.off(`trigger_${event}_${entity.name}_${entity._uid}`);
    }
    this.states.delete(entity);
  }
}