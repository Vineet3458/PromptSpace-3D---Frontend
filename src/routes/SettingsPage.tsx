import { useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { FieldWrapper, SelectInput } from "../components/ui/Field";
import { useApiHealth } from "../hooks/useApiHealth";

/** Studio preferences and backend connection diagnostics page. */
export function SettingsPage() {
  const { health, refresh, apiBaseUrl } = useApiHealth();
  const [unitSystem, setUnitSystem] = useState<"meters" | "centimeters">("meters");
  const [gridSnap, setGridSnap] = useState<"0.25" | "0.5" | "1.0">("0.5");

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-xl font-semibold">Studio Settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Workspace preferences and local API status. Account settings arrive after Step 7.
        </p>
      </div>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Editor Preferences (Shell Preview)</h2>
            <p className="text-xs text-ink-muted">Local UI state only during Step 1</p>
          </div>
          <Badge variant="accent">Desktop-First Dark</Badge>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FieldWrapper id="unit-system" label="Scene Measurement Units">
            <SelectInput
              id="unit-system"
              value={unitSystem}
              onChange={(e) => setUnitSystem(e.target.value as "meters" | "centimeters")}
            >
              <option value="meters">Meters (m)</option>
              <option value="centimeters">Centimeters (cm)</option>
            </SelectInput>
          </FieldWrapper>

          <FieldWrapper id="grid-snap" label="Default Grid Increment">
            <SelectInput
              id="grid-snap"
              value={gridSnap}
              onChange={(e) => setGridSnap(e.target.value as "0.25" | "0.5" | "1.0")}
            >
              <option value="0.25">0.25 units</option>
              <option value="0.5">0.50 units</option>
              <option value="1.0">1.00 unit</option>
            </SelectInput>
          </FieldWrapper>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Backend API Diagnostics</h2>
            <p className="font-mono text-xs text-ink-muted">{apiBaseUrl}/api/health</p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void refresh()}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Re-check API
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-secondary">Status</span>
            {health.status === "loading" && <Badge variant="warning">Checking...</Badge>}
            {health.status === "ok" && (
              <Badge variant="success">Connected ({health.data.service})</Badge>
            )}
            {health.status === "error" && (
              <Badge variant="danger">Offline ({health.message})</Badge>
            )}
          </div>
          {health.status === "ok" && (
            <p className="text-xs text-ink-muted">Last verified: {health.data.timestamp}</p>
          )}
          <div className="flex items-start gap-2 rounded-lg border border-surface-700 bg-surface-950 p-3 text-xs text-ink-secondary">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-status-success" />
            <span>
              <strong>Free-first local mode:</strong> PromptSpace 3D stays functional locally
              without paid AI APIs or cloud billing.
            </span>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
