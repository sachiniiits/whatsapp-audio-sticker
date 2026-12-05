// Node-isms Baileys relies on at runtime. Import this before anything that loads Baileys.

// Node timers return objects with unref()/ref(). Wrap browser timer ids in a Number object
// that has those methods; clearTimeout/clearInterval still accept it (it converts to the id).
for (const name of ['setTimeout', 'setInterval']) {
  const original = globalThis[name].bind(globalThis);
  globalThis[name] = (...args) => {
    const id = new Number(original(...args));
    id.unref = () => id;
    id.ref = () => id;
    id.hasRef = () => true;
    id.refresh = () => id;
    return id;
  };
}
