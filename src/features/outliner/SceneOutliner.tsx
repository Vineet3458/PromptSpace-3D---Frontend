import { useMemo, useState } from "react";
import {
  Box,
  Eye,
  EyeOff,
  Folder,
  Lock,
  Package,
  Pencil,
  Search,
  Trash2,
  Unlock
} from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { TextInput } from "../../components/ui/Field";
import { EmptyState } from "../../components/ui/StatePanel";
import { getOrderedOutlinerEntries } from "../../lib/sceneGraph";
import { useSceneStore } from "../../stores/useSceneStore";

interface SceneOutlinerProps {
  className?: string;
}

/**
 * Interactive Scene Hierarchy outliner synchronized with the Zustand scene store.
 * Supports selection, filtering, inline rename, visibility toggle, lock toggle, and delete.
 */
export function SceneOutliner({ className = "" }: SceneOutlinerProps) {
  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const selectNode = useSceneStore((state) => state.selectNode);
  const renameNode = useSceneStore((state) => state.renameNode);
  const toggleVisibility = useSceneStore((state) => state.toggleVisibility);
  const toggleLock = useSceneStore((state) => state.toggleLock);
  const deleteNode = useSceneStore((state) => state.deleteNode);

  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const entries = useMemo(() => getOrderedOutlinerEntries(nodes, query), [nodes, query]);

  function startRename(id: string, currentName: string, locked: boolean) {
    if (locked) return;
    setEditingId(id);
    setDraftName(currentName);
  }

  function commitRename(id: string) {
    renameNode(id, draftName);
    setEditingId(null);
  }

  function cancelRename() {
    setEditingId(null);
    setDraftName("");
  }

  return (
    <aside
      aria-label="Scene hierarchy"
      className={`flex-col border-r border-surface-700 bg-surface-900 ${className}`}
    >
      <div className="flex items-center justify-between border-b border-surface-700 px-3 py-2.5">
        <span className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
          Scene Hierarchy
        </span>
        <div className="flex items-center gap-1.5">
          {selectedId && (
            <button
              type="button"
              onClick={() => selectNode(null)}
              className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] text-ink-muted hover:bg-surface-800 hover:text-ink-primary"
            >
              Deselect
            </button>
          )}
          <Badge variant="neutral">{nodes.length}</Badge>
        </div>
      </div>

      <div className="border-b border-surface-700 p-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-ink-muted" />
          <TextInput
            aria-label="Filter scene objects"
            placeholder="Filter outliner..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="py-1.5 pl-8 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {entries.length === 0 ? (
          <EmptyState
            title={nodes.length === 0 ? "Empty scene tree" : "No objects found"}
            description={
              nodes.length === 0
                ? "All scene objects were deleted or the project started blank. Use the toolbar to insert primitives or GLB assets."
                : "Try clearing the hierarchy filter."
            }
          />
        ) : (
          <ul className="space-y-1">
            {entries.map(({ node, depth, effectivelyVisible, effectivelyLocked }) => {
              const isSelected = node.id === selectedId;
              const isEditing = editingId === node.id;

              return (
                <li key={node.id}>
                  <div
                    style={{ paddingLeft: `${8 + depth * 14}px` }}
                    className={`group flex items-center justify-between gap-1 rounded-md py-1.5 pr-1.5 text-xs transition-colors ${
                      isSelected
                        ? "bg-accent-500/15 text-accent-400"
                        : "text-ink-secondary hover:bg-surface-850 hover:text-ink-primary"
                    } ${!effectivelyVisible ? "opacity-50" : ""}`}
                  >
                    {isEditing ? (
                      <input
                        aria-label={`Rename ${node.name}`}
                        autoFocus
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onBlur={() => commitRename(node.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            commitRename(node.id);
                          } else if (e.key === "Escape") {
                            e.preventDefault();
                            cancelRename();
                          }
                        }}
                        className="min-w-0 flex-1 rounded border border-accent-500 bg-surface-950 px-1.5 py-0.5 text-xs text-ink-primary outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => selectNode(node.id)}
                        onDoubleClick={() => startRename(node.id, node.name, effectivelyLocked)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      >
                        {node.kind === "group" ? (
                          <Folder className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        ) : node.kind === "asset" ? (
                          <Package className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                        ) : (
                          <Box className="h-3.5 w-3.5 shrink-0 text-accent-400" />
                        )}
                        <span className="truncate">{node.name}</span>
                      </button>
                    )}

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Rename ${node.name}`}
                        title={effectivelyLocked ? "Unlock before renaming" : "Rename object"}
                        disabled={effectivelyLocked}
                        onClick={() => startRename(node.id, node.name, effectivelyLocked)}
                        className="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface-800 hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={node.visible ? `Hide ${node.name}` : `Show ${node.name}`}
                        title={node.visible ? "Hide object" : "Show object"}
                        onClick={() => toggleVisibility(node.id)}
                        className="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface-800 hover:text-ink-primary"
                      >
                        {node.visible ? (
                          <Eye className="h-3 w-3" />
                        ) : (
                          <EyeOff className="h-3 w-3 text-amber-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={node.locked ? `Unlock ${node.name}` : `Lock ${node.name}`}
                        title={node.locked ? "Unlock object" : "Lock object"}
                        onClick={() => toggleLock(node.id)}
                        className="cursor-pointer rounded p-1 text-ink-muted hover:bg-surface-800 hover:text-ink-primary"
                      >
                        {node.locked ? (
                          <Lock className="h-3 w-3 text-amber-400" />
                        ) : (
                          <Unlock className="h-3 w-3 opacity-60" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${node.name}`}
                        title={
                          effectivelyLocked
                            ? "Unlock before deleting"
                            : node.kind === "group"
                              ? "Delete group and children"
                              : "Delete object"
                        }
                        disabled={effectivelyLocked}
                        onClick={() => deleteNode(node.id)}
                        className="cursor-pointer rounded p-1 text-ink-muted hover:bg-status-danger/15 hover:text-status-danger disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
