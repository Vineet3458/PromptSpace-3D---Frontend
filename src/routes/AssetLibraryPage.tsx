import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Layers, Search } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent } from "../components/ui/Card";
import { TextInput } from "../components/ui/Field";
import { EmptyState } from "../components/ui/StatePanel";
import { SAMPLE_ASSETS } from "../lib/sampleData";
import type { AssetCategory } from "../types/studio";

const ASSET_CATEGORIES: Array<"All" | AssetCategory> = [
  "All",
  "Furniture",
  "Architecture",
  "Lighting",
  "Props",
  "Nature"
];

/** Searchable sample asset catalogue preview (GLB loading arrives in Step 8). */
export function AssetLibraryPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | AssetCategory>("All");

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SAMPLE_ASSETS.filter((asset) => {
      const matchesCategory = category === "All" || asset.category === category;
      const matchesQuery =
        !q || asset.name.toLowerCase().includes(q) || asset.sourceLabel.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [query, category]);

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 px-4 py-6 sm:px-6">
      <section className="flex flex-col justify-between gap-3 rounded-xl border border-surface-700 bg-surface-900 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">Step 1 · Asset Catalogue Shell</Badge>
            <Badge variant="warning">Sample Metadata Only</Badge>
          </div>
          <h1 className="mt-2 text-xl font-semibold">Starter Asset Library</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Preview of CC0 and procedural assets. Actual GLB/GLTF loading and scene insertion arrive
            in Step 8.
          </p>
        </div>
        <Link to="/editor">
          <Button variant="secondary">Back to Editor Shell</Button>
        </Link>
      </section>

      <section className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-muted" />
          <TextInput
            aria-label="Search sample assets"
            placeholder="Search starter assets..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter assets by category">
          {ASSET_CATEGORIES.map((item) => (
            <Button
              key={item}
              size="sm"
              variant={category === item ? "primary" : "secondary"}
              onClick={() => setCategory(item)}
            >
              {item}
            </Button>
          ))}
        </div>
      </section>

      {filteredAssets.length === 0 ? (
        <EmptyState
          title="No assets match your filter"
          description="Clear your search text or switch categories to view the sample starter assets."
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setQuery("");
                setCategory("All");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <section
          aria-label="Sample asset catalogue"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filteredAssets.map((asset) => (
            <Card key={asset.id}>
              <CardContent className="space-y-3">
                <div className="studio-grid-bg flex h-28 items-center justify-center rounded-lg border border-surface-700">
                  <Layers className="h-6 w-6 text-accent-400/75" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="neutral">{asset.category}</Badge>
                  <Badge variant="success">{asset.license}</Badge>
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-ink-primary">{asset.name}</h2>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {asset.sourceLabel} · {asset.polyHint}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled
                  className="w-full"
                  title="Available in Step 8"
                >
                  Insert into Scene (Step 8)
                </Button>
              </CardContent>
            </Card>
          ))}
        </section>
      )}
    </main>
  );
}
