// Track read requests by the route that initiated them.
const pending = new Map();
const listeners = new Set();
export const currentRoute = () => window.location.pathname + window.location.search;
export function subscribeRequests(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const pendingRequests = route => pending.get(route) || 0;
export function beginRequest(route) {
  pending.set(route, pendingRequests(route) + 1);
  listeners.forEach(fn => fn());
  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    const count = pendingRequests(route) - 1;
    if (count > 0) pending.set(route, count);
    else pending.delete(route);
    listeners.forEach(fn => fn());
  };
}
