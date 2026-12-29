import type {
  CreateStudentRequest,
  StudentWithFees,
  UpdateStudentFormInput,
  VerifyAdminPasswordResponse,
} from "@csc/shared";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Pencil,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  ApiClientError,
  createStudentApi,
  listStudentsApi,
  updateStudentApi,
} from "../api/client";
import { CsvImportPanel } from "../components/CsvImportPanel";
import { PasswordConfirmModal } from "../components/PasswordConfirmModal";
import { StudentFormModal } from "../components/StudentFormModal";
import { StudentSearchBar } from "../components/StudentSearchBar";
import { useOfficerAuth } from "../hooks/useOfficerAuth";
import { toast } from "@/hooks/use-toast";

const PAGE_SIZE = 50;

type LoadResult =
  | { ok: true; students: StudentWithFees[]; total: number }
  | { ok: false; aborted: boolean; message: string };

async function fetchStudents(
  q: string,
  offset: number,
  signal?: AbortSignal
): Promise<LoadResult> {
  try {
    const response = await listStudentsApi(
      { q: q.trim() || undefined, limit: PAGE_SIZE, offset },
      signal
    );
    return { ok: true, students: response.students, total: response.total };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, aborted: true, message: "" };
    }
    const message =
      err instanceof ApiClientError
        ? err.message
        : "Cannot load student roster. Check server connection and retry.";
    return { ok: false, aborted: false, message };
  }
}

