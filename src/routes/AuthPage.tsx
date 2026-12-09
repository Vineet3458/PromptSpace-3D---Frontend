import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AlertTriangle, Lock, LogIn, UserPlus } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardHeader } from "../components/ui/Card";
import { FieldWrapper, TextInput } from "../components/ui/Field";
import { useAuthStore } from "../stores/useAuthStore";

interface AuthPageProps {
  mode: "login" | "register";
}

/** Sign-in and registration view backed by HttpOnly cookie JWT sessions. */
export function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get("next") || "/";

  const status = useAuthStore((state) => state.status);
  const authError = useAuthStore((state) => state.error);
  const login = useAuthStore((state) => state.login);
  const register = useAuthStore((state) => state.register);
  const clearError = useAuthStore((state) => state.clearError);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    clearError();
  }, [mode, clearError]);

  useEffect(() => {
    if (status === "authenticated") {
      void navigate(nextPath, { replace: true });
    }
  }, [status, navigate, nextPath]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setLocalError("Please enter a valid email address.");
      return;
    }

    if (mode === "register") {
      if (name.trim().length < 2) {
        setLocalError("Display name must be at least 2 characters.");
        return;
      }
      if (password.length < 8) {
        setLocalError("Password must be at least 8 characters.");
        return;
      }
    } else if (!password) {
      setLocalError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    const ok =
      mode === "register"
        ? await register({ name: name.trim(), email: trimmedEmail, password })
        : await login({ email: trimmedEmail, password });
    setSubmitting(false);

    if (ok) {
      void navigate(nextPath, { replace: true });
    }
  }

  const displayedError = localError ?? authError;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <Card>
        <CardHeader className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold">
              {mode === "login" ? "Sign in to PromptSpace 3D" : "Create your studio account"}
            </h1>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {mode === "login"
                ? "Access your private scenes stored in MongoDB."
                : "Register to save and manage private 3D projects."}
            </p>
          </div>
          <Badge variant="accent">
            <Lock className="mr-1 h-3 w-3" />
            Session
          </Badge>
        </CardHeader>

        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
            {displayedError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-status-danger/40 bg-status-danger/10 p-3 text-xs text-status-danger"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{displayedError}</span>
              </div>
            )}

            {mode === "register" && (
              <FieldWrapper id="auth-name" label="Display Name">
                <TextInput
                  id="auth-name"
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </FieldWrapper>
            )}

            <FieldWrapper id="auth-email" label="Email Address">
              <TextInput
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FieldWrapper>

            <FieldWrapper
              id="auth-password"
              label="Password"
              hint={mode === "register" ? "Minimum 8 characters" : undefined}
            >
              <TextInput
                id="auth-password"
                type="password"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FieldWrapper>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={submitting}
              icon={
                mode === "login" ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />
              }
            >
              {submitting
                ? mode === "login"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </Button>

            <div className="border-t border-surface-700 pt-3 text-center text-xs text-ink-secondary">
              {mode === "login" ? (
                <>
                  New to PromptSpace 3D?{" "}
                  <Link to="/register" className="font-medium text-accent-400 hover:underline">
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <Link to="/login" className="font-medium text-accent-400 hover:underline">
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
