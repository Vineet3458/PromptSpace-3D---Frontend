import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  HelpCircle,
  History,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Undo2,
  X
} from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { TextInput } from "../../components/ui/Field";
import { generateScenePlan, getAiStatus } from "../../lib/aiApi";
import { ApiClientError } from "../../lib/apiClient";
import { SAMPLE_PROMPT_SUGGESTIONS } from "../../lib/sampleData";
import { useSceneStore } from "../../stores/useSceneStore";
import type { AiStatusDto, ScenePlanAction, ScenePlanResponseDto } from "../../types/ai";

interface AiAssistantPanelProps {
  initialPrompt?: string;
  className?: string;
}

function describeAction(action: ScenePlanAction): string {
  switch (action.type) {
    case "add":
      return action.targetKind === "asset"
        ? `Add curated asset "${action.name ?? action.assetId}" at [${(action.position ?? [0, 0, 0]).join(", ")}]`
        : `Add ${action.primitive} primitive "${action.name ?? action.primitive}" at [${(action.position ?? [0, 0, 0]).join(", ")}]`;
    case "create":
      return `Create ${action.items.length}-item layout (${action.items.map((i) => i.name ?? (i.targetKind === "asset" ? i.assetId : i.primitive)).join(", ")})`;
    case "edit":
      return `Modify "${action.targetNodeId}"${action.position ? ` → move to [${action.position.join(", ")}]` : ""}${action.visible === false ? " → hide" : ""}`;
    case "remove":
      return `Remove object "${action.targetNodeId}"`;
    case "replace":
      return `Replace "${action.targetNodeId}" with ${action.replacement.targetKind === "asset" ? action.replacement.assetId : action.replacement.primitive}`;
    case "style":
      return `Style update${action.environmentPresetId ? ` · mood=${action.environmentPresetId}` : ""}${action.keyLightType ? ` · key=${action.keyLightType}` : ""}${action.cameraPreset ? ` · camera=${action.cameraPreset}` : ""}`;
  }
}

/**
 * Interactive AI Scene Assistant docked panel (Step 10): sends prompts + live scene
 * context to `/api/ai/plan` and displays validated structured change previews or clarifications.
 */
