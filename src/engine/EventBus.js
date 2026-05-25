export class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  // Register a handler for an event
  // id lets us unregister it later (e.g. when character dies)
  on(event, id, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push({ id, handler });
  }

  off(id) {
    for (const [event, handlers] of this.listeners) {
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