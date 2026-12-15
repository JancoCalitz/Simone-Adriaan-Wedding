// Saved values survive a page reload. Some private-browsing modes block
// localStorage, so values are also kept in memory.
const memory = new Map();

export function load(key) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? "";
  } catch {
    return memory.get(key) ?? "";
  }
}

export function save(key, value) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // The in-memory copy is enough for this visit.
  }
}
