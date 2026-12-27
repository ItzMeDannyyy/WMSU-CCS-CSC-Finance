import type {
  CreateStudentRequest,
  StudentWithFees,
  UpdateStudentRequest,
} from "@csc/shared";
import { AlertCircle, Loader2, Save, UserPlus, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiClientError } from "../api/client";

interface StudentFormModalProps {
  mode: "create" | "edit";
  student: StudentWithFees | null;
  onClose: () => void;
  onCreate: (input: CreateStudentRequest) => Promise<void>;
  onUpdate: (id: string, input: UpdateStudentRequest) => Promise<void>;
}

interface FieldErrors {
  studentId?: string;
  fullName?: string;
  schoolEmail?: string;
}

export function StudentFormModal({
  mode,
  student,
  onClose,
  onCreate,
  onUpdate,
}: StudentFormModalProps) {
  const [studentId, setStudentId] = useState(student?.studentId ?? "");
  const [fullName, setFullName] = useState(student?.fullName ?? "");
  const [schoolEmail, setSchoolEmail] = useState(student?.schoolEmail ?? "");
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
    const trimmedId = studentId.trim().toUpperCase();
    const trimmedName = fullName.trim();
    const trimmedEmail = schoolEmail.trim().toLowerCase();

    if (mode === "create" && trimmedId.length === 0) {
      localErrors.studentId = "Student ID is required";
    }
    if (trimmedName.length < 2) {
      localErrors.fullName = "Full name must be at least 2 characters";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      localErrors.schoolEmail = "School email must be a valid email address";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setIsPending(true);
    try {
      if (mode === "create") {
        await onCreate({
          studentId: trimmedId,
          fullName: trimmedName,
          schoolEmail: trimmedEmail,
        });
      } else if (student) {
        const payload: UpdateStudentRequest = {};
        if (trimmedName !== student.fullName) payload.fullName = trimmedName;
        if (trimmedEmail !== student.schoolEmail) payload.schoolEmail = trimmedEmail;

        if (Object.keys(payload).length === 0) {
          setFormError("No changes detected. Update full name or school email.");
          setIsPending(false);
          return;
        }
        await onUpdate(student.id, payload);
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === "VALIDATION_ERROR" && err.details && err.details.length > 0) {
          const mapped: FieldErrors = {};
          for (const detail of err.details) {
            if (detail.field === "studentId") mapped.studentId = detail.issue;
            if (detail.field === "fullName") mapped.fullName = detail.issue;
            if (detail.field === "schoolEmail") mapped.schoolEmail = detail.issue;
          }
          setFieldErrors(mapped);
          if (Object.keys(mapped).length === 0) {
            setFormError(err.message);
          }
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError("Unable to save student record. Please retry.");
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
      aria-labelledby="student-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="student-modal-title" className="text-base font-semibold text-slate-900">
            {mode === "create" ? "Add Student Record" : `Edit ${student?.studentId ?? ""}`}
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

          <div>
            <label
              htmlFor="student-modal-id"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Student ID
            </label>
            <input
              id="student-modal-id"
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              disabled={isPending || mode === "edit"}
              placeholder="e.g. 2024-00123"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50 disabled:text-slate-500"
            />
            {fieldErrors.studentId && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.studentId}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="student-modal-name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Full Name
            </label>
            <input
              id="student-modal-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={isPending}
              placeholder="e.g. Dela Cruz, Juan"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.fullName}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="student-modal-email"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              School Email
            </label>
            <input
              id="student-modal-email"
              type="email"
              value={schoolEmail}
              onChange={(e) => setSchoolEmail(e.target.value)}
              disabled={isPending}
              placeholder="e.g. juan.delacruz@wmsu.edu.ph"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-50"
            />
            {fieldErrors.schoolEmail && (
              <p className="mt-1 text-xs font-medium text-rose-700">{fieldErrors.schoolEmail}</p>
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
                {isPending ? "Saving..." : mode === "create" ? "Add Student" : "Save Changes"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
