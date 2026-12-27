import type {
  CreateStudentRequest,
  StudentWithFees,
  UpdateStudentRequest,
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
import { StudentFormModal } from "../components/StudentFormModal";
import { StudentSearchBar } from "../components/StudentSearchBar";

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
    await createStudentApi(input);
    await refresh();
  }

  async function handleUpdate(id: string, input: UpdateStudentRequest) {
    await updateStudentApi(id, input);
    await refresh();
  }

  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + students.length, total);
  const canPrev = offset > 0;
  const canNext = offset + PAGE_SIZE < total;

  return (
    <div className="max-w-6xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Student Roster &amp; Import
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Import official college CSV rosters or add and update individual student records
            without disturbing recorded payments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:opacity-60"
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1"
          >
            <UserPlus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Add Student</span>
          </button>
        </div>
      </header>

      <CsvImportPanel onImportComplete={refresh} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <StudentSearchBar
          value={searchText}
          onChange={(next) => {
            setIsLoading(true);
            setSearchText(next);
          }}
        />
        <p className="text-xs font-medium text-slate-500">
          {total === 0 ? "0 students" : `Showing ${pageStart}–${pageEnd} of ${total}`}
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
          >
            <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Student ID</th>
                <th className="px-5 py-3">Full Name</th>
                <th className="px-5 py-3">School Email</th>
                <th className="px-5 py-3">Fee Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading &&
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-5 py-4">
                      <div className="h-4 w-24 rounded bg-slate-200" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-4 w-40 rounded bg-slate-200" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-4 w-48 rounded bg-slate-100" />
                    </td>
                    <td className="px-5 py-4">
                      <div className="h-5 w-24 rounded bg-slate-100" />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="ml-auto h-7 w-16 rounded bg-slate-100" />
                    </td>
                  </tr>
                ))}

              {!isLoading &&
                students.map((student) => {
                  const paidCount = student.fees.filter((fee) => fee.status === "PAID").length;
                  const totalFees = student.fees.length;
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        {student.studentId}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        {student.fullName}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{student.schoolEmail}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {totalFees === 0 ? (
                          <span className="text-xs text-slate-400">No active fees</span>
                        ) : (
                          <span
                            className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${
                              paidCount === totalFees
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : paidCount > 0
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-slate-200 bg-slate-100 text-slate-700"
                            }`}
                          >
                            {paidCount}/{totalFees} Paid
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setModalState({ mode: "edit", student })}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900"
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
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Users size={22} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">
              {debouncedQuery.trim().length > 0
                ? "No matching students found"
                : "No students in roster — import CSV or add student"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {debouncedQuery.trim().length > 0
                ? "Try a different student name, ID, or school email."
                : "Upload a college-provided CSV roster above or create a student record manually."}
            </p>
          </div>
        )}

        {total > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
            <span className="text-xs text-slate-600">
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
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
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
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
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
          onClose={() => setModalState(null)}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}
