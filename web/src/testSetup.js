import "@testing-library/jest-dom/vitest";

// The Real-or-mock modal remembers a dismissal in sessionStorage for the browser session: start every test with a fresh session.
afterEach(() => { try { window.sessionStorage.clear(); } catch { /* blocked */ } });

// Some Node versions expose a half-working global localStorage that shadows jsdom's; use a plain in-memory one.
if (typeof globalThis.localStorage?.clear !== "function") {
  const store = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear() },
  });
}
