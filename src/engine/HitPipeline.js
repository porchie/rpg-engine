// src/engine/HitPipeline.js
//
// Phases:
//   pre_hit  -- cancel or redirect the hit (Barrier, Nimble)
//   on_hit   -- modify damage or crit before calculation (Staggered, Flash Power)
//   post_hit -- react after damage lands (Counter, Hot Spot, elemental removals)

export class HitPipeline {
  constructor() {
    this.hooks = { pre_hit: [], on_hit: [], post_hit: [] };
  }

  register(phase, id, handler) {
    this.hooks[phase].push({ id, handler });
  }

  unregister(id) {
    for (const phase of Object.values(this.hooks)) {
      const i = phase.findIndex(h => h.id === id);
      if (i !== -1) phase.splice(i, 1);
    }
  }

  run(phase, ctx) {
    for (const { handler } of this.hooks[phase]) {
      handler(ctx);
      if (ctx.cancelled) return;
    }
  }
}