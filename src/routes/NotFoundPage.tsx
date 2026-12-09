import { Link } from "react-router";
import { Compass } from "lucide-react";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/StatePanel";

/** Fallback 404 page for unknown routes. */
export function NotFoundPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center px-4 py-12">
      <div className="w-full">
        <EmptyState
          icon={<Compass className="h-5 w-5 text-accent-400" />}
          title="Page not found (404)"
          description="The route you opened does not exist in PromptSpace 3D. Return to the dashboard or open the editor shell."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/">
                <Button variant="primary" size="sm">
                  Go to Dashboard
                </Button>
              </Link>
              <Link to="/editor">
                <Button variant="secondary" size="sm">
                  Open Editor Shell
                </Button>
              </Link>
            </div>
          }
        />
      </div>
    </main>
  );
}
