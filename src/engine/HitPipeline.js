// src/engine/HitPipeline.js

// Each effect registers one or more hooks into these phases:
//
// "pre_hit"    — can cancel/redirect the hit (Barrier, Nimble, Dodge)
// "on_hit"     — can modify damage (Staggered, Vulnerable, Flash Power)
// "post_hit"   — react after damage lands (Counter, Hot Spot, status removal)

export class HitPipeline {
  constructor() {
    this.hooks = {
      pre_hit:  [],
      on_hit:   [],
      post_hit: [],
    };
  }

  // Register a hook from any source (status, passive, field effect, etc.)
  register(phase, id, handler) {
    this.hooks[phase].push({ id, handler });
  }

  unregister(id) {
    for (const phase of Object.values(this.hooks)) {
      const i = phase.findIndex(h => h.id === id);
      if (i !== -1) phase.splice(i, 1);
    }
  }

  run(phase, context) {
    for (const { handler } of this.hooks[phase]) {
      handler(context);
      if (context.cancelled) return; // pre_hit cancels stop the chain
    }
  }
}