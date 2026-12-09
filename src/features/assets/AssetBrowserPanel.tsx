import { useMemo, useState } from "react";
import { Box, Check, Layers, Plus, Search, ShieldCheck } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { TextInput } from "../../components/ui/Field";
import { EmptyState } from "../../components/ui/StatePanel";
import { ASSET_CATEGORIES, filterCuratedAssets } from "../../lib/assetCatalog";
import type { AssetCategory, CuratedAsset } from "../../types/studio";

interface AssetBrowserPanelProps {
  compact?: boolean;
  onInsertAsset: (asset: CuratedAsset) => void;
  recentlyInsertedId?: string | null;
  actionLabel?: string;
}

/**
 * Reusable searchable/filterable curated GLB asset catalogue shared between
 * the dedicated Asset Library page and the in-editor Assets drawer.
 */
export function AssetBrowserPanel({
  compact = false,
  onInsertAsset,
  recentlyInsertedId = null,
  actionLabel = "Add to Scene"
}: AssetBrowserPanelProps) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | AssetCategory>("All");

  const filteredAssets = useMemo(
    () => filterCuratedAssets(query, selectedCategory),
    [query, selectedCategory]
  );

  return (
    <div className={compact ? "space-y-3" : "space-y-5"}>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-muted" />
          <TextInput
            aria-label="Search 3D assets"
            placeholder="Search by name, category, or license..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ASSET_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-accent-500/40 bg-accent-500/15 text-accent-400"
                    : "border-surface-700 bg-surface-900 text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {filteredAssets.length === 0 ? (
        <EmptyState
          title="No matching assets"
          description="Try clearing the search query or selecting another category filter."
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setQuery("");
                setSelectedCategory("All");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div
          className={
            compact
              ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
              : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          }
        >
          {filteredAssets.map((asset) => {
            const justInserted = recentlyInsertedId === asset.id;
            return (
              <div
                key={asset.id}
                className="flex flex-col justify-between rounded-xl border border-surface-700 bg-surface-900 p-4 transition-colors hover:border-surface-600"
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="neutral">{asset.category}</Badge>
                      <Badge variant="accent">GLB</Badge>
                    </div>
                    <Badge variant="success">{asset.license}</Badge>
                  </div>

                  <div className="mb-3 flex h-24 items-center justify-center rounded-lg border border-surface-700 bg-surface-950 px-3">
                    <div className="flex items-center gap-2.5 text-ink-secondary">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-surface-700"
                        style={{ backgroundColor: `${asset.accentColor}26` }}
                      >
                        <Box className="h-4 w-4" style={{ color: asset.accentColor }} />
                      </span>
                      <div className="min-w-0 text-left">
                        <div className="truncate text-xs font-semibold text-ink-primary">
                          {asset.modelUrl}
                        </div>
                        <div className="text-[11px] text-ink-muted">{asset.dimensions}</div>
                      </div>
                    </div>
                  </div>

                  <h2 className="text-sm font-semibold text-ink-primary">{asset.name}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {asset.description}
                  </p>

                  <div className="mt-2.5 space-y-1 text-[11px] text-ink-muted">
                    <div className="flex items-center gap-1.5">
                      <Layers className="h-3 w-3 shrink-0" />
                      <span>{asset.polyHint}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3 w-3 shrink-0 text-status-success" />
                      <span className="truncate" title={`${asset.source} · ${asset.attribution}`}>
                        {asset.source}
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-ink-muted">{asset.attribution}</div>
                  </div>
                </div>

                <div className="mt-3.5">
                  <Button
                    size="sm"
                    variant={justInserted ? "primary" : "secondary"}
                    className="w-full"
                    icon={
                      justInserted ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={() => onInsertAsset(asset)}
                  >
                    {justInserted ? "Added to Scene" : actionLabel}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
