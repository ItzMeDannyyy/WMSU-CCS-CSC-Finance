import {
  AlertTriangle,
  ClipboardCheck,
  CreditCard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  Tags,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useOfficerAuth } from "../hooks/useOfficerAuth";

interface NavItem {
  to: string;
  label: string;
  adminOnly: boolean;
  icon: ReactNode;
}

const OPERATIONS_NAV: NavItem[] = [
  {
    to: "/collect",
    label: "Collection Workspace",
    adminOnly: false,
    icon: <CreditCard size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    to: "/audit",
    label: "Audit Ledger",
    adminOnly: false,
    icon: <ClipboardCheck size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
];

const ADMIN_NAV: NavItem[] = [
  {
    to: "/students",
    label: "Student Roster",
    adminOnly: true,
    icon: <Users size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    to: "/fees",
    label: "Fee Categories",
    adminOnly: true,
    icon: <Tags size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    to: "/officers",
    label: "Officers",
    adminOnly: true,
    icon: <UserCog size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
];

function getInitials(name: string | undefined): string {
  if (!name) return "OF";
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "OF";
  if (parts.length === 1 || !last) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const { officer, logout } = useOfficerAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [dismissedDeniedKey, setDismissedDeniedKey] = useState<string | null>(null);

  const mobileMenuOpen = openMenuPath === location.pathname;

  const locationState = location.state as { accessDenied?: string } | null;
  const accessDeniedMessage =
    locationState?.accessDenied && dismissedDeniedKey !== location.key
      ? locationState.accessDenied
      : null;

  const isAdmin = officer?.role === "FINANCE_ADMIN";
  const initials = getInitials(officer?.fullName);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenuPath(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }

  function renderNavGroup(title: string, items: NavItem[], onNavigate?: () => void) {
    return (
      <div className="space-y-1">
        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/45">
          {title}
        </p>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `relative flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-emerald-400/70 ${
                isActive
                  ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-200 before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-emerald-400"
                  : "border-transparent text-slate-300/90 hover:bg-white/[0.06] hover:text-white"
              }`
            }
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </div>
    );
  }

  function renderSidebarContent(onNavigate?: () => void) {
    return (
      <>
        <div className="flex items-center justify-between gap-3 border-b border-[#1e332d] px-5 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-600/20 text-emerald-300">
              <ShieldCheck size={18} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-white">
                WMSU-CCS CSC
              </p>
              <p className="truncate text-xs text-emerald-100/55">Finance &amp; Fee Audit</p>
            </div>
          </div>
          {onNavigate && (
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={onNavigate}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Primary navigation">
          {renderNavGroup("Operations", OPERATIONS_NAV, onNavigate)}
          {isAdmin && renderNavGroup("Administration", ADMIN_NAV, onNavigate)}
        </nav>

        <div className="border-t border-[#1e332d] bg-[#10201c] p-4 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-900/60 text-xs font-semibold text-emerald-200">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {officer?.fullName ?? "Officer"}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="truncate font-mono text-[11px] text-slate-400">
                  @{officer?.username}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                    isAdmin
                      ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-200"
                      : "border-white/15 bg-white/[0.07] text-slate-300"
                  }`}
                >
                  {isAdmin ? "Finance Admin" : "Collector"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={isLoggingOut}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-3 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/[0.1] hover:text-white focus:outline-none focus:ring-2 focus:ring-emerald-400/70 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoggingOut ? (
              <Loader2 size={15} strokeWidth={2} className="animate-spin" aria-hidden="true" />
            ) : (
              <LogOut size={15} strokeWidth={2} aria-hidden="true" />
            )}
            <span>{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[10px] text-emerald-100/45">
            <Lock size={11} strokeWidth={2} aria-hidden="true" />
            <span className="font-mono">Ctrl+Shift+Alt+Enter</span>
            <span>to lock</span>
          </p>
        </div>
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f6f7f6] text-[#101917] print:block print:bg-white">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#1e332d] bg-[#0e1b18] px-4 py-3 text-white lg:hidden print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-600/20 text-emerald-300">
            <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight tracking-tight">
              WMSU-CCS CSC
            </p>
            <p className="truncate text-[10px] text-emerald-100/60">Finance &amp; Fee Audit</p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setOpenMenuPath(location.pathname)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12] focus:outline-none focus:ring-2 focus:ring-emerald-400"
        >
          <Menu size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={() => setOpenMenuPath(null)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#1e332d] bg-[#0e1b18] text-slate-100 shadow-2xl">
            {renderSidebarContent(() => setOpenMenuPath(null))}
          </aside>
        </div>
      )}

      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col border-r border-[#1e332d] bg-[#0e1b18] text-slate-100 print:hidden">
        {renderSidebarContent()}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {accessDeniedMessage && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 sm:px-6 py-3 text-sm text-amber-900 print:hidden"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
              <span className="truncate sm:whitespace-normal">{accessDeniedMessage}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss access notice"
              onClick={() => setDismissedDeniedKey(location.key)}
              className="shrink-0 rounded p-1 text-amber-800 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-700"
            >
              <X size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
