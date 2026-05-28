// src/engine/GameState.js
// Shared mutable state passed through all systems.
// Centralizes tracking that multiple systems need to read.

export function makeGameState(overrides = {}) {
  return {
    fieldEffects:  [],   // active field effects (Awaiting Abyss, Overgrown, etc.)
    globalTurn:    0,
    totalActions:  0,
    currentActor:  null,

    // Populated by TurnEngine constructor
    pipeline:      null,
    eventBus:      null,
    systems:       null,
    getEnemies:    null,
    getAllies:      null,

    // Kill tracking for Karmic Strike and Voidreaver trigger
    // { killerName -> [globalTurn, ...] }
    recentKills:   new Map(),

    ...overrides,
  };
}