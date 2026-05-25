// src/engine/Registry.js

/**
 * Central registration handler.
 * Any entity (character, status, passive, field effect) declares its hooks here.
 * Systems (pipeline, eventBus, future systems) are all registered through one call.
 * 
 * Hook types:
 *   hitHooks    — pipeline hooks (pre_hit, on_hit, post_hit). Ordered, cancellable.
 *   eventHooks  — eventBus hooks. Broadcast reactions, unordered.
 * 
 * Future systems just add a new hook type key and handle it here.
 */

export function registerEntity(entity, systems, gameState) {
  const { pipeline, eventBus } = systems;

  // Register all current statuses
  for (const [statusName] of entity.statuses) {
    registerHooks(statusName, entity, systems, gameState);
  }

  // Register passive
  const passiveName = entity.passive?.name ?? entity.passive;
  if (passiveName) {
    registerHooks(passiveName, entity, systems, gameState, "passive");
  }
}

export function unregisterEntity(entity, systems) {
  const { pipeline, eventBus } = systems;

  for (const [statusName] of entity.statuses) {
    unregisterHooks(statusName, entity, systems);
  }

  const passiveName = entity.passive?.name ?? entity.passive;
  if (passiveName) {
    unregisterHooks(passiveName, entity, systems);
  }
}

// Register a single named effect (status or passive) for one entity
export function registerHooks(effectName, entity, systems, gameState, kind = "status") {
  const { pipeline, eventBus } = systems;
  const def = kind === "passive"
    ? passiveRegistry[effectName]
    : statusRegistry[effectName];

  if (!def) return;

  const id = makeId(effectName, entity.name);

  // --- Pipeline hooks ---
  for (const [phase, handler] of Object.entries(def.hitHooks ?? {})) {
    pipeline.register(phase, id, (ctx) => {
      handler(ctx, entity, gameState);
    });
  }

  // --- EventBus hooks ---
  for (const [event, handler] of Object.entries(def.eventHooks ?? {})) {
    eventBus.on(event, id, (ctx) => {
      handler(ctx, entity, gameState);
    });
  }

  // --- Future systems go here ---
  // e.g. for a TurnOrderSystem:
  // for (const [hook, handler] of Object.entries(def.turnHooks ?? {})) {
  //   systems.turnOrder.on(hook, id, (ctx) => handler(ctx, entity, gameState));
  // }
}

export function unregisterHooks(effectName, entity, systems) {
  const id = makeId(effectName, entity.name);
  systems.pipeline.unregister(id);
  systems.eventBus.off(id);
  // future systems: systems.turnOrder.off(id), etc.
}

function makeId(effectName, entityName) {
  return `${effectName}_${entityName}`;
}