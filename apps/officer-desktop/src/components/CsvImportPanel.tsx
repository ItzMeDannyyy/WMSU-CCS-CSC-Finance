import type { ImportStudentsResponse } from "@csc/shared";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ApiClientError, importStudentsCsvApi } from "../api/client";
import { toast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CsvImportPanelProps {
  onImportComplete: () => Promise<void>;
}

export function CsvImportPanel({ onImportComplete }: CsvImportPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [duplicatePolicy, setDuplicatePolicy] = useState<"skip" | "update">("skip");
  const [isDragging, setIsDragging] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ImportStudentsResponse | null>(null);

  function selectFile(file: File | null) {
    setSelectedFile(file);
    setErrorMessage(null);
    setResult(null);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    selectFile(file);
  }

  function handleClearFile() {
    if (isPending) return;
    selectFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (!isPending) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (isPending) return;
    const dropped = event.dataTransfer.files?.[0] ?? null;
    if (!dropped) return;
    if (!dropped.name.toLowerCase().endsWith(".csv") && dropped.type !== "text/csv") {
      setErrorMessage("Please drop a valid .csv file.");
      return;
    }
    selectFile(dropped);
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
      const { inserted, updated, skipped, failed } = response.summary;
      toast({
        variant: failed > 0 ? "default" : "success",
        title: "Roster import completed",
        description: `Inserted ${inserted}, updated ${updated}, skipped ${skipped}${failed > 0 ? `, failed ${failed}` : ""}.`,
      });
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
    <section className="rounded-2xl border border-[#e2e7e4] bg-white p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50 text-emerald-700">
            <FileSpreadsheet size={18} strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#101917]">Import Student Roster (CSV)</h2>
            <p className="mt-0.5 text-xs text-[#5e6d69]">
              Required headers:{" "}
              <code className="rounded border border-[#e2e7e4] bg-[#f1f4f2] px-1.5 py-0.5 font-mono text-[11px] text-[#101917]">
                full_name,student_id,school_email
              </code>{" "}
              (max 5 MB, supports UTF-8 BOM &amp; quoted commas).
            </p>
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        id="csv-roster-file"
        type="file"
        accept=".csv,text/csv"
        disabled={isPending}
        onChange={handleFileChange}
        className="sr-only"
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_auto_auto] lg:items-end">
        <div className="space-y-2">
          <label
            htmlFor="csv-roster-file"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3.5 transition focus-within:ring-2 focus-within:ring-emerald-700 ${
              isPending
                ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-70"
                : isDragging
                  ? "border-emerald-600 bg-emerald-50/70"
                  : selectedFile
                    ? "border-emerald-300 bg-emerald-50/35 hover:border-emerald-400"
                    : "border-slate-300 bg-[#f6f7f6]/60 hover:border-emerald-600 hover:bg-emerald-50/25"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                  selectedFile
                    ? "border-emerald-200 bg-white text-emerald-700"
                    : "border-[#e2e7e4] bg-white text-[#5e6d69]"
                }`}
              >
                <Upload size={16} strokeWidth={2} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                {selectedFile ? (
                  <>
                    <p className="truncate text-sm font-medium text-[#101917]">
                      {selectedFile.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#5e6d69]">
                      {(selectedFile.size / 1024).toFixed(1)} KB · Click or drop to replace
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-[#101917]">
                      Drop college roster <span className="font-mono">.csv</span> here or click to browse
                    </p>
                    <p className="text-[11px] text-[#5e6d69]">
                      Existing payment records are never modified during import.
                    </p>
                  </>
                )}
              </div>
            </div>

            {selectedFile && !isPending && (
              <button
                type="button"
                aria-label="Clear selected CSV file"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  handleClearFile();
                }}
                className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </label>
        </div>

        <div>
          <label
            htmlFor="csv-duplicate-policy"
            className="mb-1.5 block text-xs font-medium text-[#4a5854]"
          >
            Duplicate student_id Policy
          </label>
          <Select
            value={duplicatePolicy}
            disabled={isPending}
            onValueChange={(value) => setDuplicatePolicy(value as "skip" | "update")}
          >
            <SelectTrigger
              id="csv-duplicate-policy"
              className="w-full sm:min-w-[240px] bg-white"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="skip">Skip existing students</SelectItem>
              <SelectItem value="update">Update existing names/emails</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <button
          type="button"
          onClick={() => void handleImport()}
          disabled={!selectedFile || isPending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-55"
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
          className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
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
            className="rounded p-0.5 text-rose-700 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-700"
          >
            <X size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-3 rounded-xl border border-[#e2e7e4] bg-[#f6f7f6] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
              <span>Import completed</span>
            </div>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 text-xs font-medium">
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-emerald-800">
                Inserted: {result.summary.inserted}
              </span>
              <span className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-[#101917]">
                Updated: {result.summary.updated}
              </span>
              <span className="rounded-md border border-[#e2e7e4] bg-white px-2.5 py-1 font-mono text-[#5e6d69]">
                Skipped: {result.summary.skipped}
              </span>
              <span
                className={`rounded-md border px-2.5 py-1 font-mono ${
                  result.summary.failed > 0
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-[#e2e7e4] bg-white text-[#5e6d69]"
                }`}
              >
                Failed: {result.summary.failed}
              </span>
            </div>
          </div>

          {result.errors.length > 0 && (
            <div className="max-h-48 overflow-auto rounded-xl border border-rose-200 bg-white">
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
                      <td className="px-3 py-1.5 font-mono text-[#4a5854]">
                        {errItem.rowNumber}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-[#101917]">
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
