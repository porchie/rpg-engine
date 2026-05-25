// src/engine/EventBus.js

export class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, id, handler) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push({ id, handler });
  }

  off(id) {
    for (const handlers of this.listeners.values()) {
      const i = handlers.findIndex(h => h.id === id);
      if (i !== -1) handlers.splice(i, 1);
    }
  }

  emit(event, context) {
    if (!this.listeners.has(event)) return;
    for (const { handler } of this.listeners.get(event)) {
      handler(context);
    }
  }
}