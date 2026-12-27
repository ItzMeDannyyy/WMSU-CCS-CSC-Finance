import type {
  CreateOfficerRequest,
  OfficerRecord,
  OfficerRole,
  UpdateOfficerRequest,
} from "@csc/shared";
import { AlertCircle, Loader2, Save, UserPlus, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiClientError } from "../api/client";

interface OfficerFormModalProps {
  mode: "create" | "edit";
  officer: OfficerRecord | null;
  isSelf: boolean;
  onClose: () => void;
  onCreate: (input: CreateOfficerRequest) => Promise<void>;
  onUpdate: (id: string, input: UpdateOfficerRequest) => Promise<void>;
}

interface FieldErrors {
  username?: string;
  fullName?: string;
  password?: string;
  role?: string;
}

export function OfficerFormModal({
  mode,
  officer,
  isSelf,
  onClose,
  onCreate,
  onUpdate,
}: OfficerFormModalProps) {
  const [username, setUsername] = useState(officer?.username ?? "");
  const [fullName, setFullName] = useState(officer?.fullName ?? "");
  const [role, setRole] = useState<OfficerRole>(officer?.role ?? "COUNCIL_COLLECTOR");
  const [password, setPassword] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPending, onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setFieldErrors({});
    setFormError(null);

    const localErrors: FieldErrors = {};
    const trimmedFullName = fullName.trim();
    const trimmedUsername = username.trim().toLowerCase();

    if (mode === "create" && trimmedUsername.length < 3) {
      localErrors.username = "Username must be at least 3 characters";
    }
    if (trimmedFullName.length < 2) {
      localErrors.fullName = "Full name must be at least 2 characters";
    }
    if (mode === "create" && password.length < 8) {
      localErrors.password = "Password must be at least 8 characters";
    }
    if (mode === "edit" && password.length > 0 && password.length < 8) {
      localErrors.password = "New password must be at least 8 characters";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setIsPending(true);
    try {
      if (mode === "create") {
        await onCreate({
          username: trimmedUsername,
          fullName: trimmedFullName,
          password,
          role,
        });
      } else if (officer) {
        const payload: UpdateOfficerRequest = {};
        if (trimmedFullName !== officer.fullName) payload.fullName = trimmedFullName;
        if (role !== officer.role) payload.role = role;
        if (password.length > 0) payload.password = password;

        if (Object.keys(payload).length === 0) {
          setFormError("No changes detected. Update a field or enter a new password.");
          setIsPending(false);
          return;
        }
        await onUpdate(officer.id, payload);
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === "VALIDATION_ERROR" && err.details && err.details.length > 0) {
          const mapped: FieldErrors = {};
          for (const detail of err.details) {
            if (detail.field === "username") mapped.username = detail.issue;
            if (detail.field === "fullName") mapped.fullName = detail.issue;
            if (detail.field === "password") mapped.password = detail.issue;
            if (detail.field === "role") mapped.role = detail.issue;
          }
          setFieldErrors(mapped);
          if (Object.keys(mapped).length === 0) {
            setFormError(err.message);
          }
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError("Unable to save officer account. Please retry.");
      }
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="officer-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="officer-modal-title" className="text-base font-semibold text-slate-900">
            {mode === "create" ? "Add Officer Account" : `Edit @${officer?.username ?? ""}`}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            disabled={isPending}
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="p-6 space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          )}

          {mode === "create" && (
            <div>
              <label
                htmlFor="modal-username"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Username
              </label>
              <input
                id="modal-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isPending}
                placeholder="e.g. jdelacruz_csc"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
              />
              {fieldErrors.username && (
                <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.username}</p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="modal-fullname"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Full Name
            </label>
            <input
              id="modal-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={isPending}
              placeholder="e.g. Maria Santos"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.fullName}</p>
            )}
          </div>

          <div>
            <label htmlFor="modal-role" className="block text-sm font-medium text-slate-700 mb-1">
              Assigned Role
            </label>
            <select
              id="modal-role"
              value={role}
              onChange={(e) => setRole(e.target.value as OfficerRole)}
              disabled={isPending || isSelf}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="COUNCIL_COLLECTOR">Council Collector</option>
              <option value="FINANCE_ADMIN">Finance Admin</option>
            </select>
            {isSelf && (
              <p className="mt-1 text-xs text-slate-500">
                You cannot demote your own Finance Admin role.
              </p>
            )}
            {fieldErrors.role && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.role}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="modal-password"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              {mode === "create" ? "Initial Password" : "Reset Password (optional)"}
            </label>
            <input
              id="modal-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
              placeholder={
                mode === "create" ? "Minimum 8 characters" : "Leave blank to keep current password"
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {mode === "edit" && (
              <p className="mt-1 text-xs text-slate-500">
                Resetting a password immediately revokes this officer&apos;s active sessions.
              </p>
            )}
            {fieldErrors.password && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.password}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
              ) : mode === "create" ? (
                <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Save size={16} strokeWidth={2} aria-hidden="true" />
              )}
              <span>
                {isPending
                  ? "Saving..."
                  : mode === "create"
                    ? "Create Officer"
                    : "Save Changes"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
