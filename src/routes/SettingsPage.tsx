import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { LogIn, LogOut, RefreshCw, ShieldCheck, User, UserPlus } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { FieldWrapper, SelectInput, TextInput } from "../components/ui/Field";
import { useApiHealth } from "../hooks/useApiHealth";
import { useAuthStore } from "../stores/useAuthStore";

/** Account profile, studio preferences, and backend connection diagnostics page. */
export function SettingsPage() {
  const { health, refresh, apiBaseUrl } = useApiHealth();
  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.status);
  const authError = useAuthStore((state) => state.error);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const logout = useAuthStore((state) => state.logout);

  const [displayName, setDisplayName] = useState(user?.name ?? "");
  const [profileSaved, setProfileSaved] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [unitSystem, setUnitSystem] = useState<"meters" | "centimeters">("meters");
  const [gridSnap, setGridSnap] = useState<"0.25" | "0.5" | "1.0">("0.5");

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetName = (displayName || user?.name || "").trim();
    if (targetName.length < 2) return;

    setSavingProfile(true);
    setProfileSaved(false);
    const ok = await updateProfile(targetName);
    setSavingProfile(false);
    if (ok) {
      setProfileSaved(true);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-xl font-semibold">Studio Settings & Account</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Manage your PromptSpace 3D account, editor preferences, and local API status.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-accent-400" />
            <div>
              <h2 className="text-sm font-semibold">Account & Profile</h2>
              <p className="text-xs text-ink-muted">Protects private projects stored in MongoDB</p>
            </div>
          </div>
          {authStatus === "authenticated" && user ? (
            <Badge variant="success">Signed In</Badge>
          ) : (
            <Badge variant="neutral">Guest / Local Mode</Badge>
          )}
        </CardHeader>
        <CardContent>
          {authStatus === "authenticated" && user ? (
            <form onSubmit={(e) => void handleProfileSubmit(e)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FieldWrapper id="profile-name" label="Display Name">
                  <TextInput
                    id="profile-name"
                    value={displayName || user.name}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      setProfileSaved(false);
                    }}
                  />
                </FieldWrapper>
                <FieldWrapper id="profile-email" label="Email Address">
                  <TextInput id="profile-email" value={user.email} disabled />
                </FieldWrapper>
              </div>

              {authError && <p className="text-xs text-status-danger">{authError}</p>}
              {profileSaved && (
                <p className="text-xs text-status-success">Profile updated successfully.</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-700 pt-3">
                <span className="text-xs text-ink-muted">
                  Member since {new Date(user.createdAt).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => void logout()}
                    icon={<LogOut className="h-3.5 w-3.5" />}
                  >
                    Sign Out
                  </Button>
                  <Button type="submit" size="sm" variant="primary" disabled={savingProfile}>
                    {savingProfile ? "Saving..." : "Save Profile"}
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-md text-xs leading-relaxed text-ink-secondary">
                You are currently using PromptSpace 3D in local browser mode. Sign in or create a
                free local account to store and isolate private projects in MongoDB.
              </p>
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button size="sm" variant="secondary" icon={<LogIn className="h-3.5 w-3.5" />}>
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" variant="primary" icon={<UserPlus className="h-3.5 w-3.5" />}>
                    Create Account
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Editor Preferences (Shell Preview)</h2>
            <p className="text-xs text-ink-muted">Local UI preferences</p>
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
              <Badge variant="success">
                Connected ({health.data.service} · DB {health.data.database ?? "unknown"})
              </Badge>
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
