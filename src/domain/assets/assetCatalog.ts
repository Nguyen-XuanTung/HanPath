import type { VisualAsset, VisualAssetCategory } from "@domain/schemas";

let cachedAssetsPromise: Promise<VisualAsset[]> | null = null;
let cachedMap: Map<string, VisualAsset> | null = null;

export async function loadVisualAssetManifest(): Promise<VisualAsset[]> {
  if (!cachedAssetsPromise) {
    cachedAssetsPromise = fetch("/data/asset-manifest.json")
      .then((res) => (res.ok ? (res.json() as Promise<VisualAsset[]>) : []))
      .catch(() => [] as VisualAsset[])
      .then((list) => {
        cachedMap = new Map(list.map((a) => [a.id, a]));
        return list;
      });
  }
  return cachedAssetsPromise;
}

export async function getVisualAssetById(id: string): Promise<VisualAsset | null> {
  if (cachedMap?.has(id)) {
    return cachedMap.get(id) ?? null;
  }
  const all = await loadVisualAssetManifest();
  return all.find((a) => a.id === id) ?? null;
}

export async function getVisualAssetsByCategory(
  category: VisualAssetCategory
): Promise<VisualAsset[]> {
  const all = await loadVisualAssetManifest();
  return all.filter((a) => a.category === category);
}
