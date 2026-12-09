import { expect, it } from "vitest";
import { isHanPathCache } from "../../src/db/cacheOwnership";

const version = "fedcba987654321001234567";
it.each([
  "hanpath-curriculum-data", "hanpath-offline-packs", "hanpath-visual-assets",
  "hanpath-visual-assets-v1", "hanpath-fonts",
  "hanpath-optin-v3-" + version, "hanpath-data-runtime-" + version,
])("recognizes owned cache %s", name => expect(isHanPathCache(name)).toBe(true));

it.each([
  "workbox-precache-v2-https://example.org/", "other-hanpath-fonts", "hanpath-fonts-extra",
  "hanpath-data-runtime-", "hanpath-optin-v3-not-a-hash", "hanpath-data-runtime-" + version + "0",
])("preserves unproven cache %s", name => expect(isHanPathCache(name)).toBe(false));
