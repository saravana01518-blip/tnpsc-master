/**
 * Failed-login throttling, in memory.
 *
 * Without it the login endpoint answered an unlimited stream of password
 * guesses. Two budgets apply, both over a sliding window:
 *
 *   per account   MAX_PER_ID failures   -- stops guessing one learner's password
 *   per address   MAX_PER_IP failures   -- stops one client spraying many accounts
 *
 * A successful login clears that account's count. State lives in this process
 * only, so it resets on restart and is not shared between instances; that is
 * enough for a single API server, and the place to swap in a shared store if
 * the API is ever scaled out.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_ID = 8;
const MAX_PER_IP = 40;

const failures = new Map(); // key -> timestamps of failures inside the window

function recent(key, now) {
  const list = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length) failures.set(key, list);
  else failures.delete(key);
  return list;
}

/** Minutes until the caller may try again, or 0 when they may try now. */
export function loginBlockedFor(ip, identifier, now = Date.now()) {
  const byId = recent(`id:${identifier}`, now);
  const byIp = recent(`ip:${ip}`, now);
  const blocked =
    (byId.length >= MAX_PER_ID && byId) || (byIp.length >= MAX_PER_IP && byIp) || null;
  if (!blocked) return 0;
  return Math.max(1, Math.ceil((blocked[0] + WINDOW_MS - now) / 60000));
}

export function recordLoginFailure(ip, identifier, now = Date.now()) {
  for (const key of [`id:${identifier}`, `ip:${ip}`]) failures.set(key, [...recent(key, now), now]);
}

export function clearLoginFailures(identifier) {
  failures.delete(`id:${identifier}`);
}

/** For tests. */
export function resetLoginLimits() {
  failures.clear();
}
