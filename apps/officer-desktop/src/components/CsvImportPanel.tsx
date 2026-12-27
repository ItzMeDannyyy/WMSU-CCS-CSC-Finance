import type { ImportStudentsResponse } from "@csc/shared";
import { AlertCircle, CheckCircle2, FileSpreadsheet, Loader2, Upload, X } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { ApiClientError, importStudentsCsvApi } from "../api/client";

interface CsvImportPanelProps {
  onImportComplete: () => Promise<void>;
}

export function CsvImportPanel({ onImportComplete }: CsvImportPanelProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [duplicatePolicy, setDuplicatePolicy] = useState<"skip" | "update">("skip");
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ImportStudentsResponse | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setErrorMessage(null);
    setResult(null);
  }

  async function handleImport() {
    if (!selectedFile || isPending) return;

    setErrorMessage(null);
    setIsPending(true);

    try {
      const csvText = await selectedFile.text();
      if (csvText.trim().length === 0) {
        setErrorMessage("Selected CSV file is empty.");
        setIsPending(false);
        return;
      }

      const response = await importStudentsCsvApi({ csvText, duplicatePolicy });
      setResult(response);
      await onImportComplete();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Cannot reach finance server to import CSV. Please retry.");
      }
    } finally {
      setIsPending(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <FileSpreadsheet size={18} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Import Student Roster (CSV)</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Required headers:{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">
                full_name,student_id,school_email
              </code>{" "}
              (max 5 MB, supports UTF-8 BOM &amp; quoted commas).
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-end">
        <div>
          <label
            htmlFor="csv-roster-file"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            College Roster File (.csv)
          </label>
          <input
            id="csv-roster-file"
            type="file"
            accept=".csv,text/csv"
            disabled={isPending}
            onChange={handleFileChange}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-xs file:font-medium file:text-slate-800 hover:file:bg-slate-200 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:opacity-60"
          />
          {selectedFile && (
            <p className="mt-1 text-xs text-slate-500">
              Selected: <span className="font-medium text-slate-700">{selectedFile.name}</span> (
              {(selectedFile.size / 1024).toFixed(1)} KB)
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="csv-duplicate-policy"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Duplicate student_id Policy
          </label>
          <select
            id="csv-duplicate-policy"
            value={duplicatePolicy}
            disabled={isPending}
            onChange={(e) => setDuplicatePolicy(e.target.value as "skip" | "update")}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:opacity-60"
          >
            <option value="skip">Skip existing students</option>
            <option value="update">Update existing names/emails</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => void handleImport()}
          disabled={!selectedFile || isPending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 size={16} strokeWidth={2} className="animate-spin" aria-hidden="true" />
          ) : (
            <Upload size={16} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{isPending ? "Importing..." : "Import Roster"}</span>
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              size={16}
              strokeWidth={2}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss import error"
            onClick={() => setErrorMessage(null)}
            className="rounded p-0.5 text-rose-700 hover:bg-rose-100"
          >
            <X size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-800">
              <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
              <span>Import completed</span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-medium">
              <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                Inserted: {result.summary.inserted}
              </span>
              <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-slate-700">
                Updated: {result.summary.updated}
              </span>
              <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-slate-600">
                Skipped: {result.summary.skipped}
              </span>
              <span
                className={`rounded border px-2 py-0.5 ${
                  result.summary.failed > 0
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-slate-300 bg-white text-slate-600"
                }`}
              >
                Failed: {result.summary.failed}
              </span>
            </div>
          </div>

          {result.errors.length > 0 && (
            <div className="max-h-48 overflow-auto rounded-lg border border-rose-200 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 border-b border-rose-200 bg-rose-50 text-rose-900">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Row</th>
                    <th className="px-3 py-2 font-semibold">Student ID</th>
                    <th className="px-3 py-2 font-semibold">Issue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-100">
                  {result.errors.map((errItem, idx) => (
                    <tr key={`${errItem.rowNumber}-${idx}`}>
                      <td className="px-3 py-1.5 font-mono text-slate-700">
                        {errItem.rowNumber}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-slate-700">
                        {errItem.studentId ?? "—"}
                      </td>
                      <td className="px-3 py-1.5 text-rose-800">{errItem.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
