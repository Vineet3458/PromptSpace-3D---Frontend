import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Box, Database, LogIn, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent } from "../components/ui/Card";
import { TextInput } from "../components/ui/Field";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/StatePanel";
import { deleteLocalScene, listLocalScenes } from "../lib/localPersistence";
import { ApiClientError, deleteProject, listProjects } from "../lib/projectsApi";
import { SAMPLE_PROJECTS } from "../lib/sampleData";
import type { SceneDocument } from "../lib/sceneSchema";
import { useAuthStore } from "../stores/useAuthStore";
import type { ProjectSummaryDto } from "../types/api";
import type { ProjectCategory } from "../types/studio";

type ViewPreviewMode = "normal" | "loading" | "empty" | "error";

const CATEGORIES: Array<"All" | ProjectCategory> = [
  "All",
  "Interior",
  "Architecture",
  "Product",
  "Environment"
];

/** Studio dashboard showing MongoDB projects (when connected), local saves, and sample templates. */
export function DashboardPage() {
  const authStatus = useAuthStore((state) => state.status);
  const authUser = useAuthStore((state) => state.user);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | ProjectCategory>("All");
  const [previewMode, setPreviewMode] = useState<ViewPreviewMode>("normal");
  const [savedScenes, setSavedScenes] = useState<SceneDocument[]>(() => listLocalScenes());
  const [remoteProjects, setRemoteProjects] = useState<ProjectSummaryDto[]>([]);
  const [remoteStatus, setRemoteStatus] = useState<
    "loading" | "online" | "unauthenticated" | "offline" | "error"
  >("loading");
  const [remoteError, setRemoteError] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus === "loading") return;
    let active = true;

    async function loadRemote() {
      if (authStatus === "unauthenticated") {
        setRemoteProjects([]);
        setRemoteStatus("unauthenticated");
        setRemoteError(null);
        return;
      }

      setRemoteStatus("loading");
      try {
        const list = await listProjects();
        if (!active) return;
        setRemoteProjects(list);
        setRemoteStatus("online");
        setRemoteError(null);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiClientError && error.isUnauthorized) {
          setRemoteProjects([]);
          setRemoteStatus("unauthenticated");
          setRemoteError(null);
          return;
        }
        if (error instanceof ApiClientError && error.isOfflineOrDbUnavailable) {
          setRemoteStatus("offline");
          setRemoteError(null);
          return;
        }
        setRemoteStatus("error");
        setRemoteError(error instanceof Error ? error.message : "Failed to fetch projects.");
      }
    }

    void loadRemote();
    return () => {
      active = false;
    };
  }, [authStatus]);

  const savedById = useMemo(
    () => new Map(savedScenes.map((doc) => [doc.sceneId, doc])),
    [savedScenes]
  );

  const filteredSamples = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return SAMPLE_PROJECTS.filter((project) => {
      const matchesCategory = category === "All" || project.category === category;
      const matchesQuery =
        !normalized ||
        project.name.toLowerCase().includes(normalized) ||
        project.description.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [query, category]);

  const filteredRemote = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return remoteProjects.filter((project) => {
      const matchesCategory = category === "All" || project.category === category;
      const matchesQuery =
        !normalized ||
        project.name.toLowerCase().includes(normalized) ||
        project.description.toLowerCase().includes(normalized);
      return matchesCategory && matchesQuery;
    });
  }, [remoteProjects, query, category]);

  function handleDeleteLocal(sceneId: string) {
    deleteLocalScene(sceneId);
    setSavedScenes(listLocalScenes());
  }

  async function handleDeleteRemote(projectId: string) {
    try {
      await deleteProject(projectId);
      setRemoteProjects((prev) => prev.filter((item) => item.projectId !== projectId));
    } catch (error) {
      setRemoteError(error instanceof Error ? error.message : "Failed to delete project.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 px-4 py-6 sm:px-6">
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-surface-700 bg-surface-900 p-6 lg:flex-row lg:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">Step 7 · Authenticated Studio</Badge>
            {remoteStatus === "online" && authUser && (
              <Badge variant="success">Signed in as {authUser.name}</Badge>
            )}
            {remoteStatus === "unauthenticated" && (
              <Badge variant="warning">Guest Mode · Sign in for DB Sync</Badge>
            )}
            {remoteStatus === "offline" && (
              <Badge variant="neutral">Local Fallback (DB Offline)</Badge>
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">PromptSpace 3D Studio</h1>
          <p className="max-w-2xl text-sm text-ink-secondary">
            Describe 3D scenes in natural language and refine them in an interactive studio.
            Projects persist to MongoDB via the REST API, with automatic local browser fallback.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {remoteStatus === "unauthenticated" && (
            <Link to="/login">
              <Button variant="secondary" icon={<LogIn className="h-4 w-4" />}>
                Sign In
              </Button>
            </Link>
          )}
          <Link to="/editor">
            <Button variant="secondary" icon={<Box className="h-4 w-4" />}>
              Open Editor
            </Button>
          </Link>
          <Link to="/projects/new">
            <Button variant="primary" icon={<Plus className="h-4 w-4" />}>
              New Project
            </Button>
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-muted" />
            <TextInput
              aria-label="Search projects"
              placeholder="Search projects..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            {CATEGORIES.map((item) => (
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
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-muted">Preview state:</span>
          {(["normal", "loading", "empty", "error"] as ViewPreviewMode[]).map((mode) => (
            <Button
              key={mode}
              size="sm"
              variant={previewMode === mode ? "primary" : "ghost"}
              onClick={() => setPreviewMode(mode)}
            >
              {mode}
            </Button>
          ))}
        </div>
      </section>

      {(previewMode === "loading" || (previewMode === "normal" && remoteStatus === "loading")) && (
        <LoadingState
          title="Loading projects..."
          description="Checking backend project persistence and local saved scenes."
        />
      )}

      {(previewMode === "error" || (previewMode === "normal" && remoteError)) && (
        <ErrorState
          title="Unable to load backend projects"
          description={
            remoteError ??
            "This demonstrates how API or network errors are presented with a clear recovery action."
          }
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setPreviewMode("normal");
                setRemoteError(null);
              }}
            >
              Dismiss
            </Button>
          }
        />
      )}

      {(previewMode === "empty" ||
        (previewMode === "normal" &&
          remoteStatus !== "loading" &&
          filteredRemote.length === 0 &&
          filteredSamples.length === 0)) && (
        <EmptyState
          title="No matching projects"
          description={
            previewMode === "empty"
              ? "Empty state preview: new users with no saved scenes will be guided to create or prompt a scene."
              : "No projects matched your current search or category filter."
          }
          action={
            <div className="flex gap-2">
              {previewMode === "empty" ? (
                <Button variant="secondary" size="sm" onClick={() => setPreviewMode("normal")}>
                  Show Projects
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setCategory("All");
                  }}
                >
                  Reset Filters
                </Button>
              )}
              <Link to="/projects/new">
                <Button variant="primary" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />}>
                  Create Project
                </Button>
              </Link>
            </div>
          }
        />
      )}

      {previewMode === "normal" && filteredRemote.length > 0 && (
        <section aria-label="Database projects" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wider text-ink-secondary uppercase">
              <Database className="h-4 w-4 text-accent-400" />
              Database Projects
            </h2>
            <Badge variant="success">{filteredRemote.length} synced</Badge>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRemote.map((project) => (
              <Card key={project.projectId} className="flex flex-col justify-between">
                <CardContent className="flex flex-1 flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral">{project.category}</Badge>
                      <Badge variant="success">MongoDB · v{project.schemaVersion}</Badge>
                    </div>
                    <h3 className="text-base font-semibold text-ink-primary">{project.name}</h3>
                    {project.description && (
                      <p className="text-xs leading-relaxed text-ink-secondary">
                        {project.description}
                      </p>
                    )}
                    <p className="text-xs text-ink-muted">
                      {project.objectCount} objects · {new Date(project.updatedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-surface-700 pt-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete project ${project.name}`}
                      onClick={() => void handleDeleteRemote(project.projectId)}
                      icon={<Trash2 className="h-3.5 w-3.5 text-status-danger" />}
                    >
                      Delete
                    </Button>
                    <Link
                      to={
                        project.projectId === "default-studio"
                          ? "/editor"
                          : `/editor/${encodeURIComponent(project.projectId)}`
                      }
                    >
                      <Button
                        size="sm"
                        variant="primary"
                        icon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        Open Project
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {previewMode === "normal" && savedScenes.length > 0 && (
        <section aria-label="Saved local scenes" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-wider text-ink-secondary uppercase">
              Saved Local Scenes
            </h2>
            <Badge variant="neutral">{savedScenes.length} in browser storage</Badge>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {savedScenes.map((doc) => (
              <Card key={doc.sceneId} className="flex flex-col justify-between">
                <CardContent className="flex flex-1 flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="success">Local Save · v{doc.schemaVersion}</Badge>
                      <span className="text-[11px] text-ink-muted">
                        {new Date(doc.updatedAt).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-ink-primary">{doc.sceneName}</h3>
                    <p className="text-xs text-ink-secondary">
                      {doc.nodes.length} scene {doc.nodes.length === 1 ? "object" : "objects"}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-surface-700 pt-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete local save ${doc.sceneName}`}
                      onClick={() => handleDeleteLocal(doc.sceneId)}
                      icon={<Trash2 className="h-3.5 w-3.5 text-status-danger" />}
                    >
                      Remove
                    </Button>
                    <Link
                      to={
                        doc.sceneId === "default-studio"
                          ? "/editor"
                          : `/editor/${encodeURIComponent(doc.sceneId)}`
                      }
                    >
                      <Button
                        size="sm"
                        variant="primary"
                        icon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        Resume Scene
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {previewMode === "normal" && filteredSamples.length > 0 && (
        <section aria-label="Sample projects" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSamples.map((project) => {
            const localOverride = savedById.get(project.id);
            return (
              <Card
                key={project.id}
                className="flex flex-col justify-between transition-colors hover:border-surface-600"
              >
                <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="studio-grid-bg flex h-32 items-center justify-center rounded-lg border border-surface-700">
                      <div className="flex flex-col items-center gap-1.5 text-ink-muted">
                        <Box className="h-7 w-7 text-accent-400/70" />
                        <span className="text-[11px]">Starter Scene Template</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral">{project.category}</Badge>
                      {localOverride ? (
                        <Badge variant="success">Saved Locally</Badge>
                      ) : (
                        <Badge variant="warning">Sample</Badge>
                      )}
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-ink-primary">{project.name}</h2>
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                        {project.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-surface-700 pt-3">
                    <span className="text-xs text-ink-muted">
                      {localOverride ? localOverride.nodes.length : project.objectCount} objects ·{" "}
                      {localOverride
                        ? new Date(localOverride.updatedAt).toLocaleDateString()
                        : project.updatedAtLabel}
                    </span>
                    <Link to={`/editor/${project.id}`}>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        {localOverride ? "Resume" : "Open Editor"}
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>
      )}
    </main>
  );
}
