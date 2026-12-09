import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { FieldWrapper, SelectInput, TextArea, TextInput } from "../components/ui/Field";
import { ApiClientError, createProject } from "../lib/projectsApi";
import { SCENE_SCHEMA_VERSION } from "../lib/sceneSchema";
import { createStarterSceneNodes } from "../lib/starterScene";
import type { ProjectCategory } from "../types/studio";

/** Guided project creation route creating a backend project when DB is available (with local fallback). */
export function NewProjectPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ProjectCategory>("Interior");
  const [starterMode, setStarterMode] = useState<"blank" | "sample-room">("sample-room");
  const [initialPrompt, setInitialPrompt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter a project name to continue.");
      return;
    }

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const baseId = slug || "untitled-scene";

    setSubmitting(true);
    setError(undefined);

    let targetId = baseId;
    const starterNodes = createStarterSceneNodes(starterMode);

    try {
      const created = await createProject({
        projectId: baseId,
        name: trimmed,
        category,
        description: initialPrompt.trim(),
        scene: {
          schemaVersion: SCENE_SCHEMA_VERSION,
          starterMode,
          selectedId: starterMode === "blank" ? null : (starterNodes[1]?.id ?? null),
          nodes: starterNodes
        }
      });
      targetId = created.projectId;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        // Retry once with unique suffix if slug already exists on backend
        targetId = `${baseId}-${Date.now().toString(36).slice(-4)}`;
        try {
          const retryCreated = await createProject({
            projectId: targetId,
            name: trimmed,
            category,
            description: initialPrompt.trim(),
            scene: {
              schemaVersion: SCENE_SCHEMA_VERSION,
              starterMode,
              selectedId: starterMode === "blank" ? null : (starterNodes[1]?.id ?? null),
              nodes: starterNodes
            }
          });
          targetId = retryCreated.projectId;
        } catch (retryErr) {
          if (!(
            retryErr instanceof ApiClientError &&
            (retryErr.isUnauthorized || retryErr.isOfflineOrDbUnavailable)
          )) {
            setError(retryErr instanceof Error ? retryErr.message : "Failed to create project.");
            setSubmitting(false);
            return;
          }
        }
      } else if (!(
        err instanceof ApiClientError &&
        (err.isUnauthorized || err.isOfflineOrDbUnavailable)
      )) {
        setError(err instanceof Error ? err.message : "Failed to create project.");
        setSubmitting(false);
        return;
      }
    }

    setSubmitting(false);

    const params = new URLSearchParams({
      name: trimmed,
      category,
      starter: starterMode
    });
    if (initialPrompt.trim()) {
      params.set("prompt", initialPrompt.trim());
    }

    void navigate(`/editor/${encodeURIComponent(targetId)}?${params.toString()}`);
  }

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold">Create New Project</h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Creates a project in MongoDB when connected, or opens in local storage mode if
              offline.
            </p>
          </div>
          <Badge variant="accent">Step 6 · API + Local</Badge>
        </CardHeader>

        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
            <FieldWrapper
              id="project-name"
              label="Project Name"
              hint="Example: Minimalist Japanese Study or Futuristic Desk"
              error={error}
            >
              <TextInput
                id="project-name"
                placeholder="Enter a project name..."
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(undefined);
                }}
              />
            </FieldWrapper>

            <div className="grid gap-4 sm:grid-cols-2">
              <FieldWrapper id="project-category" label="Scene Category">
                <SelectInput
                  id="project-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                >
                  <option value="Interior">Interior</option>
                  <option value="Architecture">Architecture</option>
                  <option value="Product">Product / Props</option>
                  <option value="Environment">Outdoor Environment</option>
                </SelectInput>
              </FieldWrapper>

              <FieldWrapper id="starter-mode" label="Starting Template">
                <SelectInput
                  id="starter-mode"
                  value={starterMode}
                  onChange={(e) => setStarterMode(e.target.value as "blank" | "sample-room")}
                >
                  <option value="sample-room">Starter Primitives Scene</option>
                  <option value="blank">Empty Studio Floor</option>
                </SelectInput>
              </FieldWrapper>
            </div>

            <FieldWrapper
              id="initial-prompt"
              label="Optional Initial Scene Prompt"
              hint="Captured in the AI Assistant shell preview. Automated generation arrives in Steps 10–11."
            >
              <TextArea
                id="initial-prompt"
                rows={3}
                placeholder="Describe what you want to create (e.g., Cozy wooden study room with warm desk lamp)..."
                value={initialPrompt}
                onChange={(e) => setInitialPrompt(e.target.value)}
              />
            </FieldWrapper>

            <div className="flex items-center justify-end gap-2.5 border-t border-surface-700 pt-4">
              <Link to="/">
                <Button variant="ghost">Cancel</Button>
              </Link>
              <Button
                type="submit"
                variant="primary"
                disabled={submitting}
                icon={<Sparkles className="h-4 w-4" />}
              >
                {submitting ? "Creating..." : "Create & Open Editor"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
