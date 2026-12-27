import {
  formatManilaDateTime,
  formatPhp,
  type AuditEventType,
  type AuditLogEntry,
} from "@csc/shared";
import { AlertCircle, ChevronLeft, ChevronRight, ClipboardList, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ApiClientError, getAuditLogsApi } from "../api/client";

const PAGE_SIZE = 20;

const EVENT_TYPES: AuditEventType[] = [
  "PAYMENT_RECORDED",
  "PAYMENT_VOIDED",
  "FEE_CREATED",
  "FEE_UPDATED",
  "ROSTER_IMPORTED",
  "STUDENT_CREATED",
  "STUDENT_UPDATED",
  "OFFICER_CREATED",
  "OFFICER_UPDATED",
];

function summarizeMetadata(entry: AuditLogEntry): string {
  const m = entry.metadata;
  if (entry.eventType === "PAYMENT_RECORDED") {
    const ctrl = typeof m["controlNumber"] === "string" ? m["controlNumber"] : "";
    const fee = typeof m["feeName"] === "string" ? m["feeName"] : "";
    const student = typeof m["studentCode"] === "string" ? m["studentCode"] : "";
    const amt = typeof m["amountCentavos"] === "number" ? formatPhp(m["amountCentavos"]) : "";
    return `${ctrl} · ${fee} · ${student} · ${amt}`.replace(/(?: · )+/g, " · ").trim();
  }
  if (entry.eventType === "PAYMENT_VOIDED") {
    const ctrl = typeof m["controlNumber"] === "string" ? m["controlNumber"] : "";
    const reason = typeof m["voidReason"] === "string" ? m["voidReason"] : "";
    return `${ctrl} — "${reason}"`;
  }
  if (entry.eventType === "FEE_CREATED" || entry.eventType === "FEE_UPDATED") {
    const name =
      typeof m["name"] === "string"
        ? m["name"]
        : typeof (m["current"] as { name?: unknown } | undefined)?.name === "string"
          ? String((m["current"] as { name: string }).name)
          : "";
    return name || entry.entityType;
  }
  if (entry.eventType === "ROSTER_IMPORTED") {
    const s = m["summary"] as
      | { inserted?: number; updated?: number; skipped?: number; failed?: number }
      | undefined;
    if (s) {
      return `inserted: ${s.inserted ?? 0}, updated: ${s.updated ?? 0}, skipped: ${s.skipped ?? 0}, failed: ${s.failed ?? 0}`;
    }
  }
  if (typeof m["username"] === "string") {
    return `@${m["username"]}`;
  }
  if (typeof m["studentId"] === "string") {
    return m["studentId"];
  }
  return entry.entityType;
}

function eventBadgeClass(eventType: AuditEventType): string {
  if (eventType === "PAYMENT_RECORDED") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  if (eventType === "PAYMENT_VOIDED") {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

interface AuditLogTableProps {
  refreshSignal: number;
}

export function AuditLogTable({ refreshSignal }: AuditLogTableProps) {
  const [eventType, setEventType] = useState("");
  const [offset, setOffset] = useState(0);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getAuditLogsApi(
      { eventType: eventType || undefined, limit: PAGE_SIZE, offset },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setLogs(res.logs);
        setTotal(res.total);
        setErrorMessage(null);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Cannot load audit logs. Check server connection and retry."
        );
        setIsLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [eventType, offset, refreshSignal]);

  const retry = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await getAuditLogsApi({
        eventType: eventType || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setLogs(res.logs);
      setTotal(res.total);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Cannot load audit logs — retry."
      );
    } finally {
      setIsLoading(false);
    }
  }, [eventType, offset]);

  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + logs.length, total);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Chronological Audit Log (Append-Only)
          </h2>
          <p className="text-xs text-slate-500">
            Every payment, void, fee change, roster import, and officer update.
          </p>
        </div>

        <select
          aria-label="Filter audit logs by event type"
          value={eventType}
          onChange={(e) => {
            setIsLoading(true);
            setEventType(e.target.value);
            setOffset(0);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
        >
          <option value="">All Event Types</option>
          {EVENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={16} strokeWidth={2} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void retry()}
            className="inline-flex items-center gap-1 rounded border border-rose-300 bg-white px-2.5 py-1 text-xs font-medium text-rose-800 hover:bg-rose-100"
          >
            <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Timestamp (PHT)</th>
              <th className="px-5 py-3">Event</th>
              <th className="px-5 py-3">Actor</th>
              <th className="px-5 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {isLoading &&
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="px-5 py-3.5">
                    <div className="h-4 w-36 rounded bg-slate-100" />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="h-5 w-28 rounded bg-slate-200" />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="h-4 w-28 rounded bg-slate-100" />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="h-4 w-56 rounded bg-slate-100" />
                  </td>
                </tr>
              ))}

            {!isLoading &&
              logs.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {formatManilaDateTime(entry.createdAtUtc)}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${eventBadgeClass(entry.eventType)}`}
                    >
                      {entry.eventType}
                    </span>
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <p className="text-xs font-medium text-slate-900">{entry.actorFullName}</p>
                    <p className="font-mono text-[11px] text-slate-500">@{entry.actorUsername}</p>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-700">
                    {summarizeMetadata(entry)}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {!isLoading && !errorMessage && logs.length === 0 && (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <ClipboardList size={22} strokeWidth={1.5} className="mb-2 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-700">No audit events match this filter</p>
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
              disabled={offset === 0 || isLoading}
              onClick={() => {
                setIsLoading(true);
                setOffset((prev) => Math.max(0, prev - PAGE_SIZE));
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={offset + PAGE_SIZE >= total || isLoading}
              onClick={() => {
                setIsLoading(true);
                setOffset((prev) => prev + PAGE_SIZE);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <span>Next</span>
              <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
