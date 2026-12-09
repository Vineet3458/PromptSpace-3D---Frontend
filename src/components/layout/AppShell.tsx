import { useState } from "react";
import { NavLink, Outlet } from "react-router";
import { Box, FolderKanban, Layers, Menu, PlusSquare, Settings, X } from "lucide-react";
import { APP_NAME, APP_VERSION } from "../../types/api";
import { Badge } from "../ui/Badge";
import { useApiHealth } from "../../hooks/useApiHealth";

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
              <Badge variant="success">API + DB Online</Badge>
            )}
            {health.status === "ok" && health.data.database !== "connected" && (
              <Badge variant="warning">API Online · DB Offline</Badge>
            )}
            {health.status === "loading" && <Badge variant="warning">API Checking</Badge>}
            {health.status === "error" && <Badge variant="neutral">Local Mode</Badge>}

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
