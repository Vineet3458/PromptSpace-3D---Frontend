import { useState, type ChangeEvent } from "react";
import { Box, Check, ImagePlus, Loader2, Plus, Sparkles, X } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { TextInput } from "../../components/ui/Field";
import type {
  Generated3dAssetDto,
  Generation3dMode,
  Generation3dStatusDto
} from "../../types/jobs";

interface Generate3dPanelProps {
  status3d: Generation3dStatusDto | null;
  generatedAssets: Generated3dAssetDto[];
  latestAsset: Generated3dAssetDto | null;
  isSubmitting: boolean;
  isJobActive: boolean;
  onSubmit3d: (input: {
    mode: Generation3dMode;
    prompt: string;
    imageDataUrl?: string;
  }) => Promise<void>;
  onInsertAsset: (asset: Generated3dAssetDto) => void;
}

const SAMPLE_3D_PROMPTS = [
  "Wooden studio armchair with matte frame",
  "Minimal brass table lamp",
  "Ceramic bonsai planter",
  "Scandinavian timber bookshelf"
];

/** Resizes uploaded images cleanly onto an offscreen canvas (max 768px) to keep Data URLs small. */
async function resizeImageFileToDataUrl(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
    throw new Error("Please select a PNG, JPEG, or WebP reference image.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Source image file must be smaller than 10 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = objectUrl;
    });

    const maxEdge = 768;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const width = Math.max(64, Math.round(img.width * scale));
    const height = Math.max(64, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable for image normalization.");
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function Generate3dPanel({
  status3d,
  generatedAssets,
  latestAsset,
  isSubmitting,
  isJobActive,
  onSubmit3d,
  onInsertAsset
}: Generate3dPanelProps) {
  const [mode, setMode] = useState<Generation3dMode>("text-to-3d");
  const [prompt, setPrompt] = useState("Wooden studio armchair with matte frame");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [insertedIds, setInsertedIds] = useState<Set<string>>(new Set());

  async function handleImagePick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalError(null);
    try {
      const normalized = await resizeImageFileToDataUrl(file);
      setImageDataUrl(normalized);
      setImageName(file.name);
      if (!prompt.trim()) {
        setPrompt(file.name.replace(/\.[^.]+$/, ""));
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Failed to load reference image.");
    }
  }

  function handleInsert(asset: Generated3dAssetDto) {
    onInsertAsset(asset);
    setInsertedIds((prev) => {
      const next = new Set(prev);
      next.add(asset.assetId);
      return next;
    });
  }

  const canSubmit =
    !isSubmitting && prompt.trim().length > 0 && (mode === "text-to-3d" || Boolean(imageDataUrl));

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={mode === "text-to-3d" ? "primary" : "secondary"}
            onClick={() => {
              setMode("text-to-3d");
              setLocalError(null);
            }}
          >
            Text-to-3D
          </Button>
          <Button
            size="sm"
            variant={mode === "image-to-3d" ? "primary" : "secondary"}
            onClick={() => {
              setMode("image-to-3d");
              setLocalError(null);
            }}
          >
            Image-to-3D
          </Button>
          {status3d && (
            <Badge variant="neutral">
              Free (
              {status3d.providerMode === "procedural" ? "Offline GLB" : "HF ZeroGPU + Fallback"}) ·
              Storage: {status3d.storageBackend}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_3D_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setPrompt(sample)}
              className="cursor-pointer rounded-md border border-surface-700 bg-surface-950 px-2 py-0.5 text-[11px] text-ink-secondary hover:border-accent-500/40 hover:text-ink-primary"
            >
              {sample.slice(0, 26)}...
            </button>
          ))}
        </div>
      </div>

      {mode === "image-to-3d" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-surface-700 bg-surface-950 p-2 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 text-accent-400 hover:underline">
            <ImagePlus className="h-4 w-4" />
            <span>
              {imageName ? `Image: ${imageName}` : "Choose PNG / JPEG / WebP reference image"}
            </span>
            <input
              aria-label="Reference image upload"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleImagePick(e)}
              className="hidden"
            />
          </label>
          {imageDataUrl && (
            <div className="flex items-center gap-2">
              <img
                src={imageDataUrl}
                alt="Reference preview"
                className="h-8 w-8 rounded border border-surface-700 object-cover"
              />
              <button
                type="button"
                aria-label="Clear reference image"
                onClick={() => {
                  setImageDataUrl(null);
                  setImageName(null);
                }}
                className="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface-800 hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <TextInput
          aria-label="3D model generation prompt"
          placeholder={
            mode === "image-to-3d"
              ? "Label or refine the object in your reference image..."
              : "Describe a 3D prop or piece of furniture to generate (.glb)..."
          }
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && canSubmit) {
              e.preventDefault();
              void onSubmit3d({
                mode,
                prompt,
                ...(mode === "image-to-3d" && imageDataUrl ? { imageDataUrl } : {})
              });
            }
          }}
        />
        <Button
          variant="primary"
          disabled={!canSubmit}
          onClick={() =>
            void onSubmit3d({
              mode,
              prompt,
              ...(mode === "image-to-3d" && imageDataUrl ? { imageDataUrl } : {})
            })
          }
          icon={
            isSubmitting || isJobActive ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )
          }
        >
          {isSubmitting ? "Queueing..." : isJobActive ? "Generating..." : "Generate GLB"}
        </Button>
      </div>

      {localError && <p className="text-[11px] text-status-danger">{localError}</p>}

      {latestAsset && (
        <div
          aria-label="Generated 3D model ready"
          className="space-y-1.5 rounded-lg border border-accent-500/40 bg-surface-950 p-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="success">Generated GLB Ready</Badge>
              <Badge variant="neutral">{latestAsset.provider}</Badge>
              <Badge variant="neutral">License: {latestAsset.license}</Badge>
              <span className="text-[11px] text-ink-muted">
                {latestAsset.dimensions} · {(latestAsset.byteSize / 1024).toFixed(1)} KB
              </span>
            </div>
            <Button
              size="sm"
              variant={insertedIds.has(latestAsset.assetId) ? "secondary" : "primary"}
              onClick={() => handleInsert(latestAsset)}
              icon={
                insertedIds.has(latestAsset.assetId) ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )
              }
            >
              {insertedIds.has(latestAsset.assetId) ? "Added (Insert Another)" : "Add to 3D Scene"}
            </Button>
          </div>
          <p className="font-medium text-ink-primary">{latestAsset.name}</p>
          <p className="text-[11px] text-ink-muted">
            Attribution: {latestAsset.attribution} · Stored via {latestAsset.storageBackend}
          </p>
          {latestAsset.fallbackUsed && latestAsset.fallbackReason && (
            <p className="text-[11px] text-status-warning">{latestAsset.fallbackReason}</p>
          )}
        </div>
      )}

      {generatedAssets.length > 0 && (
        <div className="rounded-lg border border-surface-800 bg-surface-950/70 p-2 text-[11px]">
          <div className="mb-1 flex items-center gap-1.5 font-semibold tracking-wider text-ink-secondary uppercase">
            <Box className="h-3.5 w-3.5 text-accent-400" />
            Generated 3D Library ({generatedAssets.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {generatedAssets.slice(0, 6).map((asset) => (
              <button
                key={asset.assetId}
                type="button"
                onClick={() => handleInsert(asset)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-surface-700 bg-surface-900 px-2 py-1 text-ink-secondary hover:border-accent-500/40 hover:text-ink-primary"
                title={`${asset.source} · ${asset.license}`}
              >
                <Plus className="h-3 w-3 text-accent-400" />
                <span>{asset.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
