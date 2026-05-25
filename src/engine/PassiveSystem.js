export class PassiveSystem {
  constructor() {
    // event -> list of { character, handler }
    this.listeners = new Map();
  }

  // Called once when a character enters battle
  register(character) {
    const def = passiveRegistry[character.passive];
    if (!def) return;

    for (const [event, handler] of Object.entries(def.hooks)) {
      if (!this.listeners.has(event)) {
        this.listeners.set(event, []);
      }
      this.listeners.get(event).push({ character, handler });
    }
  }

  fire(event, context) {
    if (!this.listeners.has(event)) return;

    for (const { character, handler } of this.listeners.get(event)) {
      if (!character.alive) continue;
      handler(character, context);
    }
  }
}

export const passiveRegistry = {

  // Immune to Tired and Weak. Gain +5% STR whenever any status is applied.
  "willful_power": {
    hooks: {
      "on_status_applied": (self, { target, statusName }) => {
        // immunity handled in StatusSystem, passive just does the stat gain
        self.buffs.str += 0.05;
      }
    },
    immunities: ["Tired", "Weak"],  // StatusSystem checks this before applying
  },

  // Gain Lucky (1) when you take or deal a hit > 40% max HP
  "high_roller": {
    hooks: {
      "on_damage_taken": (self, { damage }) => {
        if (damage > self.maxHp * 0.4) {
          applyStatus(self, "Lucky", 1);
        }
      },
      "on_damage_dealt": (self, { damage, target }) => {
        if (damage > self.maxHp * 0.4) {
          applyStatus(self, "Lucky", 1);
        }
      }
    }
  },

  // Loses +1 Negative Status stacks per turn, +1 turn debuff decay
  "natural_cure": {
    hooks: {
      "on_turn_end": (self, { }) => {
        // remove 1 stack from one negative status
        for (const [name, data] of self.statuses) {
          const def = statusRegistry[name];
          if (def?.type === "negative") {
            tryReduceStacks(self, name, 1, "passive");
            break;
          }
        }
        // +1 decay on all debuffs is handled by passing extra decay
        // into the global decay loop via a flag
        self.extraDebuffDecay = (self.extraDebuffDecay ?? 0) + 1;
      }
    }
  },

  // INT increases when RES increases
  "magituned": {
    hooks: {
      "on_stat_changed": (self, { stat, newValue, oldValue }) => {
        if (stat === "res") {
          const delta = newValue - oldValue;
          self.buffs.int = (self.buffs.int ?? 0) + (delta / self.baseStats.res);
        }
      }
    }
  },

  // Attackers dealing Contact damage get Burning (2)
  "hot_spot": {
    hooks: {
      "on_hit_with_contact": (self, { attacker }) => {
        applyStatus(attacker, "Burning", 2);
      }
    }
  },

  // Not taking damage in a turn gives next attack 2x base DMG
  "tranquility": {
    hooks: {
      "on_not_hit_this_turn": (self, { }) => {
        self.tempModifiers.push({
          id: "tranquility_bonus",
          baseDmgMultiplier: 2,
          consumeOnUse: true,  // damage.js checks and removes this after 1 hit
        });
      }
    }
  },

  // All ally Nature DMG +20% (outgoing modifier, fires for allies)
  "dendrophile": {
    hooks: {
      "on_ally_damage_dealt": (self, { attacker, attack, context }) => {
        if (attacker === self) return;  // doesn't affect own attacks
        if (attack.types.includes("Nature")) {
          context.extraMultiplier = (context.extraMultiplier ?? 1) * 1.2;
        }
      }
    }
  },

  // Damage to same enemy in same turn +50%
  "entangling_forest": {
    hooks: {
      "on_damage_dealt": (self, { target, context }) => {
        if (!self._entanglingTargets) self._entanglingTargets = new Map();
        const hits = self._entanglingTargets.get(target.name) ?? 0;
        if (hits > 0) {
          context.extraMultiplier = (context.extraMultiplier ?? 1) * 1.5;
        }
        self._entanglingTargets.set(target.name, hits + 1);
      },
      "on_turn_end": (self, { }) => {
        self._entanglingTargets = new Map();  // reset each turn
      }
    }
  },

  // Perma +2.5 CR% for every non-crit hit
  "bullseye": {
    hooks: {
      "on_no_crit_landed": (self, { }) => {
        self.crit.rate += 2.5;
      }
    }
  },

  // Enemies with Burning deal 20% less damage (outgoing modifier on attacker)
  "burning_anguish": {
    hooks: {
      "on_damage_dealt": (self, { attacker, context }) => {
        // this passive is on Pyro, fires when an enemy deals damage
        // actually this should be on_enemy_damage_dealt
      }
    }
    // better handled as a global outgoing modifier check in damage.js:
    // if attacker.hasStatus("Burning"), apply 0.8x from the owner's passive
  },

  // Take -1 stacks of status (handled in StatusSystem, not hooks)
  "vow_of_purity": {
    onStatusApplied: (stacks) => Math.max(0, stacks - 1),
  },

  // Hot Iron: allies cannot have STR/CON debuffed (checked in buff system)
  "hot_iron": {
    protectsAllies: ["str", "con"],  // BuffSystem checks if any ally has this
  },
}