// Minimal AsyncLocalStorage for the browser. Baileys uses it to scope signal-key
// transactions. Browsers have no async context propagation, so the store stays set for the
// whole async run. Overlapping work may join the open transaction; its writes are still
// committed when that transaction ends, which is acceptable for a single-user tab.
export class AsyncLocalStorage {
  #store = undefined;

  getStore() {
    return this.#store;
  }

  run(store, fn, ...args) {
    const previous = this.#store;
    this.#store = store;
    const restore = () => {
      if (this.#store === store) this.#store = previous;
    };
    try {
      const result = fn(...args);
      if (result && typeof result.then === 'function') return result.finally(restore);
      restore();
      return result;
    } catch (err) {
      restore();
      throw err;
    }
  }

  enterWith(store) {
    this.#store = store;
  }

  disable() {
    this.#store = undefined;
  }
}
export default { AsyncLocalStorage };
