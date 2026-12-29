import {
  WMSU_SCHOOL_EMAIL_ERROR,
  WMSU_SCHOOL_EMAIL_REGEX,
  WMSU_STUDENT_ID_ERROR,
  WMSU_STUDENT_ID_REGEX,
  formatPhp,
  type CreateOfficerRequest,
  type FeeCategoryRecord,
  type OfficerRecord,
  type OfficerRole,
  type UpdateOfficerFormInput,
} from "@csc/shared";
import { AlertCircle, Info, Loader2, Pencil, Save, UserPlus, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiClientError } from "../api/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface OfficerFormModalProps {
  mode: "create" | "edit";
  officer: OfficerRecord | null;
  feeCategories: FeeCategoryRecord[];
  isSelf: boolean;
  externalError?: string | null;
  onClearExternalError?: () => void;
  onRequestUpdateConfirm?: (officer: OfficerRecord, input: UpdateOfficerFormInput) => void;
  onClose: () => void;
  onCreate: (input: CreateOfficerRequest) => Promise<void>;
  onUpdate: (id: string, input: UpdateOfficerFormInput) => Promise<void>;
}

interface FieldErrors {
  username?: string;
  fullName?: string;
  studentId?: string;
  schoolEmail?: string;
  password?: string;
  role?: string;
  assignedFeeCategoryId?: string;
}

