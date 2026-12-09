import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Clock3,
  HelpCircle,
  History,
  Loader2,
  Radio,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Undo2,
  X
} from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { TextInput } from "../../components/ui/Field";
import { getAiStatus } from "../../lib/aiApi";
import { ApiClientError } from "../../lib/apiClient";
import { subscribeToProjectJobs } from "../../lib/jobSocket";
import {
  cancelSceneJob,
  enqueue3dGenerationJob,
  enqueueScenePlanJob,
  getGeneration3dStatus,
  getJobQueueHealth,
  getJobStatus,
  listGenerated3dAssets,
  listSceneJobs
} from "../../lib/jobsApi";
import { SAMPLE_PROMPT_SUGGESTIONS } from "../../lib/sampleData";
import { useAuthStore } from "../../stores/useAuthStore";
import { useSceneStore } from "../../stores/useSceneStore";
import type { AiStatusDto, ScenePlanAction, ScenePlanResponseDto } from "../../types/ai";
import type {
  Generated3dAssetDto,
  Generation3dMode,
  Generation3dStatusDto,
  GenerationJobDto,
  JobQueueHealthDto
} from "../../types/jobs";
import { Generate3dPanel } from "./Generate3dPanel";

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

function upsertJobList(jobs: GenerationJobDto[], nextJob: GenerationJobDto): GenerationJobDto[] {
  const existingIndex = jobs.findIndex((item) => item.jobId === nextJob.jobId);
  if (existingIndex === -1) {
    return [nextJob, ...jobs].slice(0, 8);
  }
  const updated = [...jobs];
  updated[existingIndex] = nextJob;
  return updated;
}

function getJobBadgeVariant(
  status: GenerationJobDto["status"]
): "success" | "warning" | "danger" | "accent" | "neutral" {
  switch (status) {
    case "succeeded":
      return "success";
    case "processing":
      return "accent";
    case "queued":
      return "warning";
    case "failed":
      return "danger";
    case "cancelled":
      return "neutral";
  }
}

/**
 * Interactive AI Scene Assistant docked panel (Steps 10–12): enqueues async AI scene-plan jobs,
 * streams real-time queued/processing/succeeded/failed/cancelled updates over Socket.IO,
 * previews validated changes, and supports atomic Apply + Undo.
 */
