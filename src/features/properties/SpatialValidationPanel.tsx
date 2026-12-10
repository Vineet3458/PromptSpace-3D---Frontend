import { useMemo } from "react";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Compass,
  Lock,
  MoveRight,
  ShieldAlert
} from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { validateSceneSpatial, type SpatialIssue } from "../../lib/spatialValidation";
import { useSceneStore } from "../../stores/useSceneStore";

function IssueRow({
  issue,
  onSelectNode,
  onApplyFix
}: {
  issue: SpatialIssue;
  onSelectNode: (nodeId: string) => void;
  onApplyFix: (issue: SpatialIssue) => void;
}) {
  const isError = issue.severity === "error";
  return (
    <div
      className={`space-y-1.5 rounded-lg border p-2.5 text-xs ${
        isError
          ? "border-status-danger/40 bg-status-danger/10"
          : "border-status-warning/40 bg-status-warning/10"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-1.5">
          {isError ? (
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-danger" />
          ) : (
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-warning" />
          )}
          <div>
            <p className="font-medium text-ink-primary">{issue.title}</p>
            <p className="mt-0.5 text-[11px] text-ink-secondary">{issue.description}</p>
          </div>
        </div>
        <Badge variant={isError ? "danger" : "warning"}>{isError ? "Failure" : "Warning"}</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        {issue.nodeIds[0] && (
          <Button size="sm" variant="ghost" onClick={() => onSelectNode(issue.nodeIds[0]!)}>
            Select Object
          </Button>
        )}
        {issue.suggestion ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onApplyFix(issue)}
            icon={<MoveRight className="h-3 w-3" />}
          >
            {issue.suggestion.label}
          </Button>
        ) : issue.lockedBlocked ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
            <Lock className="h-3 w-3" />
            Locked object — unlock to move
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Spatial Validation & Placement Assistant panel (Step 14):
 * separates hard validation failures from placement warnings, shows computed AABB dimensions,
 * and offers explicit user-controlled placement fixes without silently mutating scene objects.
 */
export function SpatialValidationPanel() {
  const nodes = useSceneStore((state) => state.nodes);
  const selectedId = useSceneStore((state) => state.selectedId);
  const selectNode = useSceneStore((state) => state.selectNode);
  const updateNodeTransform = useSceneStore((state) => state.updateNodeTransform);

  const report = useMemo(() => validateSceneSpatial(nodes), [nodes]);
  const selectedBox = selectedId ? (report.nodeBoxes[selectedId] ?? null) : null;
  const failures = report.issues.filter((i) => i.severity === "error");
  const warnings = report.issues.filter((i) => i.severity === "warning");

  function handleApplyFix(issue: SpatialIssue) {
    if (!issue.suggestion) return;
    const { targetNodeId, nextPosition } = issue.suggestion;
    selectNode(targetNodeId);
    updateNodeTransform(targetNodeId, { position: nextPosition });
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-surface-700 bg-surface-950 p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
            <Compass className="h-3.5 w-3.5 text-accent-400" />
            Spatial Validation
          </span>
          {report.status === "invalid" ? (
            <Badge variant="danger">{report.errorCount} Failure(s)</Badge>
          ) : report.status === "warnings" ? (
            <Badge variant="warning">{report.warningCount} Warning(s)</Badge>
          ) : (
            <Badge variant="success">Clean</Badge>
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-ink-muted">
          Checked {report.checkedObjectCount} visible object(s) against floor plane (Y ≥ 0) and{" "}
          {report.roomBounds.halfWidth * 2}m × {report.roomBounds.height}m ×{" "}
          {report.roomBounds.halfDepth * 2}m studio envelope.
        </p>
      </div>

      {selectedBox && (
        <div className="space-y-1 rounded-lg border border-surface-700 bg-surface-950 p-3 text-[11px]">
          <div className="flex items-center justify-between gap-2 font-medium text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Box className="h-3.5 w-3.5 text-accent-400" />
              Selected Bounds: {selectedBox.name}
            </span>
            <Badge variant="neutral">{selectedBox.pivot} pivot</Badge>
          </div>
          <div className="font-mono text-ink-muted">
            Size: {selectedBox.size[0]}m × {selectedBox.size[1]}m × {selectedBox.size[2]}m
          </div>
          <div className="font-mono text-ink-muted">
            Min: [{selectedBox.min.join(", ")}] · Max: [{selectedBox.max.join(", ")}]
          </div>
        </div>
      )}

      {report.issues.length === 0 ? (
        <div className="flex items-center gap-2 rounded-lg border border-status-success/30 bg-status-success/10 p-3 text-xs text-status-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>No floor penetration, intersections, or boundary issues detected.</span>
        </div>
      ) : (
        <div className="space-y-3">
          {failures.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-status-danger uppercase">
                Hard Validation Failures ({failures.length})
              </span>
              <div className="space-y-2">
                {failures.map((issue) => (
                  <IssueRow
                    key={issue.id}
                    issue={issue}
                    onSelectNode={selectNode}
                    onApplyFix={handleApplyFix}
                  />
                ))}
              </div>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold tracking-wider text-status-warning uppercase">
                Placement Warnings &amp; Suggestions ({warnings.length})
              </span>
              <div className="space-y-2">
                {warnings.map((issue) => (
                  <IssueRow
                    key={issue.id}
                    issue={issue}
                    onSelectNode={selectNode}
                    onApplyFix={handleApplyFix}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