export function AiAssistantPanel({ initialPrompt = "", className = "" }: AiAssistantPanelProps) {
  const sceneId = useSceneStore((state) => state.sceneId);
  const sceneName = useSceneStore((state) => state.sceneName);
  const selectedId = useSceneStore((state) => state.selectedId);
  const nodes = useSceneStore((state) => state.nodes);
  const aiHistory = useSceneStore((state) => state.aiHistory);
  const applyAiScenePlan = useSceneStore((state) => state.applyAiScenePlan);
  const revertAiPlan = useSceneStore((state) => state.revertAiPlan);

  const [promptInput, setPromptInput] = useState(initialPrompt);
  const [submittedPrompt, setSubmittedPrompt] = useState(initialPrompt);
  const [isPlanning, setIsPlanning] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiStatusDto | null>(null);
  const [planResult, setPlanResult] = useState<ScenePlanResponseDto | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getAiStatus()
      .then((status) => {
        if (!cancelled) setAiStatus(status);
      })
      .catch(() => {
        // Offline or unreachable handled on submit
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleGeneratePlan() {
    const trimmed = promptInput.trim();
    if (!trimmed || isPlanning) return;

    setIsPlanning(true);
    setPlanError(null);
    setApplyFeedback(null);
    setSubmittedPrompt(trimmed);
    try {
      const response = await generateScenePlan({
        prompt: trimmed,
        sceneId,
        sceneName,
        selectedId,
        nodes
      });
      setPlanResult(response);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 0) {
        setPlanError("AI planner backend is unreachable. Start the Express server on port 4000.");
      } else {
        setPlanError(error instanceof Error ? error.message : "Failed to generate scene plan.");
      }
      setPlanResult(null);
    } finally {
      setIsPlanning(false);
    }
  }

  function handleApplyPlan() {
    if (!planResult || planResult.status !== "ready") return;
    const outcome = applyAiScenePlan(submittedPrompt || planResult.summary, planResult);
    if (!outcome.ok) {
      setPlanError(outcome.error);
      return;
    }
    setPlanError(null);
    setApplyFeedback(`Applied: ${outcome.record.changes.join(", ")}`);
  }

  const latestActiveRecord = aiHistory.find((entry) => !entry.reverted) ?? null;
  const isCurrentPlanApplied =
    planResult !== null &&
    aiHistory.some((entry) => entry.planId === planResult.plan.planId && !entry.reverted);

  return (
    <section
      aria-label="AI Scene Assistant"
      className={`flex-col border-t border-surface-700 bg-surface-900 p-3.5 ${className}`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent-400" />
          <span className="text-xs font-semibold">AI Scene Assistant</span>
          <Badge variant="accent">
            {aiStatus?.provider === "ollama"
              ? `Ollama (${aiStatus.ollamaModel}) · Live Apply`
              : "Schema-Validated AI (Live Apply)"}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_PROMPT_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setPromptInput(suggestion)}
              className="cursor-pointer rounded-md border border-surface-700 bg-surface-950 px-2 py-0.5 text-[11px] text-ink-secondary hover:border-accent-500/40 hover:text-ink-primary"
            >
              {suggestion.slice(0, 34)}...
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <TextInput
          aria-label="AI scene prompt input"
          placeholder="Describe a scene change (e.g., 'Add a floor lamp and switch lighting to evening amber')..."
          value={promptInput}
          onChange={(e) => setPromptInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleGeneratePlan();
            }
          }}
        />
        <Button
          variant="primary"
          onClick={() => void handleGeneratePlan()}
          disabled={!promptInput.trim() || isPlanning}
          icon={
            isPlanning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )
          }
        >
          {isPlanning ? "Planning..." : "Generate Plan"}
        </Button>
      </div>

      {planError && (
        <div
          role="alert"
          className="mt-2.5 flex items-start justify-between gap-2 rounded-lg border border-status-danger/40 bg-status-danger/10 p-2.5 text-xs text-status-danger"
        >
          <span className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{planError}</span>
          </span>
          <button
            type="button"
            aria-label="Dismiss AI plan error"
            onClick={() => setPlanError(null)}
            className="cursor-pointer rounded p-0.5 hover:bg-status-danger/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {planResult && (
        <div
          aria-label="Proposed AI scene plan"
          className="mt-2.5 space-y-2 rounded-lg border border-surface-700 bg-surface-950 p-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {planResult.status === "ready" ? (
                <Badge variant="success">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Validated Plan ({planResult.intent})
                  </span>
                </Badge>
              ) : (
                <Badge variant="warning">
                  <span className="inline-flex items-center gap-1">
                    <HelpCircle className="h-3 w-3" />
                    Clarification Needed
                  </span>
                </Badge>
              )}
              <Badge variant="neutral">
                Provider: {planResult.provider === "ollama" ? "Ollama" : "Local Heuristic"}
              </Badge>
              <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                <ShieldCheck className="h-3 w-3 text-status-success" />
                Plan ID: {planResult.plan.planId}
              </span>
            </div>
            <button
              type="button"
              aria-label="Clear proposed plan"
              onClick={() => setPlanResult(null)}
              className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] text-ink-muted hover:bg-surface-800 hover:text-ink-primary"
            >
              Dismiss
            </button>
          </div>

          <p className="font-medium text-ink-primary">{planResult.summary}</p>

          {planResult.clarificationQuestion && (
            <p className="rounded-md border border-status-warning/40 bg-status-warning/10 p-2 text-[11px] text-status-warning">
              {planResult.clarificationQuestion}
            </p>
          )}

          {planResult.fallbackUsed && planResult.fallbackReason && (
            <p className="text-[11px] text-status-warning">{planResult.fallbackReason}</p>
          )}

          {planResult.warnings.length > 0 && (
            <p className="text-[11px] text-ink-muted">Note: {planResult.warnings.join(" · ")}</p>
          )}

          {planResult.plan.actions.length > 0 && (
            <div className="space-y-1.5 border-t border-surface-800 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-wider text-ink-secondary uppercase">
                  Proposed Changes ({planResult.plan.actions.length})
                </span>
                <div className="flex items-center gap-1.5">
                  {isCurrentPlanApplied ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (revertAiPlan(planResult.plan.planId)) {
                          setApplyFeedback("Reverted AI changes");
                        }
                      }}
                      icon={<Undo2 className="h-3.5 w-3.5" />}
                    >
                      Undo AI Change
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant={isCurrentPlanApplied ? "secondary" : "primary"}
                    disabled={planResult.status !== "ready" || isCurrentPlanApplied}
                    onClick={handleApplyPlan}
                    icon={isCurrentPlanApplied ? <Check className="h-3.5 w-3.5" /> : undefined}
                  >
                    {isCurrentPlanApplied ? "Applied to Scene" : "Apply to Scene"}
                  </Button>
                </div>
              </div>
              <ul className="space-y-1 text-[11px] text-ink-secondary">
                {planResult.plan.actions.map((action, index) => (
                  <li
                    key={`${planResult.plan.planId}-${index}`}
                    className="flex items-center gap-2"
                  >
                    <Badge variant="neutral">{action.type.toUpperCase()}</Badge>
                    <span>{describeAction(action)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {applyFeedback && (
        <p role="status" className="mt-2 text-[11px] text-status-success">
          {applyFeedback}
        </p>
      )}

      {aiHistory.length > 0 && (
        <div
          aria-label="Applied AI scene change history"
          className="mt-2.5 space-y-1.5 rounded-lg border border-surface-800 bg-surface-950/70 p-2.5 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold tracking-wider text-ink-secondary uppercase">
              <History className="h-3.5 w-3.5 text-accent-400" />
              Applied AI History ({aiHistory.length})
            </span>
            {latestActiveRecord && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (revertAiPlan(latestActiveRecord.planId)) {
                    setApplyFeedback(`Reverted: ${latestActiveRecord.summary}`);
                  }
                }}
                icon={<Undo2 className="h-3 w-3" />}
              >
                Undo Latest AI Edit
              </Button>
            )}
          </div>
          <ul className="max-h-24 space-y-1 overflow-y-auto text-ink-muted">
            {aiHistory.slice(0, 5).map((entry) => (
              <li
                key={`${entry.planId}-${entry.appliedAt}`}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="truncate text-ink-secondary">{entry.changes.join(" · ")}</span>
                <Badge variant={entry.reverted ? "neutral" : "success"}>
                  {entry.reverted ? "Reverted" : entry.provider}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