export function StudentsPage() {
  const { officer } = useOfficerAuth();
  const [searchText, setSearchText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [students, setStudents] = useState<StudentWithFees[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [modalState, setModalState] = useState<
    { mode: "create"; student: null } | { mode: "edit"; student: StudentWithFees } | null
  >(null);
  const [modalExternalError, setModalExternalError] = useState<string | null>(null);
  const [passwordGate, setPasswordGate] = useState<{
    student: StudentWithFees;
    pendingInput: UpdateStudentFormInput;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchText);
      setOffset(0);
    }, 220);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchText]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchStudents(debouncedQuery, offset, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        setStudents(result.students);
        setTotal(result.total);
        setLoadError(null);
      } else if (!result.aborted) {
        setLoadError(result.message);
      }
      setIsLoading(false);
    });
    return () => {
      controller.abort();
    };
  }, [debouncedQuery, offset]);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await fetchStudents(debouncedQuery, offset);
    if (result.ok) {
      setStudents(result.students);
      setTotal(result.total);
    } else if (!result.aborted) {
      setLoadError(result.message);
    }
    setIsLoading(false);
  }, [debouncedQuery, offset]);

  async function handleCreate(input: CreateStudentRequest) {
    const res = await createStudentApi(input);
    await refresh();
    toast({
      variant: "success",
      title: "Student added",
      description: `${res.student.fullName} (${res.student.studentId}) added to roster.`,
    });
  }

  function handleRequestUpdateConfirm(
    student: StudentWithFees,
    pendingInput: UpdateStudentFormInput
  ) {
    setModalExternalError(null);
    setPasswordGate({ student, pendingInput });
  }

  async function handleUpdate(id: string, input: UpdateStudentFormInput) {
    const target = students.find((student) => student.id === id);
    if (target) {
      handleRequestUpdateConfirm(target, input);
    }
  }

  async function handlePasswordConfirmed(confirmation: VerifyAdminPasswordResponse) {
    if (!passwordGate) return;
    try {
      const res = await updateStudentApi(passwordGate.student.id, {
        ...passwordGate.pendingInput,
        confirmationToken: confirmation.confirmationToken,
      });
      setModalExternalError(null);
      setPasswordGate(null);
      setModalState(null);
      await refresh();
      toast({
        variant: "success",
        title: "Student updated",
        description: `${res.student.fullName} (${res.student.studentId}) record saved.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "PASSWORD_CONFIRMATION_REQUIRED") {
        throw err;
      }
      setPasswordGate(null);
      setModalExternalError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to save student record. Please retry."
      );
    }
  }

  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + students.length, total);
  const canPrev = offset > 0;
  const canNext = offset + PAGE_SIZE < total;

  return (
    <div className="max-w-6xl space-y-6 animate-[fade-up_160ms_ease-out]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">
            Roster Administration
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#101917]">
            Student Roster &amp; Import
          </h1>
          <p className="mt-1 text-sm text-[#5e6d69]">
            Import official college CSV rosters or add and update individual student records
            without disturbing recorded payments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/90 bg-white px-3.5 py-2 text-sm font-medium text-[#4a5854] shadow-2xs transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              strokeWidth={2}
              className={isLoading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setModalState({ mode: "create", student: null })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
          >
            <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Add Student</span>
          </button>
        </div>
      </header>

      <CsvImportPanel onImportComplete={refresh} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e7e4] bg-white p-3.5 sm:p-4 shadow-xs">
        <StudentSearchBar
          value={searchText}
          onChange={(next) => {
            setIsLoading(true);
            setSearchText(next);
          }}
        />
        <span className="inline-flex shrink-0 items-center rounded-full border border-[#e2e7e4] bg-[#f1f4f2] px-3 py-1 font-mono text-xs font-medium text-[#4a5854]">
          {total === 0 ? "0 students" : `${pageStart}–${pageEnd} of ${total}`}
        </span>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
          >
            <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#e2e7e4] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-[#e2e7e4] bg-[#f6f7f6] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5e6d69]">
              <tr>
                <th className="px-5 py-3">Student ID</th>
                <th className="px-5 py-3">Full Name</th>
                <th className="px-5 py-3">School Email</th>
                <th className="px-5 py-3">Fee Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e7e4]">
              {isLoading &&
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-5 py-4">
                      <div className="h-5 w-24 rounded bg-slate-200" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-4 w-40 rounded bg-slate-200" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-4 w-48 rounded bg-slate-100" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-5 w-24 rounded-full bg-slate-100" />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="ml-auto h-7 w-16 rounded-lg bg-slate-100" />
                    </td>
                  </tr>
                ))}

              {!isLoading &&
                students.map((student) => {
                  const paidCount = student.fees.filter((fee) => fee.status === "PAID").length;
                  const totalFees = student.fees.length;
                  return (
                    <tr key={student.id} className="transition hover:bg-[#f6f7f6]/70">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="rounded-md border border-[#e2e7e4] bg-[#f1f4f2] px-2 py-0.5 font-mono text-xs font-medium text-[#101917]">
                          {student.studentId}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#101917]">
                        {student.fullName}
                      </td>
                      <td className="px-5 py-3.5 text-[#5e6d69]">{student.schoolEmail}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {totalFees === 0 ? (
                          <span className="text-xs text-slate-400">No active fees</span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                              paidCount === totalFees
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : paidCount > 0
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-[#e2e7e4] bg-[#f1f4f2] text-[#4a5854]"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                paidCount === totalFees
                                  ? "bg-emerald-600"
                                  : paidCount > 0
                                    ? "bg-amber-500"
                                    : "bg-slate-400"
                              }`}
                            />
                            <span>
                              {paidCount}/{totalFees} Paid
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setModalState({ mode: "edit", student })}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a5854] transition hover:bg-slate-50 hover:text-[#101917] focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        >
                          <Pencil size={13} strokeWidth={2} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {!isLoading && !loadError && students.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f4f2] text-[#5e6d69]">
              <Users size={24} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h2 className="text-sm font-semibold text-[#101917]">
              {debouncedQuery.trim().length > 0
                ? "No matching students found"
                : "No students in roster — import CSV or add student"}
            </h2>
            <p className="mt-1 max-w-md text-xs text-[#5e6d69]">
              {debouncedQuery.trim().length > 0
                ? "Try a different student name, ID, or school email."
                : "Upload a college-provided CSV roster above or create a student record manually."}
            </p>
            {debouncedQuery.trim().length === 0 && (
              <button
                type="button"
                onClick={() => setModalState({ mode: "create", student: null })}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1"
              >
                <UserPlus size={14} strokeWidth={2} aria-hidden="true" />
                <span>Add Student</span>
              </button>
            )}
          </div>
        )}

        {total > PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e7e4] bg-[#f6f7f6] px-5 py-3">
            <span className="font-mono text-xs text-[#5e6d69]">
              Showing {pageStart}–{pageEnd} of {total}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canPrev || isLoading}
                onClick={() => {
                  setIsLoading(true);
                  setOffset((prev) => Math.max(0, prev - PAGE_SIZE));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={!canNext || isLoading}
                onClick={() => {
                  setIsLoading(true);
                  setOffset((prev) => prev + PAGE_SIZE);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a5854] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Next</span>
                <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {modalState && (
        <StudentFormModal
          mode={modalState.mode}
          student={modalState.student}
          externalError={modalExternalError}
          onClearExternalError={() => setModalExternalError(null)}
          onRequestUpdateConfirm={
            modalState.mode === "edit" ? handleRequestUpdateConfirm : undefined
          }
          onClose={() => {
            setModalState(null);
            setModalExternalError(null);
            setPasswordGate(null);
          }}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}

      {passwordGate && (
        <PasswordConfirmModal
          officerUsername={officer?.username}
          confirmLabel="Verify & Save Changes"
          description={`Enter your Finance Head password to save changes to ${passwordGate.student.fullName} (${passwordGate.student.studentId}).`}
          onCancel={() => setPasswordGate(null)}
          onConfirmed={handlePasswordConfirmed}
        />
      )}
    </div>
  );
}
