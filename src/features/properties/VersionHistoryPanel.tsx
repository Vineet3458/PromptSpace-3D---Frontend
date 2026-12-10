import { useState } from "react";
import { Clock, History, Loader2, RotateCcw, Save, ShieldCheck } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { TextInput } from "../../components/ui/Field";
import { useSceneStore } from "../../stores/useSceneStore";

/**
 * Scene Version History & Undo Stack Inspector panel (Step 15):
 * creates named manual checkpoints, shows MongoDB / local snapshots cleanly, and restores
 * previous versions non-destructively (auto-backing up the current scene first).
 */
export function VersionHistoryPanel() {
  const historyPast = useSceneStore((state) => state.historyPast);
  const historyFuture = useSceneStore((state) => state.historyFuture);
  const versions = useSceneStore((state) => state.versions);
  const isLoadingVersions = useSceneStore((state) => state.isLoadingVersions);
  const isSavingVersion = useSceneStore((state) => state.isSavingVersion);
  const versionError = useSceneStore((state) => state.versionError);
  const undo = useSceneStore((state) => state.undo);
  const redo = useSceneStore((state) => state.redo);
  const loadVersions = useSceneStore((state) => state.loadVersions);
  const createVersionCheckpoint = useSceneStore((state) => state.createVersionCheckpoint);
  const restoreSceneVersion = useSceneStore((state) => state.restoreSceneVersion);

  const [labelInput, setLabelInput] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSaveVersion() {
    const label = labelInput.trim() || `Version ${versions.length + 1}`;
    setFeedback(null);
    const outcome = await createVersionCheckpoint(label, "manual");
    if (outcome.ok) {
      setLabelInput("");
      setFeedback(
        `Saved checkpoint "${outcome.version.label}" (${outcome.version.source ?? "saved"}).`
      );
    }
  }

  async function handleRestore(versionId: string, label: string) {
    setRestoringId(versionId);
    setFeedback(null);
    const outcome = await restoreSceneVersion(versionId);
    setRestoringId(null);
    if (outcome.ok) {
      setFeedback(
        outcome.backupLabel
          ? `Restored "${label}". Current state preserved as "${outcome.backupLabel}".`
          : `Restored "${label}" cleanly.`
      );
    }
  }

  return (
    <div className="space-y-4 text-xs">
      {/* Live In-Memory Command / Undo Stack */}
      <div className="space-y-2 rounded-lg border border-surface-700 bg-surface-950 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
            <History className="h-3.5 w-3.5 text-accent-400" />
            Undo / Redo Stack
          </span>
          <Badge variant="neutral">
            {historyPast.length} Undo · {historyFuture.length} Redo
          </Badge>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={historyPast.length === 0}
            onClick={() => undo()}
          >
            Undo {historyPast.length > 0 ? `(${historyPast[historyPast.length - 1]?.label})` : ""}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={historyFuture.length === 0}
            onClick={() => redo()}
          >
            Redo
          </Button>
        </div>

        {historyPast.length > 0 && (
          <ul className="max-h-24 space-y-1 overflow-y-auto border-t border-surface-800 pt-2 text-[11px] text-ink-muted">
            {[...historyPast]
              .reverse()
              .slice(0, 5)
              .map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-ink-secondary">{entry.label}</span>
                  <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
                </li>
              ))}
          </ul>
        )}
      </div>

      {/* Persistent Named Versions */}
      <div className="space-y-2.5 rounded-lg border border-surface-700 bg-surface-950 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
            <Clock className="h-3.5 w-3.5 text-accent-400" />
            Saved Scene Versions ({versions.length})
          </span>
          <button
            type="button"
            onClick={() => void loadVersions()}
            className="cursor-pointer text-[11px] text-accent-400 hover:underline"
          >
            Refresh
          </button>
        </div>

        <div className="flex gap-1.5">
          <TextInput
            aria-label="Scene version label"
            placeholder="Version name (e.g., Before lighting change)"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSaveVersion();
              }
            }}
          />
          <Button
            size="sm"
            variant="primary"
            disabled={isSavingVersion}
            onClick={() => void handleSaveVersion()}
            icon={
              isSavingVersion ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )
            }
          >
            {isSavingVersion ? "Saving..." : "Checkpoint"}
          </Button>
        </div>

        {feedback && (
          <p role="status" className="text-[11px] text-status-success">
            {feedback}
          </p>
        )}
        {versionError && (
          <p role="alert" className="text-[11px] text-status-danger">
            {versionError}
          </p>
        )}

        <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-status-success" />
          <span>Restoring automatically backs up the current scene first.</span>
        </div>

        {isLoadingVersions && versions.length === 0 ? (
          <p className="py-2 text-[11px] text-ink-muted">Loading saved versions...</p>
        ) : versions.length === 0 ? (
          <p className="rounded border border-surface-800 bg-surface-900/60 p-2 text-[11px] text-ink-muted">
            No version checkpoints saved yet. Create a checkpoint before major scene changes.
          </p>
        ) : (
          <ul className="max-h-60 space-y-1.5 overflow-y-auto">
            {versions.map((ver) => (
              <li
                key={ver.versionId}
                className="flex items-center justify-between gap-2 rounded-md border border-surface-800 bg-surface-900 p-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium text-ink-primary">{ver.label}</span>
                    <Badge variant={ver.kind === "auto" ? "neutral" : "accent"}>
                      {ver.kind === "auto" ? "Auto Backup" : "Named"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[10px] text-ink-muted">
                    {ver.objectCount} objects · {new Date(ver.createdAt).toLocaleString()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={restoringId === ver.versionId}
                  onClick={() => void handleRestore(ver.versionId, ver.label)}
                  icon={<RotateCcw className="h-3 w-3" />}
                >
                  {restoringId === ver.versionId ? "Restoring..." : "Restore"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
