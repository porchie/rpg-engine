// src/engine/Registry.js
//
// Central registration handler. Any entity (character, status, passive, field effect)
// declares its hooks here. All systems are wired through one call.
//
// Hook types:
//   hitHooks   -- HitPipeline hooks (pre_hit, on_hit, post_hit). Ordered, cancellable.
//   eventHooks -- EventBus hooks. Broadcast reactions, unordered, no cancellation.
//
// To add a future system, add its hook type key here and handle it in
// registerHooks / unregisterHooks. Nothing else needs to change.

import { statusRegistry } from "./StatusSystem.js";
import { passiveRegistry } from "./PassiveRegistry.js";

function makeId(effectName, entityName, uid) {
  return `${effectName}__${entityName}_${uid}`;
}


// Register a single named effect (status or passive) for one entity into all systems
export function registerHooks(effectName, entity, systems, gameState, kind = "status") {
  const def = kind === "passive"
    ? passiveRegistry[effectName]
    : statusRegistry[effectName];

  if (!def) return;

  const id = makeId(effectName, entity.name, entity._uid);
  const { pipeline, eventBus } = systems;

  for (const [phase, fn] of Object.entries(def.hitHooks ?? {})) {
    pipeline.register(phase, id, suppressible(entity, (ctx) => fn(ctx, entity, gameState)));
  }

  for (const [event, fn] of Object.entries(def.eventHooks ?? {})) {
    eventBus.on(event, id, suppressible(entity, (ctx) => fn(ctx, entity, gameState)));
  }

  // Future systems: add new hook types here
  // e.g. for a TurnOrderSystem:
  // for (const [hook, handler] of Object.entries(def.turnHooks ?? {})) {
  //   systems.turnOrder.on(hook, id, (ctx) => handler(ctx, entity, gameState));
  // }
}

// Unregister all hooks for a named effect on one entity from all systems
export function unregisterHooks(effectName, entity, systems) {
  const id = makeId(effectName, entity.name, entity._uid);
  systems.pipeline.unregister(id);
  systems.eventBus.off(id);
  // Future systems: systems.turnOrder.off(id), etc.
}

// Register everything for an entity at battle start
export function registerEntity(entity, systems, gameState) {
  // All current statuses (usually none at battle start, but handles pre-applied ones)
  for (const [statusName] of entity.statuses) {
    registerHooks(statusName, entity, systems, gameState, "status");
  }

  // Passive
  const passiveName = entity.passive?.name ?? entity.passive;
  if (passiveName) {
    registerHooks(passiveName, entity, systems, gameState, "passive");
  }
}

// Unregister everything for an entity (on KO or swap-out)
export function unregisterEntity(entity, systems) {
  for (const [statusName] of entity.statuses) {
    unregisterHooks(statusName, entity, systems);
  }

  const passiveName = entity.passive?.name ?? entity.passive;
  if (passiveName) {
    unregisterHooks(passiveName, entity, systems);
  }
}

function suppressible(entity, fn) {
  return (ctx, ...args) => {
    if (entity.hasStatus("Suppressed")) return;
    return fn(ctx, ...args);
  };
}