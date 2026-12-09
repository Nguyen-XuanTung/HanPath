const knownNames = new Set([
  "hanpath-curriculum-data", "hanpath-offline-packs", "hanpath-visual-assets",
  "hanpath-visual-assets-v1", "hanpath-fonts",
]);

/** CacheStorage is shared across the origin. Generic Workbox names are not proof of ownership. */
export function isHanPathCache(name: string): boolean {
  return knownNames.has(name) || /^(?:hanpath-optin-v3-|hanpath-data-runtime-)[a-f0-9]{24}$/.test(name);
}
