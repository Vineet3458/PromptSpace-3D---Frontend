import { Link, useNavigate } from "react-router";
import { ArrowRight } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { AssetBrowserPanel } from "../features/assets/AssetBrowserPanel";
import { CURATED_ASSETS } from "../lib/assetCatalog";
import { useSceneStore } from "../stores/useSceneStore";
import type { CuratedAsset } from "../types/studio";

/**
 * Searchable curated CC0-1.0 GLB starter asset library with traceable source
 * and license metadata plus direct one-click insertion into the 3D Editor.
 */
export function AssetLibraryPage() {
  const navigate = useNavigate();
  const activeSceneId = useSceneStore((state) => state.sceneId);

  function handleInsertAsset(asset: CuratedAsset) {
    const basePath =
      activeSceneId && activeSceneId !== "default-studio" ? `/editor/${activeSceneId}` : "/editor";
    void navigate(`${basePath}?addAsset=${encodeURIComponent(asset.id)}`);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-surface-700 pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="accent">Curated GLB Library</Badge>
            <Badge variant="success">{CURATED_ASSETS.length} CC0-1.0 Models</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Asset Library</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Self-hosted binary glTF (.glb) furniture, lighting, architecture, props, and nature
            assets ready to place, transform, and save in any scene.
          </p>
        </div>

        <Link to="/editor">
          <Button variant="primary" icon={<ArrowRight className="h-4 w-4" />}>
            Open 3D Editor
          </Button>
        </Link>
      </div>

      <AssetBrowserPanel onInsertAsset={handleInsertAsset} actionLabel="Add to Scene" />
    </div>
  );
}
