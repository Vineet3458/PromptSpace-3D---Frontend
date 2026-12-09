import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import {
  Box,
  FolderKanban,
  Layers,
  LogIn,
  LogOut,
  Menu,
  PlusSquare,
  Settings,
  User,
  X
} from "lucide-react";
import { APP_NAME, APP_VERSION } from "../../types/api";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { useApiHealth } from "../../hooks/useApiHealth";
import { useAuthStore } from "../../stores/useAuthStore";

const navItems = [
  { to: "/", label: "Dashboard", icon: FolderKanban, end: true },
  { to: "/projects/new", label: "New Project", icon: PlusSquare, end: false },
  { to: "/editor", label: "Editor Shell", icon: Box, end: false },
  { to: "/assets", label: "Asset Library", icon: Layers, end: false },
  { to: "/settings", label: "Settings", icon: Settings, end: false }
];

/** Top-level desktop-first studio navigation shell with mobile drawer support. */
export function AppShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { health } = useApiHealth();
  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.status);
  const logout = useAuthStore((state) => state.logout);

  return (
    <div className="flex min-h-screen flex-col bg-surface-950 text-ink-primary">
      <header className="sticky top-0 z-30 border-b border-surface-700 bg-surface-900/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <NavLink to="/" className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent-500/40 bg-accent-500/15 text-accent-400">
                <Box className="h-4 w-4" />
              </span>
              <span className="tracking-tight">{APP_NAME}</span>
            </NavLink>
            <Badge variant="accent" className="hidden sm:inline-flex">
              v{APP_VERSION} · Shell
            </Badge>
          </div>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-surface-800 text-accent-400"
                      : "text-ink-secondary hover:bg-surface-850 hover:text-ink-primary"
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {health.status === "ok" && health.data.database === "connected" && (
              <Badge variant="success" className="hidden sm:inline-flex">
                API + DB Online
              </Badge>
            )}
            {health.status === "ok" && health.data.database !== "connected" && (
              <Badge variant="warning" className="hidden sm:inline-flex">
                API Online · DB Offline
              </Badge>
            )}
            {health.status === "loading" && (
              <Badge variant="warning" className="hidden sm:inline-flex">
                API Checking
              </Badge>
            )}
            {health.status === "error" && (
              <Badge variant="neutral" className="hidden sm:inline-flex">
                Local Mode
              </Badge>
            )}

            {authStatus === "authenticated" && user ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/settings"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-surface-700 bg-surface-850 px-2.5 py-1 text-xs font-medium text-ink-primary hover:bg-surface-800"
                >
                  <User className="h-3.5 w-3.5 text-accent-400" />
                  <span className="max-w-[110px] truncate">{user.name}</span>
                </Link>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Sign out"
                  title="Sign out"
                  onClick={() => void logout()}
                  icon={<LogOut className="h-3.5 w-3.5" />}
                >
                  <span className="hidden sm:inline">Sign Out</span>
                </Button>
              </div>
            ) : (
              <Link to="/login">
                <Button size="sm" variant="secondary" icon={<LogIn className="h-3.5 w-3.5" />}>
                  Sign In
                </Button>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-surface-700 bg-surface-850 text-ink-secondary hover:text-ink-primary md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-surface-700 bg-surface-900 px-4 py-3 md:hidden"
          >
            <div className="grid grid-cols-1 gap-1">
              {navItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive
                        ? "bg-surface-800 text-accent-400"
                        : "text-ink-secondary hover:bg-surface-850 hover:text-ink-primary"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <div className="flex flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
