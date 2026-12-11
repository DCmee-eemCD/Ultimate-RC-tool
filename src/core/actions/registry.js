// Decoupled action and hook registry so features never import each other directly.
const actions = new Map();
const hooks = new Map();

export function registerAction(name, fn) {
  actions.set(name, fn);
}

export function hasAction(name) {
  return actions.has(name);
}

export function runAction(name, ...args) {
  const fn = actions.get(name);
  return fn ? fn(...args) : undefined;
}

export function registerHook(name, fn) {
  if (!hooks.has(name)) hooks.set(name, []);
  hooks.get(name).push(fn);
}

export function runHook(name, ...args) {
  const list = hooks.get(name);
  if (!list) return [];
  return list.map(fn => fn(...args));
}
