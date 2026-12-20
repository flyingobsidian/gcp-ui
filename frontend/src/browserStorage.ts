// browserStorage returns localStorage, or null where it is unavailable (e.g.
// blocked by browser settings); callers then keep state in memory only.
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
