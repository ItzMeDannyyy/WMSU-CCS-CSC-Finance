import {
  AlertTriangle,
  ClipboardCheck,
  CreditCard,
  Loader2,
  LogOut,
  ShieldCheck,
  Tags,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useOfficerAuth } from "../hooks/useOfficerAuth";

interface NavItem {
  to: string;
  label: string;
  adminOnly: boolean;
  icon: ReactNode;
}

const NAV_ITEMS: NavItem[] = [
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

export function AppShell({ children }: { children: ReactNode }) {
  const { officer, logout } = useOfficerAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [dismissedDeniedKey, setDismissedDeniedKey] = useState<string | null>(null);

  const locationState = location.state as { accessDenied?: string } | null;
  const accessDeniedMessage =
    locationState?.accessDenied && dismissedDeniedKey !== location.key
      ? locationState.accessDenied
      : null;

  const isAdmin = officer?.role === "FINANCE_ADMIN";
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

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

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 print:block print:bg-white">
      <aside className="w-64 shrink-0 border-r border-slate-200 bg-white flex flex-col print:hidden">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-200">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
            <ShieldCheck size={18} strokeWidth={2} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-slate-900">
              WMSU-CCS CSC
            </p>
            <p className="truncate text-xs text-slate-500">Finance &amp; Fee Audit</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-emerald-700 ${
                  isActive
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "text-slate-700 border border-transparent hover:bg-slate-100 hover:text-slate-900"
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">
              {officer?.fullName ?? "Officer"}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span className="truncate text-xs font-mono text-slate-500">
                @{officer?.username}
              </span>
              <span
                className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${
                  isAdmin
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-slate-100 text-slate-700 border border-slate-200"
                }`}
              >
                {isAdmin ? "Finance Admin" : "Collector"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={isLoggingOut}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoggingOut ? (
              <Loader2 size={15} strokeWidth={2} className="animate-spin" aria-hidden="true" />
            ) : (
              <LogOut size={15} strokeWidth={2} aria-hidden="true" />
            )}
            <span>{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {accessDeniedMessage && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-6 py-3 text-sm text-amber-900 print:hidden"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} strokeWidth={2} className="shrink-0" aria-hidden="true" />
              <span>{accessDeniedMessage}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss access notice"
              onClick={() => setDismissedDeniedKey(location.key)}
              className="rounded p-1 text-amber-800 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-700"
            >
              <X size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}
        <main className="flex-1 p-6 lg:p-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
