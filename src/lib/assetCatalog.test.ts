import { describe, expect, it } from "vitest";
import {
  ASSET_CATEGORIES,
  CURATED_ASSETS,
  filterCuratedAssets,
  findCuratedAssetById
} from "./assetCatalog";

describe("assetCatalog", () => {
  it("provides CC0-1.0 GLB assets across every declared category with traceable metadata", () => {
    const categories = new Set(CURATED_ASSETS.map((a) => a.category));
    const ids = new Set(CURATED_ASSETS.map((a) => a.id));
    expect(ids.size).toBe(CURATED_ASSETS.length);

    for (const cat of ASSET_CATEGORIES) {
      if (cat !== "All") {
        expect(categories.has(cat)).toBe(true);
      }
    }

    for (const asset of CURATED_ASSETS) {
      expect(asset.format).toBe("glb");
      expect(asset.license).toBe("CC0-1.0");
      expect(asset.modelUrl).toMatch(/^\/assets\/models\/[a-z0-9-]+\.glb$/);
      expect(asset.attribution.length).toBeGreaterThan(5);
      expect(asset.source.length).toBeGreaterThan(5);
    }
  });

  it("filters curated assets by search query and category", () => {
    expect(filterCuratedAssets("", "All")).toHaveLength(CURATED_ASSETS.length);
    expect(filterCuratedAssets("", "Furniture")).toHaveLength(2);
    expect(filterCuratedAssets("lamp", "All").map((a) => a.id)).toEqual(["asset-floor-lamp"]);
    expect(filterCuratedAssets("lamp", "Furniture")).toHaveLength(0);
    expect(findCuratedAssetById("asset-potted-plant")?.category).toBe("Nature");
  });
});