export function AiAssistantPanel({ initialPrompt = "", className = "" }: AiAssistantPanelProps) {
  const sceneId = useSceneStore((state) => state.sceneId);
  const sceneName = useSceneStore((state) => state.sceneName);
  const selectedId = useSceneStore((state) => state.selectedId);
  const nodes = useSceneStore((state) => state.nodes);
  const aiHistory = useSceneStore((state) => state.aiHistory);
  const applyAiScenePlan = useSceneStore((state) => state.applyAiScenePlan);
  const revertAiPlan = useSceneStore((state) => state.revertAiPlan);
  const addGeneratedAssetNode = useSceneStore((state) => state.addGeneratedAssetNode);
  const authUserId = useAuthStore((state) => state.user?.id ?? null);

  const [assistantTab, setAssistantTab] = useState<"plan" | "model3d">("plan");
  const [promptInput, setPromptInput] = useState(initialPrompt);
  const [submittedPrompt, setSubmittedPrompt] = useState(initialPrompt);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancellingId, setIsCancellingId] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatusDto | null>(null);
  const [status3d, setStatus3d] = useState<Generation3dStatusDto | null>(null);
  const [queueHealth, setQueueHealth] = useState<JobQueueHealthDto | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [jobs, setJobs] = useState<GenerationJobDto[]>([]);
  const [generatedAssets, setGeneratedAssets] = useState<Generated3dAssetDto[]>([]);
  const [latestGeneratedAsset, setLatestGeneratedAsset] = useState<Generated3dAssetDto | null>(
    null
  );
  const [last3dRequest, setLast3dRequest] = useState<{
    mode: Generation3dMode;
    prompt: string;
    imageDataUrl?: string;
  } | null>(null);
  const [trackedJobId, setTrackedJobId] = useState<string | null>(null);
  const [jobNotice, setJobNotice] = useState<string | null>(null);
  const [planResult, setPlanResult] = useState<ScenePlanResponseDto | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);

  const applyJobSnapshot = useCallback(
    (incoming: GenerationJobDto) => {
      setJobs((prev) => upsertJobList(prev, incoming));

      if (incoming.status === "succeeded" && incoming.generatedAsset) {
        const asset = incoming.generatedAsset;
        setGeneratedAssets((prev) =>
          prev.some((existing) => existing.assetId === asset.assetId)
            ? prev
            : [asset, ...prev].slice(0, 8)
        );
      }

      if (incoming.jobId !== trackedJobId) {
        return;
      }

      if (incoming.status === "succeeded" && incoming.result) {
        setPlanResult(incoming.result);
        setPlanError(null);
      } else if (incoming.status === "succeeded" && incoming.generatedAsset) {
        setLatestGeneratedAsset(incoming.generatedAsset);
        setPlanError(null);
      } else if (incoming.status === "failed") {
        setPlanError(incoming.errorSummary ?? "Generation job failed.");
        setPlanResult(null);
      } else if (incoming.status === "cancelled") {
        setJobNotice("Generation job was cancelled.");
      }
    },
    [trackedJobId]
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      getAiStatus(),
      getGeneration3dStatus(),
      getJobQueueHealth(),
      listSceneJobs(sceneId, 8),
      listGenerated3dAssets(sceneId, 8)
    ]).then(([aiRes, status3dRes, queueRes, jobsRes, assetsRes]) => {
      if (cancelled) return;
      if (aiRes.status === "fulfilled") setAiStatus(aiRes.value);
      if (status3dRes.status === "fulfilled") setStatus3d(status3dRes.value);
      if (queueRes.status === "fulfilled") setQueueHealth(queueRes.value);
      if (jobsRes.status === "fulfilled") setJobs(jobsRes.value);
      if (assetsRes.status === "fulfilled") setGeneratedAssets(assetsRes.value);
    });

    const subscription = subscribeToProjectJobs({
      sceneId,
      authUserId,
      onJobUpdate: applyJobSnapshot,
      onConnectionChange: setSocketConnected
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [sceneId, authUserId, applyJobSnapshot]);

  const trackedJob = jobs.find((item) => item.jobId === trackedJobId) ?? null;
  const isTrackedJobActive =
    trackedJob !== null && (trackedJob.status === "queued" || trackedJob.status === "processing");

  // Resilience fallback: if WebSocket is disconnected while a job is active, poll gently.
  useEffect(() => {
    if (!trackedJobId || !isTrackedJobActive || socketConnected) {
      return;
    }

    const timer = window.setInterval(() => {
      void getJobStatus(trackedJobId)
        .then(applyJobSnapshot)
        .catch(() => {
          // Transient polling failure is non-fatal
        });
    }, 1500);

    return () => window.clearInterval(timer);
  }, [trackedJobId, isTrackedJobActive, socketConnected, applyJobSnapshot]);

  async function submitPromptJob(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setPlanError(null);
    setApplyFeedback(null);
    setJobNotice(null);
    setSubmittedPrompt(trimmed);

    try {
      const { job, deduplicated } = await enqueueScenePlanJob({
        prompt: trimmed,
        sceneId,
        sceneName,
        selectedId,
        nodes
      });
      setTrackedJobId(job.jobId);
      setJobs((prev) => upsertJobList(prev, job));

      if (deduplicated) {
        setJobNotice("Attached to matching in-progress job (duplicate submission prevented).");
      }

      if (job.status === "succeeded" && job.result) {
        setPlanResult(job.result);
      } else {
        setPlanResult(null);
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 0) {
        setPlanError("AI planner backend is unreachable. Start the Express server on port 4000.");
      } else {
        setPlanError(error instanceof Error ? error.message : "Failed to enqueue generation job.");
      }
      setPlanResult(null);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submit3dGenerationJob(input: {
    mode: Generation3dMode;
    prompt: string;
    imageDataUrl?: string;
  }) {
    const trimmed = input.prompt.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    setPlanError(null);
    setApplyFeedback(null);
    setJobNotice(null);
    setLast3dRequest(input);

    try {
      const { job, deduplicated } = await enqueue3dGenerationJob({
        mode: input.mode,
        prompt: trimmed,
        imageDataUrl: input.imageDataUrl,
        sceneId,
        sceneName,
        selectedId,
        nodes
      });
      setTrackedJobId(job.jobId);
      setJobs((prev) => upsertJobList(prev, job));

      if (deduplicated) {
        setJobNotice("Attached to matching in-progress 3D generation job.");
      }

      if (job.status === "succeeded" && job.generatedAsset) {
        setLatestGeneratedAsset(job.generatedAsset);
      } else {
        setLatestGeneratedAsset(null);
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 0) {
        setPlanError(
          "3D generation backend is unreachable. Start the Express server on port 4000."
        );
      } else {
        setPlanError(
          error instanceof Error ? error.message : "Failed to enqueue 3D generation job."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleInsertGeneratedAsset(asset: Generated3dAssetDto) {
    const insertedId = addGeneratedAssetNode(asset);
    setPlanError(null);
    setApplyFeedback(`Inserted generated GLB "${asset.name}" (${insertedId}) into scene.`);
  }

  async function handleCancelJob(jobId: string) {
    setIsCancellingId(jobId);
    try {
      const cancelledJob = await cancelSceneJob(jobId);
      applyJobSnapshot(cancelledJob);
    } catch (error) {
      setPlanError(error instanceof Error ? error.message : "Unable to cancel generation job.");
    } finally {
      setIsCancellingId(null);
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
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent-400" />
          <span className="text-xs font-semibold">AI Studio Assistant</span>
          <div className="inline-flex rounded-md border border-surface-700 bg-surface-950 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setAssistantTab("plan")}
              className={`cursor-pointer rounded px-2 py-0.5 font-medium transition-colors ${
                assistantTab === "plan"
                  ? "bg-accent-500 text-surface-950"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Scene Plan
            </button>
            <button
              type="button"
              onClick={() => setAssistantTab("model3d")}
              className={`cursor-pointer rounded px-2 py-0.5 font-medium transition-colors ${
                assistantTab === "model3d"
                  ? "bg-accent-500 text-surface-950"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Generate 3D Model
            </button>
          </div>
          <Badge variant="accent">
            {assistantTab === "plan"
              ? aiStatus?.provider === "ollama"
                ? `Ollama (${aiStatus.ollamaModel}) · Async Jobs`
                : "Schema-Validated AI · Async Jobs"
              : "Free 3D GLB Generator"}
          </Badge>
          {queueHealth && (
            <Badge variant={socketConnected ? "success" : "neutral"}>
              <span className="inline-flex items-center gap-1">
                <Radio className="h-3 w-3" />
                {queueHealth.queueBackend === "bullmq" ? "BullMQ + Redis" : "Async Queue"}
                {socketConnected ? " · Live" : ""}
              </span>
            </Badge>
          )}
        </div>
        {assistantTab === "plan" && (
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
        )}
      </div>

      {assistantTab === "plan" ? (
        <div className="flex gap-2">
          <TextInput
            aria-label="AI scene prompt input"
            placeholder="Describe a scene change (e.g., 'Add a floor lamp and switch lighting to evening amber')..."
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void submitPromptJob(promptInput);
              }
            }}
          />
          <Button
            variant="primary"
            onClick={() => void submitPromptJob(promptInput)}
            disabled={!promptInput.trim() || isSubmitting}
            icon={
              isSubmitting || isTrackedJobActive ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )
            }
          >
            {isSubmitting ? "Queueing..." : isTrackedJobActive ? "Running..." : "Generate Plan"}
          </Button>
        </div>
      ) : (
        <Generate3dPanel
          status3d={status3d}
          generatedAssets={generatedAssets}
          latestAsset={latestGeneratedAsset}
          isSubmitting={isSubmitting}
          isJobActive={isTrackedJobActive}
          onSubmit3d={submit3dGenerationJob}
          onInsertAsset={handleInsertGeneratedAsset}
        />
      )}

      {jobNotice && <p className="mt-2 text-[11px] text-accent-400">{jobNotice}</p>}

      {trackedJob && (
        <div
          aria-label="Active generation job status"
          className="mt-2.5 space-y-1.5 rounded-lg border border-surface-700 bg-surface-950/90 p-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={getJobBadgeVariant(trackedJob.status)}>
                {trackedJob.status.toUpperCase()}
              </Badge>
              <span className="inline-flex items-center gap-1 text-[11px] text-ink-secondary">
                <Clock3 className="h-3 w-3 text-ink-muted" />
                Attempt {trackedJob.attempt}/{trackedJob.maxAttempts}
              </span>
              <span className="text-[11px] text-ink-muted">ID: {trackedJob.jobId}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {isTrackedJobActive && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isCancellingId === trackedJob.jobId}
                  onClick={() => void handleCancelJob(trackedJob.jobId)}
                  icon={<Ban className="h-3 w-3" />}
                >
                  {isCancellingId === trackedJob.jobId ? "Cancelling..." : "Cancel Job"}
                </Button>
              )}
              {(trackedJob.status === "failed" || trackedJob.status === "cancelled") && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (trackedJob.kind === "generate-3d-asset") {
                      void submit3dGenerationJob(
                        last3dRequest ?? { mode: "text-to-3d", prompt: trackedJob.prompt }
                      );
                    } else {
                      void submitPromptJob(trackedJob.prompt);
                    }
                  }}
                  icon={<RotateCcw className="h-3 w-3" />}
                >
                  Retry
                </Button>
              )}
            </div>
          </div>
          <p className="text-[11px] text-ink-primary">{trackedJob.stage}</p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-800">
            <div
              className={`h-full transition-all duration-300 ${
                trackedJob.status === "failed"
                  ? "bg-status-danger"
                  : trackedJob.status === "cancelled"
                    ? "bg-ink-muted"
                    : "bg-accent-500"
              }`}
              style={{ width: `${Math.min(100, Math.max(4, trackedJob.progress))}%` }}
            />
          </div>
        </div>
      )}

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