export function OfficerFormModal({
  mode,
  officer,
  feeCategories,
  isSelf,
  externalError = null,
  onClearExternalError,
  onRequestUpdateConfirm,
  onClose,
  onCreate,
  onUpdate,
}: OfficerFormModalProps) {
  const [username, setUsername] = useState(officer?.username ?? "");
  const [fullName, setFullName] = useState(officer?.fullName ?? "");
  const [studentId, setStudentId] = useState(officer?.studentId ?? "");
  const [schoolEmail, setSchoolEmail] = useState(officer?.schoolEmail ?? "");
  const [role, setRole] = useState<OfficerRole>(officer?.role ?? "COUNCIL_COLLECTOR");
  const [assignedFeeCategoryId, setAssignedFeeCategoryId] = useState(
    officer?.assignedFeeCategoryId ?? ""
  );
  const [password, setPassword] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const feeOptions = feeCategories.filter(
    (fee) => fee.isActive || fee.id === officer?.assignedFeeCategoryId
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !isPending &&
        !document.querySelector('[data-password-confirm-modal="true"]') &&
        !document.querySelector('[data-slot="select-content"][data-state="open"]')
      ) {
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
    onClearExternalError?.();

    const localErrors: FieldErrors = {};
    const trimmedFullName = fullName.trim();
    const trimmedUsername = username.trim().toLowerCase();
    const trimmedStudentId = studentId.trim();
    const trimmedSchoolEmail = schoolEmail.trim().toLowerCase();

    if (mode === "create" && trimmedUsername.length < 3) {
      localErrors.username = "Username must be at least 3 characters";
    }
    if (trimmedFullName.length < 2) {
      localErrors.fullName = "Full name must be at least 2 characters";
    }
    if (mode === "create" && !WMSU_STUDENT_ID_REGEX.test(trimmedStudentId)) {
      localErrors.studentId = WMSU_STUDENT_ID_ERROR;
    }
    if (
      mode === "edit" &&
      trimmedStudentId.length > 0 &&
      !WMSU_STUDENT_ID_REGEX.test(trimmedStudentId)
    ) {
      localErrors.studentId = WMSU_STUDENT_ID_ERROR;
    }
    if (mode === "create" && !WMSU_SCHOOL_EMAIL_REGEX.test(trimmedSchoolEmail)) {
      localErrors.schoolEmail = WMSU_SCHOOL_EMAIL_ERROR;
    }
    if (
      mode === "edit" &&
      trimmedSchoolEmail.length > 0 &&
      !WMSU_SCHOOL_EMAIL_REGEX.test(trimmedSchoolEmail)
    ) {
      localErrors.schoolEmail = WMSU_SCHOOL_EMAIL_ERROR;
    }
    if (mode === "create" && password.length < 8) {
      localErrors.password = "Password must be at least 8 characters";
    }
    if (mode === "edit" && password.length > 0 && password.length < 8) {
      localErrors.password = "New password must be at least 8 characters";
    }
    if (role === "COUNCIL_COLLECTOR" && !assignedFeeCategoryId) {
      localErrors.assignedFeeCategoryId =
        "Assigned fee category is required for Council Collector accounts";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    if (mode === "edit" && officer) {
      const payload: UpdateOfficerFormInput = {};
      if (trimmedFullName !== officer.fullName) payload.fullName = trimmedFullName;
      if (trimmedStudentId.length > 0 && trimmedStudentId !== (officer.studentId ?? "")) {
        payload.studentId = trimmedStudentId;
      }
      if (
        trimmedSchoolEmail.length > 0 &&
        trimmedSchoolEmail !== (officer.schoolEmail ?? "")
      ) {
        payload.schoolEmail = trimmedSchoolEmail;
      }
      if (role !== officer.role) payload.role = role;
      if (password.length > 0) payload.password = password;
      if (role === "COUNCIL_COLLECTOR") {
        if (
          role !== officer.role ||
          assignedFeeCategoryId !== (officer.assignedFeeCategoryId ?? "")
        ) {
          payload.assignedFeeCategoryId = assignedFeeCategoryId;
        }
      } else if (officer.role === "COUNCIL_COLLECTOR" && officer.assignedFeeCategoryId) {
        payload.assignedFeeCategoryId = null;
      }

      if (Object.keys(payload).length === 0) {
        setFormError("No changes detected. Update a field or enter a new password.");
        return;
      }
      if (onRequestUpdateConfirm) {
        onRequestUpdateConfirm(officer, payload);
        return;
      }
    }

    setIsPending(true);
    try {
      if (mode === "create") {
        await onCreate({
          username: trimmedUsername,
          fullName: trimmedFullName,
          studentId: trimmedStudentId,
          schoolEmail: trimmedSchoolEmail,
          password,
          role,
          assignedFeeCategoryId:
            role === "COUNCIL_COLLECTOR" ? assignedFeeCategoryId : null,
        });
      } else if (officer) {
        const payload: UpdateOfficerFormInput = {};
        if (trimmedFullName !== officer.fullName) payload.fullName = trimmedFullName;
        if (trimmedStudentId.length > 0 && trimmedStudentId !== (officer.studentId ?? "")) {
          payload.studentId = trimmedStudentId;
        }
        if (
          trimmedSchoolEmail.length > 0 &&
          trimmedSchoolEmail !== (officer.schoolEmail ?? "")
        ) {
          payload.schoolEmail = trimmedSchoolEmail;
        }
        if (role !== officer.role) payload.role = role;
        if (password.length > 0) payload.password = password;
        if (role === "COUNCIL_COLLECTOR") {
          if (
            role !== officer.role ||
            assignedFeeCategoryId !== (officer.assignedFeeCategoryId ?? "")
          ) {
            payload.assignedFeeCategoryId = assignedFeeCategoryId;
          }
        } else if (officer.role === "COUNCIL_COLLECTOR" && officer.assignedFeeCategoryId) {
          payload.assignedFeeCategoryId = null;
        }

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
            if (detail.field === "studentId") mapped.studentId = detail.issue;
            if (detail.field === "schoolEmail") mapped.schoolEmail = detail.issue;
            if (detail.field === "password") mapped.password = detail.issue;
            if (detail.field === "role") mapped.role = detail.issue;
            if (detail.field === "assignedFeeCategoryId") {
              mapped.assignedFeeCategoryId = detail.issue;
            }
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="officer-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onClose();
        }
      }}
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto animate-[modal-in_140ms_ease-out] rounded-2xl border border-[#e2e7e4] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e2e7e4] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700">
              {mode === "create" ? (
                <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Pencil size={15} strokeWidth={2} aria-hidden="true" />
              )}
            </div>
            <h2 id="officer-modal-title" className="text-base font-semibold text-[#101917]">
              {mode === "create" ? "Add Officer Account" : `Edit @${officer?.username ?? ""}`}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            disabled={isPending}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="p-6 space-y-4">
          {(formError ?? externalError) && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle
                size={16}
                strokeWidth={2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>{formError ?? externalError}</span>
            </div>
          )}

          {mode === "create" && (
            <div>
              <label
                htmlFor="modal-username"
                className="mb-1.5 block text-sm font-medium text-[#101917]"
              >
                Username
              </label>
              <input
                id="modal-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(fieldErrors.username)}
                placeholder="e.g. jdelacruz_csc"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm text-[#101917] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
              />
              {fieldErrors.username && (
                <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.username}</p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="modal-fullname"
              className="mb-1.5 block text-sm font-medium text-[#101917]"
            >
              Full Name
            </label>
            <input
              id="modal-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={isPending}
              aria-invalid={Boolean(fieldErrors.fullName)}
              placeholder="e.g. Maria Santos"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#101917] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.fullName}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="modal-student-id"
              className="mb-1.5 block text-sm font-medium text-[#101917]"
            >
              Student ID
            </label>
            <input
              id="modal-student-id"
              type="text"
              maxLength={10}
              pattern="\d{4}-\d{5}"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              disabled={isPending}
              aria-invalid={Boolean(fieldErrors.studentId)}
              placeholder="e.g. 2023-00349"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-sm text-[#101917] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {fieldErrors.studentId ? (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.studentId}</p>
            ) : (
              <p className="mt-1 text-xs text-[#5e6d69]">
                Format: <span className="font-mono">YYYY-NNNNN</span> (e.g.{" "}
                <span className="font-mono">2023-00349</span>)
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="modal-school-email"
              className="mb-1.5 block text-sm font-medium text-[#101917]"
            >
              School Email
            </label>
            <input
              id="modal-school-email"
              type="email"
              value={schoolEmail}
              onChange={(e) => setSchoolEmail(e.target.value)}
              disabled={isPending}
              aria-invalid={Boolean(fieldErrors.schoolEmail)}
              placeholder="e.g. hz202300349@wmsu.edu.ph"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#101917] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {fieldErrors.schoolEmail ? (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.schoolEmail}</p>
            ) : (
              <p className="mt-1 text-xs text-[#5e6d69]">
                Format: <span className="font-mono">hzYYYYNNNNN@wmsu.edu.ph</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="modal-role" className="mb-1.5 block text-sm font-medium text-[#101917]">
              Assigned Role
            </label>
            <Select
              value={role}
              disabled={isPending || isSelf}
              onValueChange={(value) => setRole(value as OfficerRole)}
            >
              <SelectTrigger
                id="modal-role"
                aria-invalid={Boolean(fieldErrors.role)}
                className="w-full bg-white"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="COUNCIL_COLLECTOR">Council Collector</SelectItem>
                <SelectItem value="FINANCE_ADMIN">Finance Admin</SelectItem>
              </SelectContent>
            </Select>
            {isSelf && (
              <p className="mt-1 text-xs text-[#5e6d69]">
                You cannot demote your own Finance Admin role.
              </p>
            )}
            {fieldErrors.role && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.role}</p>
            )}
          </div>

          {role === "COUNCIL_COLLECTOR" ? (
            <div>
              <label
                htmlFor="modal-assigned-fee"
                className="mb-1.5 block text-sm font-medium text-[#101917]"
              >
                Assigned Fee Category
              </label>
              <Select
                value={assignedFeeCategoryId}
                disabled={isPending || feeOptions.length === 0}
                onValueChange={setAssignedFeeCategoryId}
              >
                <SelectTrigger
                  id="modal-assigned-fee"
                  aria-invalid={Boolean(fieldErrors.assignedFeeCategoryId)}
                  className="w-full bg-white"
                >
                  <SelectValue placeholder="Select fee category to collect..." />
                </SelectTrigger>
                <SelectContent>
                  {feeOptions.map((fee) => (
                    <SelectItem key={fee.id} value={fee.id}>
                      {fee.name} — {fee.academicPeriod} ({formatPhp(fee.amountCentavos)})
                      {fee.isActive ? "" : " (Inactive)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-[#5e6d69]">
                This collector can only record payments for the selected fee category.
              </p>
              {feeOptions.length === 0 && (
                <p className="mt-1 text-xs font-medium text-amber-800">
                  No active fee categories available. Create a fee category first.
                </p>
              )}
              {fieldErrors.assignedFeeCategoryId && (
                <p className="mt-1 text-xs font-medium text-rose-700">
                  {fieldErrors.assignedFeeCategoryId}
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] px-3.5 py-2.5 text-xs text-[#4a5854]">
              <Info
                size={15}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>Finance Admins can manage and collect all fee categories.</span>
            </div>
          )}

          <div>
            <label
              htmlFor="modal-password"
              className="mb-1.5 block text-sm font-medium text-[#101917]"
            >
              {mode === "create" ? "Initial Password" : "Reset Password (optional)"}
            </label>
            <input
              id="modal-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
              aria-invalid={Boolean(fieldErrors.password)}
              placeholder={
                mode === "create" ? "Minimum 8 characters" : "Leave blank to keep current password"
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#101917] placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {mode === "edit" && (
              <p className="mt-1 text-xs text-[#5e6d69]">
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
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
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
